import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { preview } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import { playMechanicalBed, playSfx } from "@/presentation/audio";

vi.mock("@/presentation/audio", () => ({
  playSfx: vi.fn(), playMechanicalBed: vi.fn(() => vi.fn()),
  playLeverDetentTone: vi.fn(), unlockAudio: vi.fn()
}));

const chain = { type: "collect", action: "keep", again: true } as const;
const one = dispatch(openStay(160, "kitchen"), { type: "pull" });
const two = dispatch(one, chain);
const three = dispatch(two, chain);
const winner = three.stay.spins[1]!;
const next = preview(three.stay, "keep");
const storage = new Map<string,string>();
const mount = () => render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
const advance = (ms:number) => act(() => { vi.advanceTimersByTime(ms); });
const gold = () => document.querySelector<HTMLButtonElement>(".pull-button")!;
const tap = () => fireEvent.click(gold());
const drums = () => document.querySelector(".chime-drums")!;
const faces = () => Array.from(drums().querySelectorAll<HTMLElement>("[data-symbol]"), face => face.dataset.symbol);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  storage.set(CHIME_SAVE, JSON.stringify(two.book));
  vi.stubGlobal("localStorage", {
    getItem: (key:string) => storage.get(key) ?? null,
    setItem: (key:string,value:string) => { storage.set(key,value); }
  });
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  storage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function expectThirdPending() {
  expect(readSession()).toEqual(three);
  expect(faces()).toEqual(next.grid.flat());
  expect(gold()).toBeEnabled();
}

it("banks 24 + 20 once, holds the winning faces and hides the next draw until it spins", () => {
  expect(winner.effects.map(e => e.amount)).toEqual([24,20]);
  expect(winner.grid).not.toEqual(next.grid);
  mount();
  tap();
  tap();
  expect(readSession()).toEqual(three);
  expect(document.querySelector(".c-bill")).toHaveTextContent(/50\s*\/\s*32/);
  expect(document.querySelector(".cr-count")).toHaveTextContent("+24");
  expect(document.querySelector(".c-strip")).toHaveTextContent("6 → 50");
  expect(playSfx).toHaveBeenCalledWith("big-win");
  expect(playSfx).not.toHaveBeenCalledWith("spin");
  expect(faces()).toEqual(winner.grid.flat());
  advance(300);
  expect(faces()).toEqual(winner.grid.flat());
  expect(gold()).toBeDisabled();
  tap();
  advance(300);
  expect(drums()).toHaveAttribute("aria-busy","true");
  expect(document.querySelector(".cr-count")).toHaveTextContent("+44");
  expect(vi.mocked(playSfx).mock.calls.filter(([sound])=>sound==="spin")).toHaveLength(1);
  expect(vi.mocked(playSfx).mock.calls.filter(([sound])=>sound==="big-win")).toHaveLength(1);
  advance(700);
  expect(gold()).toBeDisabled();
  tap();
  expect(readSession()).toEqual(three);
  advance(720);
  expect(vi.mocked(playSfx).mock.calls.filter(([sound])=>sound==="stop")).toHaveLength(3);
  expectThirdPending();
});

it.each([200,800])("returns straight to the saved draw after hiding at %i ms", ms => {
  const hidden = vi.spyOn(document,"hidden","get").mockReturnValue(false);
  mount();
  tap();
  advance(ms);
  hidden.mockReturnValue(true);
  fireEvent(document,new Event("visibilitychange"));
  vi.clearAllMocks();
  advance(5000);
  expect(readSession()).toEqual(three);
  hidden.mockReturnValue(false);
  fireEvent(document,new Event("visibilitychange"));
  expectThirdPending();
  advance(3000);
  expectThirdPending();
  expect(playSfx).not.toHaveBeenCalled();
  expect(playMechanicalBed).not.toHaveBeenCalled();
});

it("restores mid-handoff without a new draw, automatic bank or replayed sounds", () => {
  const view = mount();
  tap();
  advance(150);
  view.unmount();
  vi.clearAllMocks();
  mount();
  expectThirdPending();
  advance(3000);
  expectThirdPending();
  expect(playSfx).not.toHaveBeenCalled();
  expect(playMechanicalBed).not.toHaveBeenCalled();
});

it("does not add a winner pause with reduced motion", () => {
  storage.set("midnight-lucky-hotel.reduce-flash","1");
  mount();
  tap();
  advance(180);
  expectThirdPending();
});

it("keeps the ordinary six-point prize on the original spin cadence", () => {
  storage.set(CHIME_SAVE, JSON.stringify(one.book));
  mount();
  tap();
  expect(drums()).toHaveAttribute("aria-busy","true");
  advance(1420);
  expect(readSession()).toEqual(two);
  expect(faces()).toEqual(winner.grid.flat());
  expect(gold()).toBeEnabled();
});
