import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "@/app/App";
import { CHIME_SAVE, dispatch, openStay, readSession, saveSession } from "@/chime/journal";
import { CHIME_STORY_KEY, openBook, saveBook } from "@/chime/story/journal";
import { machineKey } from "@/classic/machine-storage";
import { beginMachineSpin, createMachine, settleMachineSpin, type MachineState } from "@/classic/machines";
import { getLanguage, setLanguage } from "@/i18n/language";
import { readGuestbook } from "@/meta/guestbook";
import { ARCHIVE_KEY, initializeLibrary, startArchivedRun } from "@/persistence/archives";

// Keep both lazy entries, controls, timers, storage, and settlement real. jsdom
// has no 3D or audio device; the classic renderer is covered separately.
vi.mock("@/classic/Reels", () => ({ Reels: () => null }));
vi.mock("@/classic/PayoutTray", () => ({ PayoutTray: () => null }));
vi.mock("@/presentation/audio", () => ({
  installAudio: () => () => {}, playSfx: vi.fn(), playLeverDetentTone: vi.fn(),
  playMechanicalBed: () => () => {}, unlockAudio: () => true
}));

const cabinets = [
  { id: "original", seed: 8, name: "经典机台", lang: "zh", paid: "0" },
  { id: "diamond", seed: 37, name: "DOUBLE DIAMOND", lang: "en", paid: "40" },
  { id: "wheel", seed: 16, name: "午夜轮盘", lang: "zh", paid: "20" },
  { id: "vault", seed: 2957, name: "VAULT 777", lang: "en", paid: "2,000.4" }
] as const;
const language = getLanguage();
const url = location.href;
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", {name}));
const tick = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });
const classicSaves = () => cabinets.map(c => localStorage.getItem(machineKey(c.id)));

function gardenCheckIn() {
  let s = openStay(314003, "kitchen");
  for (const action of [0, "keep", "keep", 2, "keep", "keep"] as const) {
    if (s.stay.phase === "rest") s = dispatch(s, {type:"install", part:null});
    s = dispatch(dispatch(s, {type:"pull"}), {type:"collect", action});
  }
  s = dispatch(dispatch(dispatch(s, {type:"pay", index:0}), {type:"next"}), {type:"pull"});
  expect(s.stay).toMatchObject({room:1, phase:"choose"});
  expect(s.book.collection).toHaveLength(1);
  saveSession(s, null);
  const book = openBook(1);
  expect(saveBook(book, book.journal).readonly).toBe(false);
  return s;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setLanguage(language, false);
  history.replaceState({}, "", url);
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

it("plays each classic cabinet from reception, then resumes the exact Garden ticket without crossing saves", async () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key:string) => store.get(key) ?? null,
    setItem: (key:string, raw:string) => { store.set(key, raw); },
    removeItem: (key:string) => { store.delete(key); }
  });
  vi.stubGlobal("scrollTo", vi.fn());
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  history.replaceState({}, "", "/midnight-lucky-hotel/");
  localStorage.setItem("midnight-lucky-hotel.reduce-flash", "1");
  startArchivedRun(initializeLibrary(), 45, true);
  const garden = gardenCheckIn();
  const original = store.get(ARCHIVE_KEY);
  const letters = store.get(CHIME_STORY_KEY);
  const stay = store.get(CHIME_SAVE);
  for (const {id, seed} of cabinets) localStorage.setItem(machineKey(id), JSON.stringify(createMachine(id, seed)));
  const expected = classicSaves();
  render(<App />);

  for (const [index, {id, name, lang, seed, paid}] of cabinets.entries()) {
    const english = lang === "en";
    click(english ? "English" : "中文");
    const lobby = await screen.findByRole("button", { name: english ? /The Thirteenth Chime.*Garden/ : /第十三声.*花园房/ });
    expect(lobby).toHaveTextContent("1/7");
    click(english ? /Classic machine/ : /经典机台/);
    const lever = english ? "Pull lever to spin" : "下拉拉杆，转一次";
    const ready = () => waitFor(() => expect(screen.getByRole("button", {name:lever})).toBeEnabled());
    await ready();
    if (id !== "original") {
      click(english ? /MACHINES/ : /换机台/);
      const panel = within(screen.getByRole("dialog"));
      fireEvent.click(panel.getByRole("button", {name:new RegExp(name)}));
      await ready();
    }
    expect(screen.getByRole("heading", {name})).toBeVisible();
    expect(new URLSearchParams(location.search).get("machine") ?? "original").toBe(id);
    expect(classicSaves()).toEqual(expected);

    vi.useFakeTimers();
    await act(async () => { click(lever); });
    const reserved: MachineState = JSON.parse(localStorage.getItem(machineKey(id))!);
    expect(reserved).toEqual(beginMachineSpin(createMachine(id, seed), reserved.pending!.at));
    const back = english ? /LOBBY/ : /酒店前台/;
    expect(screen.getByRole("button", {name:back})).toBeDisabled();
    await tick(650);
    if (id === "wheel") {
      expect(screen.getByRole("button", {name:back})).toBeDisabled();
      expect(JSON.parse(localStorage.getItem(machineKey(id))!)).toEqual(reserved);
      click(/启动轮盘/);
      await tick(300);
    }
    await tick(300);
    expect(screen.getByTestId("classic-paid").textContent).toBe(paid);
    expected[index] = JSON.stringify(settleMachineSpin(reserved));
    click(back);
    vi.useRealTimers();
    expect(location.pathname + location.search).toBe("/midnight-lucky-hotel/?lang=" + lang);
    expect(classicSaves()).toEqual(expected);
    expect(store.get(CHIME_SAVE)).toBe(stay);
    expect(store.get(CHIME_STORY_KEY)).toBe(letters);
    expect(store.get(ARCHIVE_KEY)).toBe(original);
  }
  expect(readGuestbook().played).toEqual(cabinets.map(c => c.id));

  click(/The Thirteenth Chime/);
  // This is the first lazy import of the story bundle after all four cabinets.
  // Wait for it with real timers. Settlement below still has exactly 300 ms.
  const bank = await screen.findByRole("button", {name:/Bank & spin/}, {timeout:4000});
  expect(readSession()).toEqual(garden);
  vi.useFakeTimers();
  fireEvent.click(bank);
  await tick(300);
  expect(readSession()).toEqual(dispatch(garden, {type:"collect", action:"keep", again:true}));
  click(/Lobby/);
  expect(location.search).toBe("?lang=en");
  expect(classicSaves()).toEqual(expected);
  expect(store.get(ARCHIVE_KEY)).toBe(original);
  expect(store.get(CHIME_STORY_KEY)).toBe(letters);
});
