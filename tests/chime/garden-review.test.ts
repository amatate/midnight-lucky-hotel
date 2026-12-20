import { expect, it } from "vitest";
import { begin, preview, step, type Command, type Stay } from "@/chime/campaign";
import { gardenReview, gardenTrials } from "@/chime/feedback/garden-review";
import type { Action, Core } from "@/chime/types";

const k = "keep", pass = { type: "install", part: null } as const;
const pay = { type: "pay", index: 0 } as const, next = { type: "next" } as const;
function play(s: Stay, ...moves: (Command | Action)[]) {
  for (const move of moves) {
    const after = typeof move === "object" ? step(s, move) :
      step(step(s, { type: "pull" }), { type: "collect", action: move });
    if (after === s || after.phase === "choose") throw Error("Illegal fixture move");
    s = after;
  }
  return s;
}
function garden(seed: number, core: Core = "kitchen", rules: 9 | 10 = 10) {
  const s = play(begin(seed, "kitchen", 0, rules), k,k,k,pass,k,k,k,pay,next);
  return core === "kitchen" ? s : play(s, { type: "core", core });
}

it("remembers a real success on the bill without repeating it at the next break", () => {
  const first = play(garden(2), k,k,k);
  expect(gardenReview(first)).toMatchObject({ kind: "actual", ticket: first.spins[0] });
  const second = play(first, pass,k,k,k);
  expect(gardenReview(second)).toBeUndefined();
  const bill = play(second, pass,k,k,k);
  expect(gardenReview(bill)).toMatchObject({ kind: "actual", ticket: first.spins[0] });
  expect(gardenReview(play(bill, { type: "leave" }))).toBeUndefined();
});

it("prefers an original-direction solution over a later flip, even after changing machines and lamps", () => {
  const first = play(garden(19), k);
  const expected = preview(step(first, { type: "pull" }), 1);
  const s = play(first, k,k, { type: "flip" }, { type: "core", core: "repair" });
  const saved = JSON.stringify(s);
  expect(gardenTrials(s, s.spins[2]!).some(t => t.line && t.device && t.lamp === "diagonal-down")).toBe(true);
  const review = gardenReview(s)!;
  expect(review.kind).toBe("same");
  expect(review.ticket.ordinal).toBe(2);
  expect(review.answer).toEqual({ action: 1, lamp: "diagonal-up", line: true, device: true, result: expected });
  expect(JSON.stringify(s)).toBe(saved);
});

it("never lends a spent notch, and distinguishes a prior flip from an unsolvable single light", () => {
  const flip = gardenReview(play(garden(10), 0,k,k))!;
  expect(flip).toMatchObject({ kind: "flip", ticket: { ordinal: 3, gear: false, lamp: "diagonal-up" },
    answer: { action: k, lamp: "diagonal-down", line: true, device: true } });
  expect(flip.trials.map(t => t.action)).toEqual([k,k]);
  const single = gardenReview(play(garden(14), k,k,k))!;
  expect(single).toMatchObject({ kind: "single", ticket: { ordinal: 2 }, answer: { action: k, line: false, device: true } });
  expect(single.trials.some(t => t.line && t.device)).toBe(false);
});

it("uses the saved charging rules and only offers a bell with the original charge, notch and seven", () => {
  for (const rules of [9,10] as const) {
    const s = play(garden(1, "chapel", rules), k,k,k);
    const held = gardenTrials(s, s.spins[1]!)[0]!;
    expect(held).toMatchObject({ action: k, line: true, device: rules === 10 });
    expect(held.result.effects).toEqual(s.spins[1]!.effects);
  }
  const s = play(garden(199, "chapel"), k,k,k);
  expect(gardenReview(s)).toMatchObject({ kind: "same", ticket: { ordinal: 3 },
    answer: { action: "chime", result: { payout: 102 } } });
  expect(gardenTrials(s, s.spins[0]!).some(t => t.action === "chime")).toBe(false);
});

it("uses the Royal ticket value only when Garden is selected", () => {
  const royal = play(begin(3, "kitchen", 4),
    k,{ type: "record", index: 0 },k,k, pass,k,0,k, pass,0,k,k, pay,next,
    2,k,k, pass,0,k,k, pay,next);
  const offer = gardenReview(play(royal, k,k,k));
  expect(offer).toMatchObject({ kind: "same", ticket: { ordinal: 2 }, answer: { action: 2, result: { payout: 390 } } });
  const other = play(royal, { type: "omit", task: 1 }, k,k,k);
  expect(gardenReview(other)).toBeUndefined();
  expect(gardenTrials(other, other.spins[0]!)).toEqual([]);
});
