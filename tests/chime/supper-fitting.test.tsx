/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BreakRoom } from "@/chime/Panels";
import { step, type Command } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import type { Action, Part } from "@/chime/types";

afterEach(cleanup);
const fit = (part: Part): Command => ({ type: "install", part });
const upstairs = [{ type: "pay", index: 0 }, { type: "next" }] as const;
const meal = { type: "meal" } as const;
function play(s: Session, ...moves: (Command | Action)[]) {
  for (const move of moves) {
    const next = typeof move === "object" ? dispatch(s, move)
      : dispatch(dispatch(s, { type: "pull" }), { type: "collect", action: move });
    if (next === s || (typeof move !== "object" && next.stay.phase === "choose")) throw Error("Bad fixture");
    s = next;
  }
  return s;
}
const first = () => play(openStay(239, "kitchen"), "keep", "keep", "keep");
const click = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
function renderCart(s: Session, english = false) {
  const send = vi.fn<(command: Command) => void>();
  const view = render(<BreakRoom s={s.stay} t={translateFor(english)} send={send}/>);
  click(english ? /Night cart/ : /夜班餐车/);
  return { ...view, send };
}

describe("Night cart fitting", () => {
  it("previews both menus without writing, then awards only the selected one after replay", () => {
    const s = first(), original = structuredClone(s);
    const { container, send } = renderCart(s);
    expect(screen.getByRole("button", { name: "水果" })).toHaveAttribute("aria-pressed", "true");
    // Lemon lines on #1 claim the one meal. The old one-slip demo
    // incorrectly served it a second time on #2's cherry line.
    expect(container).toHaveTextContent("18 → 24");
    expect(container).toHaveTextContent("26 → 26");
    expect(container).toHaveTextContent("59 → 65");
    expect(container).not.toHaveTextContent("26 → 32");
    const details = container.querySelector<HTMLElement>(".c-sample")!;
    details.scrollIntoView = vi.fn();
    vi.spyOn(details, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 320, 320, 700));
    click(/铃、7、百搭/);
    expect(container).toHaveTextContent("15 → 21");
    expect(container).toHaveTextContent("18 → 18");
    expect(container).not.toHaveTextContent("18 → 24");
    expect(container).not.toHaveTextContent("26 → 32");
    expect(details.scrollIntoView).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(s).toEqual(original);
    click(/装上并继续/);
    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith({ type: "install", part: "supper", slot: 0, meal: "other" });
    const fitted = play(s, send.mock.calls[0]![0]);
    expect(fitted.stay.machine.meal).toBe("other");
    expect(dispatch(fitted, meal)).toBe(fitted);
    const resumed = restore(JSON.stringify(fitted.book));
    expect(resumed).toEqual(fitted);
    const rewards = (start: Session) => play(start, "keep", "keep", "keep").stay.spins
      .slice(-3).map(t => t.effects.find(e => e.source === "supper")?.amount ?? 0);
    expect(rewards(resumed)).toEqual([0, 0, 6]);
    expect(rewards(play(s, fit("supper")))).toEqual([0, 6, 0]);
  });

  it("does not leak a trial menu into another part", () => {
    const { send } = renderCart(first());
    click(/铃、7、百搭/);
    click(/双生枝/);
    expect(screen.queryByRole("group", { name: "餐车选餐" })).toBeNull();
    click(/装上并继续/);
    expect(send).toHaveBeenCalledWith({ type: "install", part: "twins", slot: 0 });
  });

  it("preserves the chosen slot, bench and meal when swapping a full four-part machine", () => {
    const s = play(openStay(5, "kitchen"),
      "keep", "keep", 1, fit("infection"), 0, "keep", "keep", ...upstairs,
      2, "keep", "keep", fit("pastry"), 0, "keep", "keep", fit("lacquer"), "keep", "keep", "keep", ...upstairs,
      1, "keep", "keep", fit("twins"), 1, "keep", "keep", ...upstairs,
      { type: "contract" }, "keep", 2, "keep");
    const { send, container } = renderCart(s, true);
    click(/Bell, 7 or Wild/);
    click(/3 · Brass paint/);
    expect(container).toHaveTextContent("Brass paint moves to spares");
    expect(screen.getByRole("button", { name: "Bell, 7 or Wild" })).toHaveAttribute("aria-pressed", "true");
    click(/Fit & continue/);
    expect(send).toHaveBeenCalledWith({ type: "install", part: "supper", slot: 2, meal: "other" });
    const fitted = play(s, send.mock.calls[0]![0]);
    expect(fitted.stay.bench).toEqual(["lacquer"]);
    expect(fitted.stay.machine.parts).toEqual(["infection", "pastry", "supper", "twins"]);
    const arrival = play(fitted, "keep", "keep", "keep", ...upstairs);
    const swap = { type: "swap", slot: 2, index: 0 } as const;
    const parked = play(arrival, swap);
    expect(dispatch(parked, meal)).toBe(parked);
    const reinstalled = play(parked, swap);
    expect(reinstalled.stay.machine.meal).toBe("other");
    const fruit = play(reinstalled, meal);
    expect(fruit.stay.machine.meal).toBe("fruit");
    const changed = play(fruit, "keep", "keep", "keep", meal);
    expect(changed.stay.machine.meal).toBe("other");
    expect(restore(JSON.stringify(changed.book))).toEqual(changed);
  });
});

describe("Night cart command compatibility", () => {
  it.each([undefined, 9, 10])("keeps old installs without a menu unchanged under rules %s", rules => {
    const s = restore(JSON.stringify({ ...first().book, rules }));
    const original = play(s, fit("supper"));
    expect(original.stay.machine.meal).toBe("fruit");
    expect(restore(JSON.stringify(original.book))).toEqual(original);
    const explicit = { type: "install", part: "supper", meal: "fruit" } as const;
    if (rules === 10) {
      expect(play(s, explicit).stay).toEqual(original.stay);
    } else {
      const { send } = renderCart(s);
      expect(screen.queryByRole("group", { name: "餐车选餐" })).toBeNull();
      click(/装上并继续/);
      expect(send).toHaveBeenCalledWith({ type: "install", part: "supper", slot: 0 });
      expect(dispatch(s, explicit)).toBe(s);
      expect(() => restore(JSON.stringify({ ...original.book, commands: [...s.book.commands, explicit] }))).toThrow();
    }
  });

  it("rejects non-cart and malformed menu overrides before an install can affect a save", () => {
    const s = first();
    for (const bad of [
      { part: null, meal: "other" }, { part: "twins", meal: "fruit" },
      { part: "supper", meal: null }, { part: "supper", meal: "bell" }, { part: "supper", meal: true }
    ]) {
      const command = { type: "install", ...bad };
      expect(step(s.stay, command as Command)).toBe(s.stay);
      expect(() => restore(JSON.stringify({
        ...s.book, commands: [...s.book.commands, command], revision: s.book.revision + 1
      }))).toThrow();
    }
  });
});
