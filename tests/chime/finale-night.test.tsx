import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import type { Command } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, openStay, playlist, readSession, type Session } from "@/chime/journal";
import type { Action, Part } from "@/chime/types";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio", () => ({
  unlockAudio: () => true, playSfx: vi.fn(), playLeverDetentTone: vi.fn(), playMechanicalBed: vi.fn(() => vi.fn())
}));
const language = getLanguage();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(language, false);
});

const k = "keep", next = { type: "next" } as const, pay = { type: "pay", index: 0 } as const;
const record = { type: "record", index: 0 } as const, contract = { type: "contract" } as const;
const fit = (part: Part | null): Command => ({ type: "install", part });
const skip = fit(null);
function play(session: Session, ...moves: (Command | Action)[]) {
  for (const move of moves) {
    const commands: Command[] = typeof move === "object" ? [move] :
      [{ type: "pull" }, { type: "collect", action: move }];
    for (const c of commands) {
      const after = dispatch(session, c);
      if (after === session) throw Error("Illegal fixture command: " + JSON.stringify(c));
      session = after;
    }
  }
  return session;
}

// First play all seven rooms. The second stay starts at Gramophone: Garden
// and Skyline really are in the album, but neither can be in tonight's set.
function shortStay() {
  const first = play(openStay(2, "kitchen"),
    2,k,k, fit("twins"), 0,k,k, pay,next,
    k,k,k, fit("pastry"), k,1,k, fit("infection"), 1,k,k, { type: "retry" },
    fit("supper"), 2,k,k, fit("infection"), k,0,k, skip, k,k,k, pay,next,
    k,0,k, fit("pastry"), k,0,k, pay,next,
    contract, k,2,k, contract, skip, 2,k,k, pay,next,
    2,record,k,k, skip, 1,k,k, skip, k,0,k, pay,next,
    0,k,k, skip, k,k,0, pay,next,
    2,k,k, skip, 1,k,k, skip, 1,k,k, pay, { type: "leave" });
  return play(openStay(3, "kitchen", 4, first.book),
    k,record,k,k, skip, k,0,k, skip, 0,k,k, pay,next,
    2,k,k, skip, 0,k,k, pay);
}
function paidRoyal() {
  return play(shortStay(), next, { type: "omit", task: 2 },
    k,0,k, skip, 0,k,k, skip, k,1,k, { type: "pay", index: 1 });
}
const mount = () => render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
function resume(s: Session) {
  const store = new Map([[CHIME_SAVE, JSON.stringify(s.book)], ["midnight-lucky-hotel.reduce-flash", "1"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); }
  });
  vi.stubGlobal("scrollTo", vi.fn());
  setLanguage("zh", false);
  return mount();
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

it("chooses the two named patterns and locks them on the first pull, including after reload", () => {
  const view = resume(shortStay());
  click(/上楼.*长夜皇家/);
  const keys = within(screen.getByRole("group", { name: "选两枚纹样" }));
  expect(keys.getByRole("button", { name: /花园.*景观/ })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(keys.getByRole("button", { name: /花园.*云端/ }));
  expect(keys.getByRole("button", { name: /花园.*云端/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(/借用纹样：花园、云端/)).toBeVisible();
  const chosen = readSession()!;
  expect(chosen.stay.royal).toEqual([1,3]);
  expect(chosen.book.commands.at(-1)).toEqual({ type: "omit", task: 2 });
  expect(chosen.book.lastPair).toEqual([1,2]);
  click(/回到机台/);
  fireEvent.click(document.querySelector(".pull-button")!);
  view.unmount();
  mount();
  click(/^长夜皇家套房.*张券/);
  expect(screen.getByText(/借用纹样：花园、云端/)).toBeVisible();
  expect(screen.queryByRole("group", { name: "选两枚纹样" })).toBeNull();
  expect(readSession()?.stay).toMatchObject({ phase: "choose", royal: [1,3] });
});

it("stamps the latest Royal back without attaching its seals to the older take", () => {
  const s = paidRoyal();
  expect(s.stay.cards.at(-1)?.spin).toMatchObject({ ordinal: 2, payout: 800 });
  expect(playlist(s.book).at(-1)?.spin.ordinal).toBe(1);
  resume(s);
  click("翻看留言");
  expect(screen.getByLabelText("皇家双印")).toHaveTextContent(/花园.*云端/);
  expect(screen.getByLabelText("皇家双印")).not.toHaveTextContent("景观");
  click(/旧版 ·/);
  click("翻看留言");
  expect(screen.getByText(/#1.*翻回正面/)).toBeVisible();
  expect(screen.queryByLabelText("皇家双印")).toBeNull();
  expect(readSession()?.book).toEqual(s.book);
});

it("defaults to the three live keys and only supplies the two borrowed patterns from My arrangement", async () => {
  const s = paidRoyal();
  resume(s);
  click("推开套房门");
  const live = await screen.findByRole("button", { name: "当晚实录" });
  expect(live).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /花园房.*借用纹样/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /云端套房.*借用纹样/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /· 3 张房卡/ })).toBeEnabled();
  click("我的合奏");
  expect(live).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByText("借用纹样")).toBeNull();
  for (const [id, name] of [[1, /花园房.*#/], [3, /云端套房.*#/]] as const) {
    const button = screen.getByRole("button", { name });
    const spin = playlist(s.book).find(k => k.room === id)!.spin;
    expect(button).toBeEnabled();
    expect(button).toHaveTextContent("#" + spin.ordinal + " · +" + spin.payout);
  }
  expect(screen.getByRole("button", { name: /· 7 张房卡/ })).toBeEnabled();
  fireEvent.click(live);
  expect(screen.getAllByText("借用纹样")).toHaveLength(2);
  expect(screen.getByRole("button", { name: /· 3 张房卡/ })).toBeEnabled();
  expect(readSession()?.book).toEqual(s.book);
});
