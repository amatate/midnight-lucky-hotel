import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChimeDrums } from "@/chime/ChimeDrums";
import { evaluateBaseWins } from "@/core/paylines";
import type { Grid } from "@/core/types";
import { BASE_PAYTABLE } from "@/content/base-machine";

const original: Grid = [["cherry", "lemon", "cherry"], ["cherry", "bell", "cherry"], ["bell", "cherry", "lemon"]];
const nudged: Grid = [["lemon", "cherry", "bell"], original[1], original[2]];
const props = { grid: original, spinning: false, reducedMotion: false, highlighted: [], preview: null, spinId: 1, english: true };
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("ChimeDrums", () => {
  it("shows all nine detailed faces and exactly one line, marking non-payline changes separately", () => {
    const { container } = render(<ChimeDrums {...props} reducedMotion grid={nudged}
      highlighted={evaluateBaseWins(nudged, BASE_PAYTABLE)} marked={[[1,2]]} />);
    expect(container.querySelectorAll("img[src$='-v2.webp']")).toHaveLength(9);
    expect(Array.from(container.querySelectorAll("[data-win]"), cell => cell.getAttribute("data-cell")))
      .toEqual(["0-2","1-1","2-0"]);
    expect(container.querySelector("[data-part]")).toHaveAttribute("data-cell","1-2");
    expect(container.querySelector("polyline")).toHaveAttribute("data-line", "diagonal-up");
  });

  it("steps up and back on one reel only and never reverses a confirmed preview", () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<ChimeDrums {...props} />);
    const preview = <ChimeDrums {...props} grid={nudged} preview={0} />;
    rerender(preview);
    expect(container.querySelectorAll("[data-motion=up]")).toHaveLength(1);
    expect(container.querySelectorAll("[data-motion=rest]")).toHaveLength(2);
    rerender(<ChimeDrums {...props} />);
    expect(container.querySelectorAll("[data-motion=back]")).toHaveLength(1);
    rerender(preview);
    rerender(<ChimeDrums {...props} grid={nudged} />);
    expect(container.querySelector("[data-motion=back]")).toBeNull();
    act(() => { vi.advanceTimersByTime(210); });
    expect(container.querySelectorAll("[data-motion=rest]")).toHaveLength(3);
    expect(screen.getByRole("img", { name: "Reel 1: Lemon, Cherry, Bell" })).toBeVisible();
  });

  it("suppresses duplicate taps on swipes; hides inputs and payouts during a spin", () => {
    const onColumn=vi.fn(), onSwipe=vi.fn();
    const { container, rerender } = render(<ChimeDrums {...props} onColumn={onColumn} onSwipe={onSwipe} />);
    const button = screen.getByRole("button", { name: /Reel 2/ });
    fireEvent.pointerDown(button, { isPrimary:true, button:0, pointerId:1, clientX:50, clientY:150 });
    fireEvent.pointerUp(button, { pointerId:1, clientX:58, clientY:80 });
    fireEvent.click(button, { detail:1 });
    expect(onSwipe).toHaveBeenCalledWith(1);
    expect(onColumn).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(onColumn).toHaveBeenCalledWith(1);
    rerender(<ChimeDrums {...props} onColumn={onColumn} spinning spinId={2} grid={nudged}
      highlighted={evaluateBaseWins(nudged, BASE_PAYTABLE)} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector("polyline")).toBeNull();
    expect(container.querySelectorAll("[data-motion=spin]")).toHaveLength(3);
  });
});
