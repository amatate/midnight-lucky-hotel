/**
 * node scripts/chime-panorama-audit.ts [samples=256] [firstSeed=1]
 * C10 short stay: same seeds for each core and policy, starting Curtain and
 * fruit Supper only. Pass the interval, no retry. Counts use starts, not wins.
 * Threshold arrays are cumulative >=2, >=3, >=4, >=5 different positions.
 * A conflict requires a strict tradeoff between the best visible payouts and
 * the most NEW positions. A tie in money or new positions is not a sacrifice.
 * choices and tradeCrosses count starts with at least one such choice. Buy:
 * spend the notch on a column for more new lines but less than the cash play.
 * Lose: the cash play pays more than keeping but lights fewer new positions.
 * Skip: taking the money adds no new line when a lower-paying play would.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts";
import type { Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";

const { begin, canRing, cleared, CORES, lineCount, met, roomAt, step, total } = await import("../src/chime/campaign.ts");
const n = Number(process.argv[2] ?? 256), start = Number(process.argv[3] ?? 1);
if (!Number.isSafeInteger(n) || n < 1 || !Number.isSafeInteger(start) || start < 1 || start + n > 2 ** 32)
  throw Error("Expected positive sample count and first uint32 seed");
const policies = ["keep", "cash", "ink"] as const;
const levels = [2, 3, 4, 5];
const examples: Record<string, unknown> = {};

function inspect(s: Stay) {
  assert(s.pending);
  const seen = new Set(s.spins.flatMap(t => t.lines.map(l => l.lineId)));
  const moves: Action[] = ["keep"];
  if (s.gear) moves.push(0, 1, 2);
  if (canRing(s)) moves.push("chime");
  const options = moves.map(action => {
    const next = step(s, { type: "collect", action, again: false });
    const t = next.spins.at(-1)!;
    assert(!next.pending && t.action === action && t.ordinal === s.spins.length + 1);
    assert.deepEqual(t.stops, s.pending);
    const fresh = t.lines.map(l => l.lineId).filter(id => !seen.has(id));
    assert.equal(lineCount(next), seen.size + fresh.length);
    return { next, action, payout: t.payout, fresh };
  });
  // Preserve order on ties: keep, left, middle, right, ring. Ink breaks ties by cash.
  const keep = options[0]!;
  const cash = options.reduce((a,b) => b.payout > a.payout ? b : a);
  const ink = options.reduce((a,b) => b.fresh.length > a.fresh.length ||
    (b.fresh.length === a.fresh.length && b.payout > a.payout) ? b : a);
  const trade = ink.payout < cash.payout && ink.fresh.length > cash.fresh.length;
  const buy = trade && typeof ink.action === "number";
  const lose = trade && keep.fresh.length > cash.fresh.length && cash.payout > keep.payout;
  const skip = trade && !cash.fresh.length;
  if (s.machine.core === "kitchen") {
    const example = { seed: s.seed, prior: s.spins.map(t => t.action), seen: [...seen],
      options: options.map(({action, payout, fresh}) => [action, payout, fresh]) };
    if (buy && ink.payout < keep.payout) examples.buyBelowKeep ??= example;
    if (lose && skip) examples.eraseAllNew ??= example;
    if (buy && seen.size === 3 && skip) examples.fourth ??= example;
    if (buy && seen.size === 4 && skip) examples.fifth ??= example;
    if (ink.fresh.length > cash.fresh.length && ink.payout === cash.payout) examples.sameMoney ??= example;
  }
  return { keep, cash, ink, flags: {
    trade, buy, buyBelowKeep: buy && ink.payout < keep.payout, lose, skip,
    afterTwo: trade && seen.size >= 2,
    freeLine: ink.fresh.length > cash.fresh.length && ink.payout === cash.payout
  }};
}

function run(seed: number, core: Core, policy: typeof policies[number]) {
  let s = begin(seed, core, 2, 10), first = 0;
  const flags = new Set<string>();
  const crossed = new Set<number>();
  while (s.phase !== "bill") {
    if (s.phase === "rest") s = step(s, { type: "install", part: null });
    assert.equal(s.phase, "ready");
    const o = inspect(step(s, { type: "pull" }));
    for (const [name, yes] of Object.entries(o.flags)) if (yes) flags.add(name);
    if (o.flags.trade) for (const goal of levels)
      if (lineCount(o.cash.next) < goal && goal <= lineCount(o.ink.next)) crossed.add(goal);
    s = o[policy].next;
    if (s.spins.length === 3) first = lineCount(s);
  }
  const lines = lineCount(s);
  assert.equal(met(s), lines >= 2);
  assert.equal(cleared(s), lines >= 2 && total(s) >= roomAt(s).fee);
  if (core === "kitchen" && lines === 5 && cleared(s)) {
    examples.fullSky ??= { seed, policy, payout: total(s), actions: s.spins.map(t => t.action) };
  }
  return { first, lines, funded: total(s) >= roomAt(s).fee, crossed, flags };
}

for (const core of CORES) for (const policy of policies) {
  const rows = Array.from({ length: n }, (_, i) => run(start + i, core, policy));
  const count = (test: (r: typeof rows[number]) => boolean) => rows.filter(test).length;
  const choices = Object.fromEntries(["trade","buy","buyBelowKeep","lose","skip","afterTwo","freeLine"]
    .map(name => [name, count(r => r.flags.has(name))]));
  console.log(JSON.stringify({ core, policy, start, n,
    first3: levels.map(goal => count(r => r.first >= goal)),
    all6: levels.map(goal => count(r => r.lines >= goal)),
    withFee: levels.map(goal => count(r => r.lines >= goal && r.funded)),
    tradeCrosses: levels.map(goal => count(r => r.crossed.has(goal))), choices }));
}
console.log(JSON.stringify({ kitchen: examples }));
