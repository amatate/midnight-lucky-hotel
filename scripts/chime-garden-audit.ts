/**
 * node scripts/chime-garden-audit.ts [pairedGardenEntries=256] [firstSeed=1]
 * Consecutive c10 kitchen starts, no retry, keep six, skip upgrades, print #1.
 * Switch to each core and choose each vine BEFORE drawing the same Garden stops.
 * Control path keeps every ticket, skips upgrades, stops counting on natural success.
 * "None" means no public solution along that path, not impossibility under all builds.
 * Counts are entries, not tickets. Unless marked down, use the initial ↗.
 * Zero is the core's own award on the first solution, not the total payout.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts";
import type { Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";

const { begin, canRing, cleared, CORES, pair, roomAt, step } = await import("../src/chime/campaign.ts");
const n = Number(process.argv[2] ?? 256), start = Number(process.argv[3] ?? 1);
if (!Number.isSafeInteger(n) || n < 1 || !Number.isSafeInteger(start) || start < 1 || start + n > 2 ** 32)
  throw Error("Expected positive paired entry count and starting uint32 seed");

function draw(s: Stay) {
  if (s.phase === "rest") s = step(s, { type: "install", part: null });
  assert.equal(s.phase, "ready");
  return step(s, { type: "pull" });
}
function entrance(seed: number) {
  const fresh = begin(seed, "kitchen", 0, 10);
  let s = fresh;
  for (let i = 0; i < roomAt(fresh).tickets; i++)
    s = step(draw(s), { type: "collect", action: "keep", again: false });
  if (!cleared(s)) return;
  return step(step(s, { type: "pay", index: 0 }), { type: "next" });
}

function board(s: Stay) {
  assert(s.pending && s.gear && !s.machine.parts.length);
  const moves: Action[] = ["keep", 0, 1, 2];
  if (canRing(s)) moves.push("chime");
  const options = moves.map(action => {
    const after = step(s, { type: "collect", action, again: false });
    const t = after.spins.at(-1)!;
    assert(!after.pending && t.action === action && t.ordinal === s.spins.length + 1);
    assert.deepEqual(t.stops, s.pending);
    return { action, payout: t.payout, both: pair(t), lamp: t.effects.some(e => e.source === "lamp"),
      coreAmount: t.effects.find(e => e.source === s.machine.core)?.amount };
  });
  const keep = options[0]!;
  const best = (xs: typeof options) => xs.reduce((a, b) => b.payout > a.payout ? b : a);
  const solutions = options.filter(o => o.both);
  // Keep a natural pair. Otherwise take the highest-paying immediate solution.
  const solution = keep.both ? keep : solutions.length ? best(solutions) : undefined;
  if (solution) assert.notEqual(solution.coreAmount, undefined);
  return {
    seed: s.seed, ticket: s.spins.length + 1, standard: s.cards[0]!.total, stops: s.pending,
    keep, solution, greedy: best(options),
    lure: options.find(o => keep.both && !o.both && o.payout > keep.payout)
  };
}
type Board = ReturnType<typeof board>;
function control(entry: Stay, core: Core, flip: boolean) {
  let s = step(entry, { type: "core", core });
  if (flip) s = step(s, { type: "flip" });
  assert(s.room === 1 && s.machine.core === core && s.lamp === (flip ? "diagonal-down" : "diagonal-up"));
  const rows: Board[] = [];
  while (s.phase !== "bill") {
    s = draw(s);
    const visible = board(s);
    rows.push(visible);
    if (visible.keep.both) break;
    s = step(s, { type: "collect", action: "keep", again: false });
  }
  return rows;
}

const entries: Stay[] = [];
let seed = start;
while (entries.length < n) {
  if (seed >= 2 ** 32) throw Error("Ran out of uint32 seeds");
  const s = entrance(seed++);
  if (s) entries.push(s);
}
console.log(JSON.stringify({ firstSeed: start, lastSeed: seed - 1, starts: seed - start, pairedEntries: n, rules: 10 }));
const pct = (num: number, den: number) => den ? +(100 * num / den).toFixed(1) : null;
for (const core of CORES) {
  const trials = entries.map(s => {
    const up = control(s, core, false), down = control(s, core, true);
    for (let i = 0; i < Math.min(up.length, down.length); i++) assert.deepEqual(up[i]!.stops, down[i]!.stops);
    return { up, down };
  });
  const examples = (test: (up: Board, down: Board) => boolean) => {
    const pair = trials.find(r => test(r.up[0]!, r.down[0]!));
    return pair && { ...pair.up[0], downKeep: pair.down[0]!.keep };
  };
  if (core === "kitchen") console.log(JSON.stringify({ firstTicket: {
    deviceOnly: examples(b => !b.keep.lamp && b.keep.coreAmount !== undefined && !!b.solution),
    lampOnly: examples(b => b.keep.lamp && !b.keep.both && !!b.solution),
    losePair: examples(b => !!b.lure), flipBeforeDraw: examples((b, d) => !b.solution && d.keep.both)
  }}));
  for (const through of [1, 3, roomAt(entries[0]!).tickets]) {
    const paths = trials.map(({ up, down }) => ({ up: up.slice(0, through), down: down.slice(0, through) }));
    const has = (rows: Board[]) => rows.some(b => b.solution);
    const first = paths.map(p => p.up.find(b => b.solution)).filter(b => b !== undefined);
    const none = n - first.length;
    const nonCash = first.filter(b => b.solution!.coreAmount === 0).length;
    const charges = core === "repair" ? 0 : nonCash; // Welding is a mutation, not stored charge.
    const count = (test: (b: Board) => boolean) => paths.filter(p => p.up.some(test)).length;
    console.log(JSON.stringify({ core, through, entries: n, upPossible: first.length, none, nonePct: pct(none, n),
      downPossible: paths.filter(p => has(p.down)).length,
      onlyDown: paths.filter(p => !has(p.up) && has(p.down)).length,
      neither: paths.filter(p => !has(p.up) && !has(p.down)).length,
      natural: count(b => b.keep.both), oneToBoth: count(b => !!b.solution && b.keep.lamp !== (b.keep.coreAmount !== undefined)),
      higherBreaksPair: count(b => !!b.lure), greedyMiss: count(b => !!b.solution && !b.greedy.both),
      firstSolutionNonCashCore: nonCash, nonCashPctOfPossible: pct(nonCash, first.length),
      zeroCharge: charges, chargePctOfPossible: pct(charges, first.length) }));
  }
}
