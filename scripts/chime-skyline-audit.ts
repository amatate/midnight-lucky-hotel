/**
 * node scripts/chime-skyline-audit.ts [startsPerCore=256] [firstSeed=1]
 * Reach room 3 via chime-audit's real task run from Standard. Pair every
 * policy on that exact first entry; prior-room retries count, Skyline retries
 * don't. The mid-break replay is descriptive, never used to choose an action.
 * Every count is per entry, not per ticket. The same seeds recur across cores.
 * Marks = [both, steady only, burst only, neither]. Cash excludes top-ups;
 * funded includes the available bag. Gained/lost compare to the locked goal.
 * Hold/cash/task apply in Skyline only. All take the audited specialist offer.
 * Akane results use the same steady-first, switch-on-burst guest policy for
 * each strategy. WDL = [guest wins, draws, guest losses], including failures.
 */
import assert from "node:assert/strict";
import { installation, run, statistics } from "./chime-audit.ts";
import type { Command, Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";

const { begin, step, ROOMS, CORES, canRing, met, steady, burst, total, deficit, allowance, cleared } =
  await import("../src/chime/campaign.ts");
const { variations } = await import("../src/chime/lesson/encore.ts");
const { rivalSlips } = await import("../src/chime/feedback/rival.ts");
const { result } = await import("../src/chime/feedback/match.ts");
const n = Number(process.argv[2] ?? 256), start = Number(process.argv[3] ?? 1);
if (!Number.isSafeInteger(n) || n < 1 || !Number.isSafeInteger(start) || start < 0 || start + n > 2 ** 32)
  throw Error("Expected positive starts per core and uint32 first seed");
const { bet, tickets, fee } = ROOMS[3];
assert.deepEqual([bet, tickets, fee], [50, 6, 460]);
type Contract = Stay["contract"];
const policies = ["hold", "cash", "task"] as const;
type Policy = typeof policies[number];
const other = (goal: Contract) => goal === "burst" ? "steady" : "burst";
const toggle = { type: "contract" } as const;
const skip = { type: "install", part: null } as const;
const send = (s: Stay, c: Command) => {
  const next = step(s, c);
  assert.notEqual(next, s, JSON.stringify([s.seed, s.room, s.phase, c]));
  return next;
};

function original(seed: number, core: Core) {
  let entry: Stay | undefined, mid: Stay | undefined;
  const stop = Symbol();
  let bill: Stay | undefined;
  try {
    run(seed, core, "task", 0, statistics(), { observe(_, cmd, after) {
      if (after.room !== 3) return;
      if (cmd.type === "next") entry = after;
      if (after.phase === "rest") mid = after;
      if (after.phase === "bill") { bill = after; throw stop; }
    }});
  } catch (error) { if (error !== stop) throw error; }
  if (!entry) return;
  assert(mid && bill && entry.rules === 10 && entry.retry !== 3 && entry.contract === "burst");
  return { entry, mid, bill };
}

function pick(s: Stay, policy: Policy) {
  const moves: Action[] = ["keep"];
  if (policy !== "hold" && s.gear) moves.push(0, 1, 2);
  if (policy !== "hold" && canRing(s)) moves.push("chime");
  const choices = moves.map(action => {
    const next = send(s, { type: "collect", action, again: false });
    const paid = next.spins.at(-1)!.payout;
    // Exact room-3 branch of the reference audit. Ties keep the first move.
    const saved = action === "keep" && next.spins.length % 3 ? .8 : 0;
    const progress = s.contract === "burst" ? Number(met(next)) : Math.min(3, steady(next));
    const lock = next.phase === "bill" && cleared(next) ? 500 : 0;
    const value = policy === "task" ? paid / bet + saved + 3 * progress + lock : paid;
    return { next, value };
  });
  return choices.reduce((a,b) => b.value > a.value ? b : a).next;
}
function round(s: Stay, policy: Policy) {
  for (let i = 0; i < 3; i++) s = pick(send(s, { type: "pull" }), policy);
  return s;
}
function status(s: Stay) {
  const a = steady(s) >= 3, b = burst(s) >= 3 * bet;
  assert.equal(met(s), s.contract === "burst" ? b : a);
  return a && b ? "both" : a ? "steadyOnly" : b ? "burstOnly" : "neither";
}
function assess(s: Stay) {
  assert.equal(allowance(s), Math.min(s.bag, bet)); // No exchanges in these policies.
  return { status: status(s), met: met(s), cash: total(s) >= fee, funded: deficit(s) <= allowance(s),
    cleared: cleared(s), switched: s.changed };
}
function compare(entry: Stay, policy: Policy, goal: Contract, reference: Stay) {
  const half = round(goal === entry.contract ? entry : send(entry, toggle), policy);
  const alternate = send(half, toggle);
  assert(alternate.changed && alternate.contract === other(goal));
  assert.equal(step(alternate, toggle), alternate);
  const finish = (mid: Stay) => round(send(mid, installation(mid, "task")), policy);
  const locked = finish(half);
  // Rescue a hit already on the table. Reference audit always switches off
  // steady if a burst is banked, even in the "both" case.
  const simple = met(alternate) ? finish(alternate) : locked;
  if (policy === "task" && goal === "steady") assert.deepEqual(simple, reference);
  // On an unresolved board only: try steady with two marks, burst otherwise.
  const lean = status(half) === "neither" && (steady(half) >= 2 ? "steady" : "burst") !== goal
    ? finish(alternate) : simple;
  for (const end of [locked, simple, lean]) {
    assert(end.phase === "bill" && end.spins.length === tickets);
    assert.deepEqual(end.spins.map(t => t.stops), reference.spins.map(t => t.stops));
  }
  const diverged = half.spins.some((t, i) => t.action !== reference.spins[i]!.action);
  return { half: assess(half), locked: assess(locked), simple: assess(simple), lean: assess(lean), diverged,
    simpleBill: simple };
}

const entries = CORES.flatMap(core => Array.from({ length: n }, (_, i) => original(start + i, core))
  .filter(row => row !== undefined));
// Only now replay *completed* first rounds. A real fork offers both exclusive
// outcomes. A hard fork additionally has no single way to get both.
const forks = entries.map(({mid}) => {
  const states = new Set(variations(mid, mid.machine.core).map(t => status({ ...mid, spins: t.tickets })));
  const fork = states.has("steadyOnly") && states.has("burstOnly");
  return { fork, hard: fork && !states.has("both"), either: [...states].some(x => x !== "neither") };
});
console.log(JSON.stringify({ n, start, starts: n * CORES.length, bet, tickets, fee, entries: entries.length,
  byCore: CORES.map(core => [core, entries.filter(r => r.entry.machine.core === core).length]),
  priorRetry: entries.filter(r => r.entry.retry !== null).length,
  fullTopUp: entries.filter(r => allowance(r.entry) === bet).length,
  anyFirstHalfSolution: forks.filter(f => f.either).length, forks: forks.filter(f => f.fork).length,
  hardForks: forks.filter(f => f.hard).length }));
const bills: Record<Policy, Stay[]> = { task: entries.map(r => r.bill), hold: [], cash: [] };
for (const policy of policies) for (const goal of ["burst","steady"] as const) {
  const rows = entries.map(({entry,bill}) => compare(entry, policy, goal, bill));
  if (policy !== "task" && goal === "steady") bills[policy] = rows.map(r => r.simpleBill);
  const count = (test: (r: typeof rows[number]) => boolean) => rows.filter(test).length;
  const report = (key: "half" | "locked" | "simple" | "lean") => {
    const marks = (["both","steadyOnly","burstOnly","neither"] as const)
      .map(status => count(r => r[key].status === status));
    return { marks, met: count(r => r[key].met), cash: count(r => r[key].cash),
      funded: count(r => r[key].funded), cleared: count(r => r[key].cleared),
      topUpPaid: count(r => r[key].cleared && !r[key].cash),
      changes: count(r => r[key].switched), gained: count(r => !r.locked.cleared && r[key].cleared),
      lost: count(r => r.locked.cleared && !r[key].cleared) };
  };
  const { marks, met: done, cash, funded } = report("half");
  console.log(JSON.stringify({ policy, goal, entries: rows.length, half: { marks, done, cash, funded,
    differentMovesVsReference: count(r => r.diverged) },
    locked: report("locked"), simple: report("simple"), lean: report("lean") }));
}

// Changing the scoreboard is not changing a contract or replaying a guest
// move. No simulation gets to see Akane's answer.
function vsAkane(s: Stay) {
  assert(s.phase === "bill" && s.spins.length === tickets);
  const rival = rivalSlips(s);
  assert.deepEqual(rival.map(t => t.stops), s.spins.map(t => t.stops));
  const best = result(s.spins, rival, "burst", bet);
  const count = result(s.spins, rival, "steady", bet);
  assert(best.you === burst(s) && count.you === steady(s));
  return { burst: best, steady: count };
}
function akaneReport(policy: Policy) {
  const matches = bills[policy].map(bill => ({
    seed: bill.seed, core: bill.machine.core, ...vsAkane(bill)
  }));
  const wdl = [1, 0, -1] as const;
  const record = (rule: Contract) => wdl.map(lead => matches.filter(m => m[rule].lead === lead).length);
  const changes = (test: (burst: number, steady: number) => boolean) =>
    matches.filter(m => test(m.burst.lead, m.steady.lead)).length;
  const matrix = wdl.map(a => wdl.map(b => changes((x,y) => x === a && y === b)));
  return {
    policy, entries: matches.length, burstWDL: record("burst"), steadyWDL: record("steady"),
    burstRowsSteadyColumnsWDL: matrix, flip: changes((a,b) => a*b < 0), bothTie: changes((a,b) => !a && !b),
    burstDecisiveToTie: changes((a,b) => !!a && !b), steadyDecisiveToTie: changes((a,b) => !!b && !a),
    firstFlip: matches.find(m => m.burst.lead * m.steady.lead < 0) ?? null
  };
}
console.log(JSON.stringify({ akane: akaneReport("task") }));

// Fixed, separately labelled repros, not additional samples. Starting kitchen,
// six + nine + six untouched tickets, skip every fitting. #506 prints the third
// Panorama ticket (as in the phone QA); all other keys use their first ticket.
function demo(seed: number, moves: Partial<Record<number, Action>>, switchAtBreak = false) {
  let s = begin(seed);
  while (s.room < 3) {
    if (s.phase === "bill") {
      s = send(send(s, { type: "pay", index: seed === 506 && s.room === 2 ? 2 : 0 }), { type: "next" });
    } else if (s.phase === "rest") s = send(s, skip);
    else s = send(send(s, { type: "pull" }), { type: "collect", action: "keep" });
  }
  let half = "";
  for (let i = 1; i <= tickets; i++) {
    if (s.phase === "rest") {
      half = status(s);
      if (switchAtBreak) s = send(s, toggle);
      s = send(s, skip);
    }
    s = send(send(s, { type: "pull" }), { type: "collect", action: moves[i] ?? "keep" });
  }
  return { seed, moves, switchAtBreak, bag: s.bag, payouts: s.spins.map(t => t.payout), akane: vsAkane(s),
    half, end: status(s), total: total(s), short: Math.max(0, deficit(s) - allowance(s)), cleared: cleared(s) };
}
console.log(JSON.stringify({ kitchenSkipAll: [
  demo(506, { 2: 2 }), demo(506, { 1: 1, 6: 0 }), demo(351, { 3: 2 }, true), demo(351, { 1: 0 }),
  demo(1024, {}), demo(12461, {}, true), demo(1387, {})
] }));
console.log(JSON.stringify({ akaneExtra: [akaneReport("cash"), akaneReport("hold")] }));
