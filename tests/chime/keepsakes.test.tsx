import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ROOMS, type KeyCard } from "@/chime/campaign";
import { KeyAlbum, EmbossedKey } from "@/chime/keepsakes/KeyAlbum";
import { BAR_MS, INTRO_MS, durationMs, renderKeys, scoreKey } from "@/chime/keepsakes/melody";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import { CHIME_STORY_KEY } from "@/chime/story/journal";

const audio = vi.hoisted(() => ({
  play: vi.fn((_buffer: Float32Array): (() => void) => audio.stop), stop: vi.fn(), unlock: vi.fn(() => true),
  mix: { muted: false, sfx: 1 }
}));
vi.mock("@/presentation/audio", () => ({playMechanicalBed:audio.play, unlockAudio:audio.unlock}));
vi.mock("@/presentation/audio-settings", () => ({useAudioSettings: () => audio.mix}));

function key(room = 0): KeyCard {
  return { room, total: ROOMS[room]!.fee + 10, topup: 0, spin: {
    grid: [["cherry","lemon","seven"],["blank","cherry","lemon"],["seven","bell","cherry"]],
    ordinal: 3, action: 0, effects: [{source:"base",amount:6}], payout: 6,
    lines: [{lineId:"diagonal-down", cells:[[0,0],[1,1],[2,2]], symbol:"cherry", multiplier:.6}]
  }};
}
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
});
afterEach(() => {
  cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); vi.useRealTimers(); audio.mix.muted = false;
});
const hit = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", {name}));
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

it("reads the actual nine stops, reverses the nudged reel and accents only saved paylines", () => {
  const card = key();
  const score = scoreKey(card);
  expect(score.notes.map(n => n.symbol)).toEqual(["seven","lemon","cherry","blank","cherry","lemon","seven","bell","cherry"]);
  expect(score.notes.filter(n => n.accent).map(n => [n.x,n.y])).toEqual([[0,0],[1,1],[2,2]]);
  const held = {...card, spin: {...card.spin, action: "keep" as const}};
  expect(scoreKey(held).notes[0]?.symbol).toBe("cherry");
  const nudged = renderKeys([card]);
  expect(renderKeys([held]).some((x,i) => x !== nudged[i])).toBe(true);
});

it("makes a bounded deterministic medley with the chosen lead-in, not seven identical tones", () => {
  const cards = ROOMS.map((_, i) => key(i));
  const data = renderKeys(cards, "bell");
  expect(data.length).toBe(Math.ceil(durationMs(cards.length) * SAMPLE_RATE / 1000));
  const peak = data.reduce((p,x) => Math.max(p, Math.abs(x)), 0);
  expect(peak).toBeGreaterThan(.2);
  expect(peak).toBeLessThan(1);
  const again = renderKeys(cards, "bell");
  expect(data.every((n,i) => n === again[i])).toBe(true);
  const click = renderKeys(cards, "click");
  expect(data.subarray(0,1200).some((v,i) => v !== click[i])).toBe(true);
  expect(new Set(cards.map(c => scoreKey(c).notes.map(n => n.midi).join("-"))).size).toBe(7);
});

it("keeps a full board bounded, with a distinct bar per room and a voice for each printed event", () => {
  const stamped = ROOMS.map((_, i) => {
    const card = key(i);
    card.spin.grid = [["bell","bell","bell"], ["bell","bell","bell"], ["bell","bell","bell"]];
    card.spin.lines = (["top","middle","bottom"] as const).map((lineId, y) => {
      const row = y as 0 | 1 | 2;
      return { lineId, cells:[[0,row],[1,row],[2,row]], symbol:"bell", multiplier:1.5 };
    });
    return card;
  });
  const samples = renderKeys(stamped);
  const start = Math.floor(INTRO_MS * SAMPLE_RATE / 1000);
  const step = Math.round(BAR_MS * SAMPLE_RATE / 1000);
  const traces = stamped.map((_,i) => samples.subarray(start + i * step, start + (i + 1) * step));
  for (const [i, track] of traces.entries()) {
    expect(traces.slice(i + 1).every(other => track.some((v,j) => v !== other[j]))).toBe(true);
  }
  const instruments = (["kitchen", "security", "repair", "chapel"] as const).map(source => {
    const card = stamped[3]!;
    card.spin.effects = [{source, amount:0}];
    card.spin.action = source === "chapel" ? "chime" : 2;
    expect(renderKeys([card], "bell").every(v => Math.abs(v) < 1)).toBe(true);
    return scoreKey(card).instrument;
  });
  expect(instruments).toEqual(["glass","iron","silver","bronze"]);
});

