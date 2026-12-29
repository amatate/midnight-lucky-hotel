import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { begin, CORES, step, total } from "@/chime/campaign";
import { auditions } from "@/chime/lesson/audition";
import { EncoreRoom } from "@/chime/lesson/EncoreRoom";
import { encore } from "@/chime/lesson/encore";
import { demonstration, recommend, solves } from "@/chime/lesson/encore-pick";
import type { Core } from "@/chime/types";

vi.mock("@/presentation/audio", () => ({ unlockAudio: () => true, playSfx: vi.fn() }));
afterEach(cleanup);

function rest(seed: number, core: Core = "kitchen", rules: 9 | 10 = 10) {
  let s = begin(seed, core, 0, rules);
  for (let i = 0; i < 3; i++) s = step(step(s, { type: "pull" }), { type: "collect", action: "keep" });
  return s;
}

it("offers all three guests, preferring a real and solvable slip on either ruleset", () => {
  for (const rules of [9, 10] as const) for (const core of CORES) for (const seed of [6, 16, 22, 123]) {
    const s = rest(seed, core, rules);
    const initial = JSON.stringify(s);
    const guests = auditions(s, recommend(s));
    expect(guests.map(g => g.answer.core)).toEqual(CORES.filter(c => c !== core));
    for (const { answer, round, practice } of guests) {
      expect(round.rules).toBe(rules);
      expect(practice).toBe(!demonstration(s, answer.core));
      expect(round === s).toBe(!practice);
      expect(solves(answer, encore(round, answer.core)!)).toBe(true);
    }
    expect(auditions(step(s, { type: "core", core: guests[0]!.answer.core }))).toEqual([]);
    expect(JSON.stringify(s)).toBe(initial);
  }
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
function show(seed: number) {
  const s = rest(seed);
  const guests = auditions(s);
  const onFit = vi.fn();
  render(<EncoreRoom s={s} english reduce guests={guests} answer={guests[0]!.answer}
    onFit={onFit} onBack={vi.fn()} />);
  return { s, onFit };
}

it("plays house slips without banking, signing or carrying over a notch", () => {
  const { s, onFit } = show(123);
  expect(recommend(s)).toBeUndefined();
  tap(/Celeste.*Ring/);
  expect(button("Ring")).toBeDisabled();
  tap(/^#3/);
  tap("Ring");
  expect(screen.getByText(/Solved · #3 · Practice 45/)).toBeVisible();
  const totals = () => document.querySelector(".cex-totals");
  expect(totals()).toHaveTextContent("House score0");
  expect(totals()).not.toHaveTextContent("Banked");
  expect(screen.getByText(/If fitted · Chime 0\/2/)).toBeVisible();
  tap(/Rika.*Weld/);
  expect(button("Reset notch")).toBeDisabled();
  tap("Show me");
  expect(screen.getByText(/Her take · #1 · Practice 21/)).toBeVisible();
  expect(onFit).not.toHaveBeenCalled();
  tap("Fit Repair");
  expect(onFit).toHaveBeenCalledExactlyOnceWith("repair");
  expect(s).toEqual(rest(123));
  expect(total(s)).toBe(21);
});

it("restores the player's real three tickets and baseline when switching back from a house trial", () => {
  const { s, onFit } = show(16);
  tap(/Celeste.*Ring/);
  tap("Show me");
  expect(screen.getByText(/Above banked by 45/)).toBeVisible();
  tap(/Rika.*Weld/);
  expect(screen.getByText("House slips")).toBeVisible();
  tap(/Celeste.*Ring/);
  expect(screen.getByText("Your slips")).toBeVisible();
  expect(button("Reset notch")).toBeDisabled();
  expect(document.querySelector(".cex-totals")).toHaveTextContent("Banked15");
  expect(total(s)).toBe(15);
  expect(onFit).not.toHaveBeenCalled();
});
