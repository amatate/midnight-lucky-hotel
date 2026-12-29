import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, dispatch, openStay, readSession, type Session } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio", () => ({
  unlockAudio: vi.fn(), playSfx: vi.fn(), playLeverDetentTone: vi.fn(), playMechanicalBed: vi.fn(() => vi.fn())
}));
const previous = getLanguage();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(previous, false);
});
const button = (name: RegExp) => screen.getByRole("button", { name });
const click = (name: RegExp) => fireEvent.click(button(name));

function mount(s: Session, english: boolean) {
  const store = new Map([[CHIME_SAVE, JSON.stringify(s.book)], ["midnight-lucky-hotel.reduce-flash", "1"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value)
  });
  vi.stubGlobal("scrollTo", vi.fn());
  setLanguage(english ? "en" : "zh", false);
  render(<ChimeScreen seed={null} onHome={vi.fn()} />);
}

it("selects a partner on the machine without jumping into the book or spending tickets",()=>{
  const s=openStay(52,"kitchen");
  mount(s,false);
  expect(button(/展示盘.*满 3 格.*20/)).toBeVisible();
  click(/邀请铃音/);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(readSession()).toEqual(s);
  click(/邀请赤音/);
  expect(button(/展示盘.*凑 2 份.*6/)).toBeVisible();
  click(/邀请莉卡/);
  expect(button(/展示盘.*永久百搭/)).toBeVisible();
  click(/邀请瑟蕾丝/);
  expect(button(/展示盘.*敲钟.*45/)).toBeVisible();
  expect(button(/邀请瑟蕾丝/)).toHaveAttribute("aria-pressed","true");
  const ready=readSession()!;
  click(/邀请瑟蕾丝/);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(readSession()).toEqual(ready);
  expect(ready.stay.spins).toEqual([]);
  expect(ready.stay.machine.reels).toEqual(s.stay.machine.reels);
});

it("distinguishes a base win from a spot weld that did not add points",()=>{
  const pull={type:"pull"} as const;
  const first=dispatch(dispatch(openStay(52,"repair"),pull),{type:"collect",action:"keep"});
  const second=dispatch(first,pull);
  mount(second,false);
  click(/↑ 中/);
  expect(button(/预览.*0.*6/)).toBeEnabled();
  expect(document.querySelector(".c-strip")).toHaveTextContent("临时焊 · 没有额外加分");
  expect(document.querySelector(".pull-button")).toHaveTextContent("余 1 盘自动收");
  expect(readSession()).toEqual(second);
});

it("also offers switching through the playbill without making a preview permanent", () => {
  const s = openStay(1, "kitchen");
  mount(s, true);
  const rail = button(/Playbill 0\/4.*Suzu.*Switch partner/);
  expect(rail).toHaveAttribute("aria-haspopup", "dialog");
  fireEvent.click(rail);
  click(/Rika · Repair · Unsigned/);
  expect(button(/Suzu · Kitchen/)).toHaveAttribute("aria-current", "true");
  expect(button(/Rika · Repair/)).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("Playing: Suzu")).toBeVisible();
  expect(screen.getByText(/Preview only/)).toBeVisible();
  expect(readSession()).toEqual(s);
  click(/^Fit Repair core$/);
  expect(button(/Playbill 0\/4.*Rika.*Switch partner/)).toBeEnabled();
  expect(readSession()).toEqual(dispatch(s, { type: "core", core: "repair" }));
});

it("keeps the fitted partner when revisiting someone else’s signed ticket at a break", () => {
  let s = openStay(1, "repair");
  for (const action of [2, "keep", "keep"] as const) {
    s = dispatch(dispatch(s, { type: "pull" }), { type: "collect", action });
  }
  mount(s, false);
  click(/合拍册 1\/4.*莉卡.*换搭档/);
  click(/铃音 · 深夜厨房 · 未签名/);
  click(/换上深夜厨房机芯/);
  click(/合拍册 1\/4.*铃音.*换搭档/);
  expect(button(/铃音 · 深夜厨房/)).toHaveAttribute("aria-pressed", "true");
  click(/莉卡 · 维修间 · 已签名/);
  const book = within(screen.getByRole("dialog"));
  expect(book.getByText("当前搭档：铃音")).toBeVisible();
  expect(book.getByText("标准房 · 第 1 盘")).toBeVisible();
  expect(book.getByRole("button", { name: /换上维修间机芯/ })).toBeEnabled();
  fireEvent.click(book.getByRole("button", { name: "关闭" }));
  expect(readSession()).toEqual(dispatch(s, { type: "core", core: "kitchen" }));
});

it("still opens the album without promising a switch while a reel is pending", () => {
  const s = dispatch(openStay(1, "repair"), { type: "pull" });
  mount(s, true);
  const rail = button(/Playbill 0\/4.*Rika/);
  expect(rail).not.toHaveAccessibleName(/Switch partner/);
  fireEvent.click(rail);
  click(/Celeste · Chapel/);
  expect(screen.queryByRole("button", { name: /^Fit Chapel core$/ })).toBeNull();
  expect(screen.getByText("Playing: Rika")).toBeVisible();
  expect(readSession()).toEqual(s);
});

it("labels the compact Garden portrait as a switch on arrival", () => {
  let s = openStay(318, "repair");
  for (let i = 0; i < 6; i++) {
    if (i === 3) s = dispatch(s, { type: "install", part: "echo" });
    s = dispatch(dispatch(s, { type: "pull" }), { type: "collect", action: "keep" });
  }
  s = dispatch(dispatch(s, { type: "pay", index: 0 }), { type: "next" });
  expect(s.stay.room).toBe(1);
  mount(s, true);
  const portrait = button(/Playbill .*Rika.*Switch partner/);
  expect(portrait).toHaveTextContent("Switch");
  fireEvent.click(portrait);
  expect(screen.getByText("Playing: Rika")).toBeVisible();
  expect(readSession()).toEqual(s);
});
