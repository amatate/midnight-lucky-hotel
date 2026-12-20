import { expect, it } from "vitest";
import { begin, step, type Stay } from "@/chime/campaign";
import { roundFit } from "@/chime/feedback/round-fit";
import type { Action, Part } from "@/chime/types";

const pass = { type: "install", part: null } as const;
function round(s: Stay, first: Action = "keep", last: Action = "keep") {
  for (const action of [first, "keep", last] as const) {
    const draw = step(s, { type: "pull" });
    s = step(draw, { type: "collect", action });
    if (draw === s) throw Error("Invalid round");
  }
  return s;
}
function fit(s: Stay, part: Part, slot = 0) {
  const next = step(s, { type: "install", part, slot });
  expect(next.phase).toBe("ready");
  return next;
}

it("shows the lost third-ticket diagonal from the first ticket's brass paint", () => {
  const s = round(begin(2, "kitchen", 2));
  const proposed = fit(s, "lacquer").machine;
  const saved = JSON.stringify([s, proposed]);
  const { from, to } = roundFit(s, proposed)!;
  expect(from.tickets).toEqual(s.spins);
  expect(from.after).toEqual(s.machine);
  expect([from.total, to.total]).toEqual([114, 36]);
  expect(from.tickets[2]!.lines[0]?.lineId).toBe("diagonal-up");
  expect(to.tickets[2]!.lines).toEqual([]);
  expect(to.tickets[0]!.effects.some(e => e.source === "lacquer")).toBe(true);
  expect(to.tickets[2]!.before.used).toContain("lacquer");
  expect(to.tickets[2]!.before.reels).not.toEqual(from.tickets[2]!.before.reels);
  expect(JSON.stringify([s, proposed])).toBe(saved);
  expect(roundFit(step(s, pass), proposed)).toBeUndefined();
});

it("carries a first-ticket root through a miss to a second line, without borrowing end-of-round jam", () => {
  const s = round(begin(9, "kitchen", 2));
  const { from, to } = roundFit(s, fit(s, "infection").machine)!;
  expect([from.total, to.total]).toEqual([45, 132]);
  expect(to.tickets.map(t => t.before.fruit)).toEqual([1, 2, 2]);
  expect(to.tickets[1]!.before.rooted).toBe(true);
  expect(to.tickets.map(t => t.lines.map(l => l.lineId))).toEqual([["top"], [], ["diagonal-up"]]);
  expect(to.tickets.map(t => t.payout)).toEqual([45, 0, 87]);
  expect(to.after.fruit).toBe(0);
});

it("replays a full-slot replacement and a refit on the original nudged ticket in both rulesets", () => {
  for (const rules of [9,10] as const) {
    const first = round(begin(36, "kitchen", 4, rules));
    const s = round(fit(first, "twins", 2), 0);
    const swapped = step(s, { type: "swap", index: 0, slot: 2 });
    expect(swapped.machine.parts).toEqual(["curtain","supper","echo","warmth"]);
    const { from, to } = roundFit(s, swapped.machine)!;
    expect(from.tickets).toEqual(s.spins.slice(-3));
    expect(from.total).toBe(rules === 9 ? 216 : 96);
    expect(to.tickets).toEqual(round(step(first, pass), 0).spins.slice(-3));
    expect(to.total).toBe(96);
    expect(roundFit(swapped, s.machine)).toEqual({ from: to, to: from });
  }
});

it("uses the refitted core on both sides but changes the menu on only the proposed side", () => {
  const s = step(round(begin(2, "kitchen", 2)), { type: "core", core: "security" });
  const proposed = step(s, { type: "meal" }).machine;
  const { from, to } = roundFit(s, proposed)!;
  const security = begin(2, "security", 2);
  expect(from.tickets).toEqual(round(security).spins);
  expect(to.tickets).toEqual(round(step(security, { type: "meal" })).spins);
  expect([from.total, to.total]).toEqual([54, 36]);
  expect(roundFit(s, { ...proposed, core: "kitchen" })).toBeUndefined();
});

it("keeps real bell strikes or declines the comparison when either side loses the seven or core", () => {
  const s = round(step(round(begin(322, "chapel", 4)), pass), "keep", "chime");
  expect(roundFit(s, s.machine)?.from.tickets).toEqual(s.spins.slice(-3));
  // Infection on #5 removes the sole physical seven on #6.
  expect(roundFit(s, fit(s, "infection").machine)).toBeUndefined();
  const refit = step(s, { type: "core", core: "repair" });
  expect(roundFit(refit, refit.machine)).toBeUndefined();
});
