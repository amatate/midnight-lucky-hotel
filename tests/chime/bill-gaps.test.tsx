/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { allowance, deficit, met, total } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { dispatch, openStay, type Session } from "@/chime/journal";
import { Bill } from "@/chime/Panels";
import { Host } from "@/chime/story/Host";

afterEach(cleanup);

function finish(s: Session, nudgeFirst = false) {
  while (s.stay.phase !== "bill") {
    if (s.stay.phase === "rest") s = dispatch(s, { type: "install", part: null });
    const action = nudgeFirst && s.stay.spins.length === 0 ? 0 : "keep";
    const next = dispatch(dispatch(s, { type: "pull" }), { type: "collect", action });
    if (next.stay.spins.length !== s.stay.spins.length + 1) throw new Error("Invalid bill fixture");
    s = next;
  }
  return s;
}

function garden() {
  const standard = finish(openStay(3368516466, "security"));
  const paid = dispatch(standard, { type: "pay", index: 1 });
  return finish(dispatch(paid, { type: "next" }), true);
}

function show({ stay: s }: Session, english: boolean) {
  const send = vi.fn(), t = translateFor(english);
  render(<>
    <section data-testid="desk">
      <Host s={s} t={t} english={english} heading="Garden" letter="Letter" onRead={vi.fn()}/>
    </section>
    <section data-testid="bill"><Bill s={s} t={t} send={send} active={false}/></section>
  </>);
  return { desk: screen.getByTestId("desk"), bill: screen.getByTestId("bill"), send };
}

for (const english of [false, true]) {
  const lang = english ? "en" : "zh";
  it("quotes the same net Garden gap at reception and on the bill · " + lang, () => {
    const session = garden(), s = session.stay;
    expect([s.room, total(s), s.bag, deficit(s), allowance(s), met(s)]).toEqual([1, 132, 48, 88, 20, true]);
    const { desk, bill, send } = show(session, english);
    expect(desk).toHaveTextContent(english ? /covers 20.*68 still/i : /能补 20 分.*还差 68 分/);
    expect(desk).not.toHaveTextContent("88");
    expect(bill).toHaveTextContent(english ? /Available top-up\s*20/ : /旅费可补\s*20/);
    expect(bill).toHaveTextContent(english ? /Still short\s*68/ : /尚缺房费\s*68/);
    fireEvent.click(screen.getByRole("button", { name: english ? /Rebook/ : /改签/ }));
    expect(send).toHaveBeenCalledWith({ type: "retry" });
  });

  it("does not invite another rebooking when the second Garden attempt misses its task · " + lang, () => {
    const session = finish(dispatch(garden(), { type: "retry" }));
    expect(session.stay.retry).toBe(1);
    expect(met(session.stay)).toBe(false);
    const { desk, bill, send } = show(session, english);
    expect(desk).toHaveTextContent(english ? /task/i : /委托/);
    expect(desk).not.toHaveTextContent(english ? /whether to rebook/i : /要不要改签/);
    expect(bill).toHaveTextContent(english ? /No rebooking left/ : /改签券已用完/);
    expect(screen.queryByRole("button", { name: english ? /Rebook/ : /改签/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: english ? "Check out" : "结束入住" }));
    expect(send).toHaveBeenCalledWith({ type: "leave" });
  });
}
