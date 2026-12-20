/**
 * node scripts/chime-first-audit.ts [samples=1024] [firstSeed=1]
 * Standard Kitchen, no equipment. Pull and keep three times, then replay the
 * finished round (one notch at most). No later ticket is opened. Counts are
 * stays, not independent draws. A "gain" means strictly higher payout now.
 * Early = spend on the first such ticket, highest preview (left breaks ties).
 * Later = best 3-ticket TOTAL in hindsight if the notch is retained until
 * after that ticket, including never spending it. This is not a live policy.
 * Next = skip the first gain, then spend at the next gain, if any. Last =
 * skip both early tickets and spend only on a strict gain on ticket three.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts";
import type { Stay } from "../src/chime/campaign.ts";
import type { Encore } from "../src/chime/lesson/encore.ts";

const { begin, offers, preview, step, total } = await import("../src/chime/campaign.ts");
const { variations } = await import("../src/chime/lesson/encore.ts");
const { comparison, practice } = await import("../src/chime/feedback/ledger.ts");

const samples = Number(process.argv[2] ?? 1024), firstSeed = Number(process.argv[3] ?? 1);
if (process.argv.length > 4 || !Number.isSafeInteger(samples) || samples < 1 ||
    !Number.isSafeInteger(firstSeed) || firstSeed < 1 || firstSeed + samples > 2 ** 32)
  throw Error("Expected positive sample count and first seed, last seed <= 4294967295");

const first = { paid: 0, paidCanRaise: 0, zeroRescue: 0, zeroStuck: 0, allNudgesWorse: 0 };
const opening = { anyGain: 0, firstGainAt: [0,0,0], gainCount: [0,0,0,0], threeZeros: 0, threeUnrescuable: 0 };
const last = { gain: 0, rescue: 0, raise: 0, bestTies: 0, allWorse: 0, reachedUnspentByEarly: 0, gainIfReached: 0 };
const conflicts = { earlyBeforeLast: 0, laterWins: 0, tie: 0, earlyWins: 0, bestLaterWinsOnThird: 0,
  bothHaveImmediateGain: 0, bothGainLaterWins: 0, earlyBelowHold: 0,
  nextVsEarly: { win: 0, tie: 0, loss: 0 }, lastVsEarly: { win: 0, tie: 0, loss: 0 } };
const shop = { useful: [0,0,0,0], raisesTotal: [0,0,0,0], usefulOrPractice: [0,0,0,0] };
const parts = new Map<string, { shown: number; useful: number; raisesTotal: number; lower: number; example: number }>();
const demos: Record<string, unknown> = {};

function workshop(s: Stay) {
  const catalog = offers(s);
  assert.equal(catalog.length, 3);
  const choices = catalog.map(part => {
    const fit = comparison(s, { ...s.machine, parts: [part] }, part);
    assert(fit && fit.fromTotal === total(s));
    const delta = fit.toTotal - fit.fromTotal;
    const example = !fit.useful && Boolean(practice(zh => zh, s, part));
    const p = parts.get(part) ?? { shown: 0, useful: 0, raisesTotal: 0, lower: 0, example: 0 };
    p.shown++;
    if (fit.useful) p.useful++;
    if (delta > 0) p.raisesTotal++;
    if (delta < 0) p.lower++;
    if (example) p.example++;
    parts.set(part, p);
    return { part, useful: fit.useful, delta, example };
  });
  // Exact first click, including the default fruit menu. Fixed examples are
  // not personal evidence; a real mark/strip change can still pay zero.
  shop.useful[choices.filter(x => x.useful).length]!++;
  shop.raisesTotal[choices.filter(x => x.delta > 0).length]!++;
  shop.usefulOrPractice[choices.filter(x => x.useful || x.example).length]!++;
  return choices;
}

const at = (take: Encore) => take.tickets.findIndex(t => t.action !== "keep");
const describe = (take: Encore) => ({ actions: take.tickets.map(t => t.action),
  payouts: take.tickets.map(t => t.payout), total: take.total });
function inspect(seed: number) {
  let s = begin(seed, "kitchen");
  assert(s.rules === 10 && !s.machine.parts.length);
  const previews: number[][] = [];
  for (let i = 0; i < 3; i++) {
    s = step(s, { type: "pull" });
    assert(s.phase === "choose" && s.gear);
    previews.push((["keep",0,1,2] as const).map(a => preview(s,a).payout));
    s = step(s, { type: "collect", action: "keep", again: false });
  }
  assert(s.phase === "rest" && s.spins.length === 3 && s.gear);
  const takes = variations(s, "kitchen");
  const held = takes[0]!;
  assert(takes.length === 10 && at(held) === -1);
  assert.deepEqual(held.tickets, s.spins);
  const turns = previews.map((values, i) => {
    const keep = values[0]!, best = Math.max(...values.slice(1));
    const moves = takes.filter(t => at(t) === i);
    assert.deepEqual(moves.map(t => t.tickets[i]!.payout), values.slice(1));
    return { keep, best, gain: best > keep, move: moves[values.slice(1).indexOf(best)]! };
  });
  const one = turns[0]!, three = turns[2]!;
  if (one.keep) {
    first.paid++;
    if (one.gain) first.paidCanRaise++;
  } else if (one.gain) first.zeroRescue++;
  else first.zeroStuck++;
  if (one.best < one.keep) first.allNudgesWorse++;
  if (three.gain) {
    last.gain++;
    if (three.keep) last.raise++; else last.rescue++;
  } else if (three.best === three.keep) last.bestTies++;
  else last.allWorse++;

  const gains = turns.filter(t => t.gain), early = gains[0]?.move;
  opening.gainCount[gains.length]!++;
  if (!held.total) {
    opening.threeZeros++;
    if (!early) opening.threeUnrescuable++;
  }
  if (early) {
    opening.anyGain++;
    opening.firstGainAt[at(early)]!++;
    if (early.total < held.total) conflicts.earlyBelowHold++;
  }
  if (!early || at(early) === 2) {
    last.reachedUnspentByEarly++;
    if (three.gain) last.gainIfReached++;
  }
  const choices = workshop(s);
  const demo = (label: string, later?: Encore) => {
    demos[label] ??= { seed, previews, held: describe(held), early: early && describe(early),
      later: later && describe(later), choices };
  };
  if (early && at(early) < 2) {
    conflicts.earlyBeforeLast++;
    const outcome = (take: Encore) => take.total > early.total ? "win" : take.total === early.total ? "tie" : "loss";
    conflicts.nextVsEarly[outcome(gains[1]?.move ?? held)]++;
    conflicts.lastVsEarly[outcome(three.gain ? three.move : held)]++;
    const later = takes.filter(t => at(t) > at(early)).reduce((a,b) => b.total > a.total ? b : a, held);
    const wins = later.total > early.total;
    if (gains.length >= 2) {
      conflicts.bothHaveImmediateGain++;
      if (wins) conflicts.bothGainLaterWins++;
    }
    if (wins) {
      conflicts.laterWins++;
      if (at(later) === 2) conflicts.bestLaterWinsOnThird++;
      if (at(early) === 0 && at(later) === 2 && !one.keep && later.total - early.total >= 10)
        demo("rescueNowVsLast", later);
    } else if (later.total === early.total) conflicts.tie++;
    else {
      conflicts.earlyWins++;
      if (at(early) === 0 && at(later) === 2 && !one.keep) demo("rescueNowBetter", later);
    }
  }
  if (early && early.total < held.total) demo("instantGainLosesOverall");
  if (!held.total && !early) demo("nothingPays");
  if (one.best < one.keep && three.gain && early && at(early) === 2) demo("protectWinThenSpend");
  if (!held.total && early && at(early) === 2) demo("onlyLastRescues");
  if (!early && choices.every(x => !x.useful)) demo("noGainNoPersonalProof");
  if (choices.every(x => x.useful) && choices.some(x => x.delta > 0)) demo("threeProofs");
}
for (let i = 0; i < samples; i++) inspect(firstSeed + i);
console.log(JSON.stringify({ samples, firstSeed, first, opening, last, conflicts }));
console.log(JSON.stringify({ shop, parts: Object.fromEntries(parts) }));
console.log(JSON.stringify({ order: ["keep","left","middle","right"], demos }));
