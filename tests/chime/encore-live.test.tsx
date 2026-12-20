import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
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

function click(selector: string, index = 0) {
  const button = document.querySelectorAll<HTMLButtonElement>(selector)[index];
  expect(button, selector).toBeEnabled();
  fireEvent.click(button!);
}

it("rehearses three banked tickets without saving; only explicit fitting and undo change the core", () => {
  // Kitchen: 0, 6, 32. In Repair the right reel only welds on ticket three.
  let s = openStay(22, "kitchen");
  for (let i = 0; i < 3; i++) s = dispatch(dispatch(s, { type: "pull" }), { type: "collect", action: "keep" });
  expect(s.stay.phase).toBe("rest");
  const original = JSON.stringify(s.book);
  const store = new Map([[CHIME_SAVE, original], ["midnight-lucky-hotel.reduce-flash", "1"]]);
  const writes: string[] = [];
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (key === CHIME_SAVE) writes.push(value);
      store.set(key, value);
    },
    removeItem: (key: string) => { store.delete(key); }
  });
  vi.stubGlobal("scrollTo", vi.fn());
  setLanguage("zh", false);
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  expect(readSession()).toEqual(s);

  click(".cex-invite");
  expect(document.querySelectorAll(".cex-tabs button")).toHaveLength(3);
  for (const i of [0,1]) {
    click(".cex-tabs button", i);
    click(".cex-stage .wl-nudges button", 2);
    const spent = document.querySelectorAll('.cex-tabs button[data-spent="true"]');
    expect(spent).toHaveLength(1);
    expect(spent[0]).toHaveTextContent("#" + (i + 1));
    expect(document.querySelector(".cex-stage")).toHaveAttribute("data-won", "false");
  }
  click(".cex-show");
  expect(document.querySelector(".cex-stage")).toHaveAttribute("data-won", "true");
  expect(document.querySelector(".cex-note")).toHaveTextContent("她的解法 · #3");
  fireEvent.click(screen.getByRole("button", { name: "关闭" }));
  expect(document.querySelector(".cex-stage")).toBeNull();
  expect(store.get(CHIME_SAVE)).toBe(original);
  expect(writes).toEqual([]);

  click(".cex-invite");
  click(".cex-tabs button", 2);
  click(".cex-stage .wl-nudges button", 2);
  expect(document.querySelector(".cex-stage")).toHaveAttribute("data-won", "true");
  expect(document.querySelector(".cex-note")).toHaveTextContent("你做到了 · #3");
  expect(document.querySelector(".cex-note")).toHaveAttribute("data-loss","true");
  expect(document.querySelector(".cex-note")).toHaveTextContent("比实收少 14");
  // A temporary weld earns a recheck, not a permanent strip change.
  expect(document.querySelector('.cex-tabs button[data-spent="true"]')).toHaveTextContent("焊点 0/2");
  expect(writes).toEqual([]);
  click(".cex-equip");
  expect(document.querySelector(".cex-stage")).toBeNull();
  expect(document.querySelector('[data-page="rest"]')).toBeVisible();
  const fitted = dispatch(s, { type: "core", core: "repair" });
  expect(readSession()).toEqual(fitted);
  click(".cex-undo");
  const undone = dispatch(fitted, { type: "core", core: "kitchen" });
  expect(readSession()).toEqual(undone);
  expect(undone.stay).toEqual(s.stay);
  expect(writes).toEqual([JSON.stringify(fitted.book), JSON.stringify(undone.book)]);
});
