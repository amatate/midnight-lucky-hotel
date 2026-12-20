/**
 * node scripts/chime-encore-audit.ts [samples=256] [firstSeed=1]
 * Three paired kitchen openings; only the first three public tickets.
 * One JSON line per policy. Comparisons exclude stays without a recommendation.
 * Kitchen cannot ring: "unavailable" is not a win. For those demonstrations
 * alone, also report what would happen if kitchen kept the notch instead.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts"; // Register the same source import hooks; does not run the full audit.
import type { Stay, Ticket } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";
import type { Encore } from "../src/chime/lesson/encore.ts";

const { begin, preview, step, total } = await import("../src/chime/campaign.ts");
const { encore } = await import("../src/chime/lesson/encore.ts");
const { recommend, sameGesture } = await import("../src/chime/lesson/encore-pick.ts");

const samples = Number(process.argv[2] ?? 256), firstSeed = Number(process.argv[3] ?? 1);
if (!Number.isSafeInteger(samples) || samples < 1 || !Number.isSafeInteger(firstSeed) ||
    firstSeed < 1 || firstSeed + samples > 2 ** 32 || process.argv.length > 4) {
  throw new Error("Expected: positive sample count and first seed, last seed <= 4294967295");
}

const policies = ["hold", "greedy", "rightFirst"] as const;
type Policy = typeof policies[number];
function choose(s: Stay, policy: Policy): Action {
  if (!s.gear || policy === "hold") return "keep";
  if (policy === "rightFirst") return s.spins.length === 0 ? 2 : "keep";
  // No future draw. Preserve the notch on ties; prefer the leftmost tied gain.
  let winner: Action = "keep", best = preview(s, winner).payout;
  for (const reel of [0, 1, 2] as const) {
    const payout = preview(s, reel).payout;
    if (payout > best) { best = payout; winner = reel; }
  }
  return winner;
}

function firstRest(seed: number, policy: Policy) {
  let s = begin(seed, "kitchen");
  for (let i = 0; i < 3; i++) {
    assert.equal(s.phase, "ready");
    s = step(s, { type: "pull" });
    assert.equal(s.phase, "choose");
    s = step(s, { type: "collect", action: choose(s, policy), again: false });
  }
  assert.equal(s.phase, "rest");
  assert.equal(s.pending, null);
  assert.equal(s.spins.length, 3);
  return s;
}

function replay(s: Stay, core: Core, tickets: readonly Ticket[]) {
  const at = tickets.findIndex(t => t.action !== "keep");
  return at < 0 ? encore(s, core) : encore(s, core, at, tickets[at]!.action);
}

const comparisons = () => ({ win: 0, tie: 0, loss: 0 });
function count(c: ReturnType<typeof comparisons>, demo: number, against: number) {
  c[demo > against ? "win" : demo < against ? "loss" : "tie"]++;
}
function stats() {
  return {
    shown: 0, firstSeed: null as number | null, noCoreEvent: 0, noEventOnMove: 0,
    vsActual: comparisons(), vsKitchenSameMoves: { ...comparisons(), unavailable: 0 },
    vsKitchenAsDisplayed: comparisons(), ringVsKitchenHold: comparisons(), switchedCoreOnPlayerMovesVsActual: comparisons()
  };
}

function record(s: Stay, demo: Encore, ...reports: ReturnType<typeof stats>[]) {
  const actual = total(s);
  const kitchen = replay(s, "kitchen", demo.tickets);
  const swapped = replay(s, demo.core, s.spins);
  const displayed = sameGesture(s, demo, "kitchen");
  assert(swapped && displayed);
  if (!kitchen) assert(demo.tickets.some(t => t.action === "chime"));
  assert.deepEqual(displayed, kitchen ?? encore(s, "kitchen"));
  // Charging and welding are real events even when they pay nothing immediately.
  const fired = (t: Ticket) => t.effects.some(e => e.source === demo.core);
  for (const out of reports) {
    out.shown++;
    out.firstSeed ??= s.seed;
    if (!demo.tickets.some(fired)) out.noCoreEvent++;
    if (!demo.tickets.some(t => t.action !== "keep" && fired(t))) out.noEventOnMove++;
    count(out.vsActual, demo.total, actual);
    count(out.vsKitchenAsDisplayed, demo.total, displayed.total);
    count(out.switchedCoreOnPlayerMovesVsActual, swapped.total, actual);
    if (kitchen) count(out.vsKitchenSameMoves, demo.total, kitchen.total);
    else {
      out.vsKitchenSameMoves.unavailable++;
      count(out.ringVsKitchenHold, demo.total, displayed.total);
    }
  }
}

for (const policy of policies) {
  const all = stats();
  const cores = { kitchen: stats(), security: stats(), repair: stats(), chapel: stats() };
  let firstAbsent: number | null = null;
  for (let i = 0; i < samples; i++) {
    const s = firstRest(firstSeed + i, policy);
    const before = structuredClone(s);
    const demo = recommend(s);
    // Rotation between valid demonstrations can use the seed. Require an
    // exact replay using only the three settled stops, never another pull.
    assert.deepEqual(replay(s, "kitchen", s.spins)?.tickets, s.spins);
    if (!demo) firstAbsent ??= s.seed;
    else {
      assert.deepEqual(demo.tickets.map(t => t.stops), s.spins.map(t => t.stops));
      assert.deepEqual(demo, replay(s, demo.core, demo.tickets));
      record(s, demo, all, cores[demo.core]);
    }
    assert.deepEqual(s, before, `Stay changed: ${policy}, seed ${s.seed}`);
  }
  console.log(JSON.stringify({ policy, firstSeed, samples, absent: samples - all.shown, firstAbsent, all, cores }));
}
