import { expect, it } from "vitest";
import { createRun } from "@/core/run";
import { resolveSpin } from "@/core/settlement";
import { evaluateBaseWins } from "@/core/paylines";
import { BASE_PAYTABLE } from "@/content/base-machine";
import type { Grid, PartId, ReelDraw, ReelSet, RunState } from "@/core/types";

function resolve(grid: Grid, part: PartId, omen = 0, free = false) {
  const strips = grid.map(column => [...column, "blank", "blank", "blank"]) as unknown as ReelSet;
  const draw: ReelDraw = { strips, grid, stops: [0, 0, 0], rng: { value: 99 } };
  const state: RunState = { ...createRun(8), phase: "AWAITING_INTERVENTION", service: "chapel",
    reels: strips, omen, partSlots: [{ id: part, level: 1 }, null, null, null, null],
    pendingSpin: { draw, wager: free ? 0 : 10, bankrollBefore: 100, isFree: free } };
  return resolveSpin(state, draw);
}
const dead: Grid = [["blank","cherry","lemon"],["lemon","blank","cherry"],["cherry","lemon","blank"]];
const sevens: Grid = [["seven","blank","lemon"],["seven","lemon","cherry"],["seven","cherry","blank"]];

it("a paid missed Seven stores an omen, but a free spin cannot farm charges", () => {
  const paid = resolve(dead, "omen-collector", 2);
  expect(paid.state.omen).toBe(3);
  expect(paid.payout).toBe(0);
  expect(resolve(dead, "omen-collector", 2, true).state.omen).toBe(2);
});

it("three omens cash out once and grant exactly one bonus spin, never a free-spin loop", () => {
  const paid = resolve(sevens, "omen-collector", 3);
  expect(paid.attribution.part).toBe(30);
  expect(paid.state.omen).toBe(0);
  expect(paid.state.freeSpinQueue).toBe(1);
  expect(resolve(sevens, "omen-collector", 2).state.freeSpinQueue).toBe(0);
  expect(resolve(sevens, "omen-collector", 3, true).state.freeSpinQueue).toBe(0);
  expect(resolve(sevens, "omen-collector", 0).attribution.part).toBe(0);
});

it("multiple Seven lines cannot redeem the same omens twice", () => {
  const grid: Grid = [["seven","seven","seven"],["seven","seven","seven"],["seven","seven","seven"]];
  const result = resolve(grid, "omen-collector", 3);
  expect(result.attribution.part).toBe(30);
  expect(result.state.freeSpinQueue).toBe(1);
});

it("two scattered cracks salvage once and a newly revealed cherry line really pays", () => {
  const grid: Grid = [["crack","cherry","lemon"],["cherry","crack","bell"],["cherry","lemon","seven"]];
  expect(evaluateBaseWins(grid, BASE_PAYTABLE)).toHaveLength(0);
  const result = resolve(grid, "scrap-magnet");
  expect(result.attribution.part).toBe(20);
  expect(result.attribution.base).toBe(6);
  expect(result.payout).toBe(26);
  expect(result.state.reels.flat()).not.toContain("crack");
  expect(result.events.some(e => e.type === "OVERLOAD")).toBe(false);
});

it("one crack plus wilds is not two physical pieces of scrap", () => {
  const result = resolve([["crack","cherry","lemon"],["wild","blank","bell"],["cherry","lemon","seven"]], "scrap-magnet");
  expect(result.attribution.part).toBe(0);
  expect(result.state.reels.flat()).toContain("crack");
});

it("a first bell line leaves a permanent wild for subsequent spins", () => {
  const result = resolve([["bell","cherry","blank"],["bell","lemon","blank"],["bell","seven","blank"]], "midnight-bell");
  expect(result.state.reels[0][0]).toBe("wild");
  expect(result.state.reels[1][0]).toBe("bell");
  expect(result.events.some(e => e.type === "OVERLOAD")).toBe(false);
});
