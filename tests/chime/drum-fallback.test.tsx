import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHIME_STOPS, ChimeDrums } from "@/chime/ChimeDrums";
import type { Grid } from "@/core/types";
import type { HotelDrumFrame } from "@/presentation/hotel-drum-scene";

const renderer = vi.hoisted(() => vi.fn<(
  props: { onReady: (ready: boolean) => void; frame: HotelDrumFrame }
) => null>(() => null));
vi.mock("@/app/components/HotelDrums", () => ({ HotelDrums: renderer }));
const ready = (ok: boolean) => act(() => renderer.mock.calls.at(-1)![0].onReady(ok));
const pass = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const start: Grid = [["cherry","cherry","cherry"], ["wild","blank","cherry"], ["bell","food","seven"]];
const end: Grid = [["bell","lemon","wild"], ["seven","seven","seven"], ["food","cherry","bell"]];
const idle = { grid: start, spinning: false, reducedMotion: false, highlighted: [], preview: null, spinId: 0, english: false };
const pull = { ...idle, grid: end, spinning: true, spinId: 1 };
const tapes = () => Array.from(document.querySelectorAll<HTMLElement>(".chime-tape[data-motion=spin]"));
const symbols = () => tapes().map(tape => [0,1,2].map(row =>
  tape.querySelector<HTMLElement>(`[data-row="${row}"] [data-symbol]`)?.dataset.symbol));

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); renderer.mockClear(); });

describe("Chime paper drums", () => {
  it("never mounts WebGL in lightweight or quiet mode; seats three real windows in order", () => {
    const { container, rerender } = render(<ChimeDrums {...idle} lightweight/>);
    rerender(<ChimeDrums {...pull} lightweight/>);
    expect(container.firstChild).toHaveAttribute("data-lightweight");
    expect(symbols()).toEqual(start);
    const pool = Array.from(container.querySelectorAll(".chime-paper img"));
    let elapsed = 0;
    for (const [i, time] of CHIME_STOPS.entries()) {
      pass(time + 20 - elapsed);
      elapsed = time + 20;
      expect(tapes().filter(t => t.dataset.seated)).toHaveLength(i + 1);
      expect(symbols().slice(0, i + 1)).toEqual(end.slice(0, i + 1));
    }
    expect(Array.from(container.querySelectorAll(".chime-paper img")).every((img, i) => img === pool[i])).toBe(true);
    rerender(<ChimeDrums {...pull} spinning={false} lightweight/>);
    rerender(<ChimeDrums {...pull} spinId={2} grid={start} reducedMotion/>);
    expect(tapes()).toHaveLength(0);
    expect(container.firstChild).toHaveAttribute("data-quiet");
    expect(Array.from(container.querySelectorAll<HTMLElement>("[data-symbol]"), face => face.dataset.symbol)).toEqual(end.flat());
    expect(renderer).not.toHaveBeenCalled();
  });

  it("defers a cold WebGL start until rest; a lost context never replays a stopped reel", () => {
    const { container, rerender } = render(<ChimeDrums {...idle}/>);
    rerender(<ChimeDrums {...pull}/>);
    pass(320);
    const first = tapes()[0];
    ready(true);
    expect(container.firstChild).toHaveAttribute("data-renderer", "2d");
    expect(renderer.mock.calls.at(-1)![0].frame.plan).toBeNull();
    expect(tapes()[0]).toBe(first);
    rerender(<ChimeDrums {...pull} spinning={false}/>);
    expect(container.firstChild).toHaveAttribute("data-renderer", "3d");
    rerender(<ChimeDrums {...pull} grid={start} spinId={2}/>);
    expect(renderer.mock.calls.at(-1)![0].frame.plan?.cycleKey).toBe("chime-2");
    pass(1100);
    ready(false);
    expect(container.firstChild).toHaveAttribute("data-renderer", "2d");
    expect(tapes().map(t => !!t.dataset.seated)).toEqual([true,false,false]);
    expect(symbols()[0]).toEqual(start[0]);
    pass(300);
    expect(symbols()).toEqual(start);
  });

  it("keeps four distinct paper cells on identical strips through cruise, brake and recoil", () => {
    const cherries: Grid = [start[0], start[0], start[0]];
    render(<ChimeDrums {...pull} lightweight grid={cherries} strips={cherries}/>);
    for (const dt of [230, 530, 160, 64]) {
      pass(dt);
      expect(symbols()).toEqual(cherries);
      for (const tape of tapes()) {
        expect(tape.children).toHaveLength(4);
        expect(tape.querySelector('[data-row="-1"]')).not.toBeNull();
      }
    }
  });

  it("does not reuse readiness after toggling, and cleans up frames on hiding and exit", () => {
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const { container, rerender, unmount } = render(<ChimeDrums {...idle}/>);
    ready(true);
    rerender(<ChimeDrums {...pull}/>);
    pass(280);
    rerender(<ChimeDrums {...pull} lightweight/>);
    expect(tapes()).toHaveLength(3);
    rerender(<ChimeDrums {...pull}/>);
    expect(container.firstChild).toHaveAttribute("data-renderer", "2d");
    const visibility = (value: boolean) => {
      hidden.mockReturnValue(value);
      document.dispatchEvent(new Event("visibilitychange"));
    };
    visibility(true);
    expect(vi.getTimerCount()).toBe(0);
    pass(1400);
    visibility(false);
    expect(symbols()).toEqual(end);
    rerender(<ChimeDrums {...idle}/>);
    expect(container.firstChild).toHaveAttribute("data-renderer", "2d");
    rerender(<ChimeDrums {...pull} lightweight spinId={2}/>);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    visibility(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
