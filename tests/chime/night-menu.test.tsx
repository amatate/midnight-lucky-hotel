import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, dispatch, openStay } from "@/chime/journal";
import { LIGHT_DRUM_KEY } from "@/chime/feedback/motion-budget";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio", () => ({
  unlockAudio: vi.fn(), playSfx: vi.fn(), playLeverDetentTone: vi.fn(), playMechanicalBed: vi.fn(() => vi.fn())
}));
const language = getLanguage();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(language, false);
});

it.each(["zh", "en"] as const)("keeps the live ticket through settings and cancelled check-in (%s)", lang => {
  const pending = dispatch(openStay(91, "repair"), { type: "pull" });
  const saved = JSON.stringify(pending.book);
  const reduce = "midnight-lucky-hotel.reduce-flash";
  const store = new Map([[CHIME_SAVE, saved], [reduce, "1"]]);
  const write = vi.fn((key: string, value: string) => store.set(key, value));
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: write });
  vi.stubGlobal("scrollTo", vi.fn());
  setLanguage(lang, false);
  const en = lang === "en";
  const home = vi.fn();
  render(<ChimeScreen seed={null} onHome={home} />);
  const menu = () => {
    fireEvent.click(screen.getByRole("button", { name: en ? /Menu/ : /菜单/ }));
    return within(screen.getByRole("dialog", { name: en ? "Night service" : "夜班服务" }));
  };
  const desk = menu();
  for (const name of en
    ? [/Room ledger/, /Singing keys/, /playbill/, /Midnight letters/, /Core puzzle/, /Free play/]
    : [/本房小票/, /留声房卡/, /合拍册/, /午夜来信/, /机芯练习/, /自由试机/]) {
    expect(desk.getByRole("button", { name })).toBeEnabled();
  }
  const toggle = desk.getByRole("button", { name: en ? "Settings" : "设置" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  fireEvent.click(desk.getByRole("checkbox", { name: en ? "Lightweight reels" : "轻量转轮" }));
  fireEvent.click(desk.getByRole("checkbox", { name: en ? "Reduce motion" : "减弱动态" }));
  expect(store.get(LIGHT_DRUM_KEY)).toBe("1");
  expect(store.get(reduce)).toBe("0");
  fireEvent.click(desk.getByRole("button", { name: en ? "中文" : "English" }));
  expect(desk.getByText(en ? "音乐与音效" : "Music & sound")).toBeVisible();
  fireEvent.click(desk.getByRole("button", { name: en ? "English" : "中文" }));
  fireEvent.click(toggle);
  fireEvent.click(desk.getByRole("button", { name: en ? /New check-in/ : /重新入住/ }));
  const confirm = within(screen.getByRole("dialog", { name: en ? "New check-in" : "重新入住" }));
  expect(confirm.getByRole("button", { name: en ? /Start at Standard/ : /从标准房开始/ })).toBeVisible();
  fireEvent.click(confirm.getByRole("button", { name: en ? "Close" : "关闭" }));
  expect(home).not.toHaveBeenCalled();
  fireEvent.click(menu().getByRole("button", { name: en ? "Back to reception" : "回前台" }));
  expect(home).toHaveBeenCalledOnce();
  expect(write.mock.calls.some(([key]) => key === CHIME_SAVE)).toBe(false);
  expect(store.get(CHIME_SAVE)).toBe(saved);
});