it("leaves an empty album empty, with no play or unlock", () => {
  render(<KeyAlbum cards={[]} english={false}/>);
  expect(screen.getAllByRole("button")).toHaveLength(7);
  expect(screen.getAllByRole("button").every(b => b.hasAttribute("disabled"))).toBe(true);
  expect(screen.getByText(/付清房费/)).toBeVisible();
  expect(audio.unlock).not.toHaveBeenCalled();
});

it("draws saved lines, shows the selected print and separates top-up from spin income", () => {
  const card = key();
  const view = render(<EmbossedKey card={{...card, total:30, topup:2}} english={false}/>);
  expect(view.container.querySelector('[data-line="diagonal-down"]')).toHaveAttribute("points","15,15 45,45 75,75");
  expect(screen.getByText(/拨第1轮/)).toBeVisible();
  fireEvent.click(screen.getByText(/卡背/));
  expect(screen.getByText("左上至右下 · 樱桃")).toBeVisible();
  expect(screen.getByText("旅费补差")).toHaveTextContent("−2");
  expect(screen.getByText("本房总收入（含这一转）")).toHaveTextContent("30");
  expect(screen.getByText("这一转到账")).toHaveTextContent("+6");
});

it("plays a partial album in floor order and stops on selection, unmount or natural end", () => {
  const cards = Object.freeze([key(4),key(1)]);
  const view = render(<KeyAlbum cards={cards} english/>);
  const selected = () => screen.getByRole("button",{pressed:true});
  expect(selected()).toHaveAccessibleName("Gramophone");
  expect(audio.play).not.toHaveBeenCalled();
  hit(/Play all/);
  wait(42 + INTRO_MS);
  expect(selected()).toHaveAccessibleName("Garden");
  expect(audio.play).toHaveBeenCalledOnce();
  expect(view.container.querySelectorAll('.ck-roll [data-note="true"]')).toHaveLength(1);
  wait(BAR_MS);
  expect(selected()).toHaveAccessibleName("Gramophone");
  hit("Garden");
  expect(audio.stop).toHaveBeenCalledOnce();
  hit(/Play key/);
  wait(50 + durationMs(1));
  expect(audio.stop).toHaveBeenCalledTimes(2);
  hit(/Play all/);
  wait(50);
  view.unmount();
  expect(audio.stop).toHaveBeenCalledTimes(3);
  expect(vi.getTimerCount()).toBe(0);
});

it("shows the score in silent mode, honors the saved sound, and never writes either save", () => {
  localStorage.setItem(CHIME_STORY_KEY, JSON.stringify({
    version: 1, step: 0, completed: ["arrival"], positions: {}, bookmark: null, choices: { sound:"bell" }
  }));
  const writes = vi.spyOn(Storage.prototype,"setItem");
  audio.mix.muted = true;
  const view = render(<KeyAlbum cards={[key()]} english={false}/>);
  expect(screen.getByText(/铃铛叮当/)).toBeVisible();
  hit(/看谱/);
  wait(INTRO_MS + 50);
  expect(view.container.querySelector('.ck-imprint [data-note="true"] img')).toHaveAttribute("src",expect.stringContaining("seven-v2"));
  expect(audio.unlock).not.toHaveBeenCalled();
  expect(audio.play).not.toHaveBeenCalled();
  hit(/停止/);
  expect(writes).not.toHaveBeenCalled();
});

it("silences the paid card on hide, on another dialog opening, and before a delayed start", () => {
  const card = key();
  const view = render(<EmbossedKey card={card} english/>);
  hit(/Play key/);
  wait(60);
  vi.spyOn(document,"hidden","get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(audio.stop).toHaveBeenCalledOnce();
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
  hit(/Play key/);
  wait(60);
  view.rerender(<EmbossedKey card={card} english active={false}/>);
  expect(audio.stop).toHaveBeenCalledTimes(2);
  view.rerender(<EmbossedKey card={card} english/>);
  hit(/Play key/);
  fireEvent(window, new Event("pagehide"));
  wait(80);
  expect(audio.play).toHaveBeenCalledTimes(2);
});
