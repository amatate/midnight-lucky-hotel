/**
 * node scripts/chime-encore-audit.ts [samples=256] [firstSeed=1] [focus]
 * node scripts/chime-encore-audit.ts 256 1 focus
 * node scripts/chime-encore-audit.ts 256 123457 focus
 * Paired kitchen openings; only the first three public tickets.
 * "focus" limits the run to hold/task and adds challenge controls + examples.
 * An invitation is a generated offer, not evidence anyone took it. Practice
 * never grants signatures. qualifies() describes the same move in live play.
 * One JSON line per policy. Comparisons exclude stays without a recommendation.
 * Kitchen cannot ring: "unavailable" is not a win. For those demonstrations
 * alone, also report what would happen if kitchen kept the notch instead.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts"; // Register the same source import hooks; does not run the full audit.
import type { Stay, Ticket } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";
import type { Encore } from "../src/chime/lesson/encore.ts";

const { begin, preview, step, total, roomAt } = await import("../src/chime/campaign.ts");
const { dispatch, openStay } = await import("../src/chime/journal.ts");
const { duoState, qualifies } = await import("../src/chime/duo/duo.ts");
const { encore, variations } = await import("../src/chime/lesson/encore.ts");
const { notch, recommend, sameGesture, solves } = await import("../src/chime/lesson/encore-pick.ts");

const samples = Number(process.argv[2] ?? 256), firstSeed = Number(process.argv[3] ?? 1);
const focus = process.argv[4] === "focus";
if (!Number.isSafeInteger(samples) || samples < 1 || !Number.isSafeInteger(firstSeed) ||
    firstSeed < 1 || firstSeed + samples > 2 ** 32 || process.argv.length > (focus ? 5 : 4)) {
  throw new Error("Expected: positive sample count and first seed, last seed <= 4294967295");
}

const policies = focus ? ["hold", "task"] as const : ["hold", "greedy", "rightFirst"] as const;
type Policy = typeof policies[number];
function choose(s: Stay, policy: Policy): Action {
  if (!s.gear || policy === "hold") return "keep";
  if (policy === "rightFirst") return s.spins.length === 0 ? 2 : "keep";
  // No future draw. Preserve the notch on ties; prefer the leftmost tied gain.
  // Exact chime-audit/task weights for Standard #1–3: no task progress
  // or final bill yet, just the opportunity cost of the unspent notch.
  const {bet} = roomAt(s);
  const value = (move: Action) => preview(s, move).payout / bet +
    (move === "keep" && policy === "task" && s.spins.length < 2 ? 0.8 : 0);
  let winner: Action = "keep", best = value(winner);
  for (const reel of [0, 1, 2] as const) {
    const payout = value(reel);
    if (payout > best) { best = payout; winner = reel; }
  }
  return winner;
}

function firstRest(seed: number, policy: Policy) {
  let session = openStay(seed, "kitchen");
  for (let i = 0; i < 3; i++) {
    assert.equal(session.stay.phase, "ready");
    const draw = dispatch(session, { type: "pull" });
    assert.equal(draw.stay.phase, "choose");
    session = dispatch(draw, { type: "collect", action: choose(draw.stay, policy), again: false });
  }
  const s=session.stay;
  assert.equal(s.phase, "rest");
  assert.equal(s.pending, null);
  assert.equal(s.spins.length, 3);
  return session;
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

const guests=["security","repair","chapel"] as const;
function guestStats(){
  return {
    available:0, unsigned:0, invited:0, pickedBothHigher:0, pickedBelowBoth:0,
    noSolvingFirstSlip:0, firstSolves:[0,0,0], onlyOneSolution:0,
    legalMoves:0, solutions:0, signsButNotSolution:0, invitationsWithNearMiss:0,
    strongerThanHeld:0, temporaryWeld:0, temporaryNoRecheck:0,
    firstExample:null as ReturnType<typeof example>|null
  };
}
function challenges(){
  return {signedKitchen:0, availableCounts:[0,0,0,0], unshownGuests:0, betterPairHidden:0,
    nearMissExample:null as ReturnType<typeof example>|null,
    hiddenExample:null as ReturnType<typeof example>|null,
    guests:{security:guestStats(),repair:guestStats(),chapel:guestStats()}};
}
function example(s:Stay,take:Encore){
  const k=notch(take), slip=take.tickets[k]!, held=encore(s,take.core)!;
  return {seed:s.seed,core:take.core,actual:total(s),bankedMoves:s.spins.map(x=>x.action),
    ordinal:slip.ordinal,action:slip.action,trial:take.total,
    guestHeld:held.total, heldEvents:held.tickets[k]!.effects.map(e=>[e.source,e.amount]),
    solves:solves(take,held), qualifiesLive:qualifies(slip),
    kitchen:sameGesture(s,take,"kitchen")!.total,
    comparedTo:slip.action==="chime"?"hold":"same",
    events:slip.effects.map(e=>[e.source,e.amount]),lines:slip.lines.map(w=>w.symbol)};
}

// Replay every selectable gesture on the three *already opened* stops with
// the real collect gate. No next draw or mutation of the actual guest book.
function legal(s:Stay,take:Encore){
  let trial=begin(s.seed,take.core,0,s.rules);
  for(const [i,ticket] of take.tickets.entries()){
    const stopped:Stay={...trial,phase:"choose",pending:s.spins[i]!.stops};
    trial=step(stopped,{type:"collect",action:ticket.action,again:false});
    assert.notEqual(trial,stopped);
  }
  assert.equal(trial.phase,"rest");
  assert.deepEqual(trial.spins,take.tickets);
  assert.deepEqual(trial.machine,take.after);
  assert.equal(total(trial),take.total);
}

function controls(session:ReturnType<typeof firstRest>,demo:Encore|undefined,out:ReturnType<typeof challenges>){
  const s=session.stay, {stamps}=duoState(session);
  out.signedKitchen+=Number(!!stamps.kitchen);
  const beatsBoth=(take:Encore)=>take.total>total(s)&&take.total>sameGesture(s,take,"kitchen")!.total;
  let options=0,better:Encore|undefined;
  for(const core of guests){
    const g=out.guests[core];
    g.unsigned+=Number(!stamps[core]);
    const [held,...moves]=variations(s,core);
    assert(held&&notch(held)===-1);
    assert.equal(moves.filter(x=>typeof x.tickets[notch(x)]!.action==="number").length,9);
    const solutions=moves.filter(t=>solves(t,held));
    if(solutions.length){options++;g.available++;}
    for(const take of moves){
      legal(s,take);
      const turn=take.tickets[notch(take)]!;
      if(solves(take,held)){
        assert(qualifies(turn));
        if(!better&&beatsBoth(take))better=take;
      }
    }
    if(demo?.core!==core)continue;
    assert(!stamps[core]&&solutions.length>0);
    const k=notch(demo);
    const selected=demo.tickets[k]!;
    assert.deepEqual(solutions.find(t=>t.tickets[k]!.action===selected.action),demo);
    const signed=duoState(dispatch(session,{type:"core",core})).stamps;
    assert.deepEqual(signed,stamps); // Fitting the guest also earns nothing.
    g.invited++;
    g.pickedBothHigher+=Number(beatsBoth(demo));
    g.pickedBelowBoth+=Number(demo.total<total(s)&&demo.total<sameGesture(s,demo,"kitchen")!.total);
    const earliest=Math.min(...solutions.map(notch));
    g.firstSolves[earliest]!++;
    g.noSolvingFirstSlip+=Number(earliest>0);
    g.onlyOneSolution+=Number(solutions.length===1);
    g.legalMoves+=moves.length;
    g.solutions+=solutions.length;
    const near=moves.filter(t=>qualifies(t.tickets[notch(t)]!)&&!solves(t,held));
    g.signsButNotSolution+=near.length;
    if(near.length){g.invitationsWithNearMiss++;out.nearMissExample??=example(s,near[0]!);}
    g.strongerThanHeld+=Number(demo.total>held.total);
    // Only compare counters across this move. Later tickets can add their own welds.
    if(core==="repair"&&(demo.tickets[k+1]?.before??demo.after).silver===selected.before.silver){
      g.temporaryWeld++;
      g.temporaryNoRecheck+=Number(!selected.effects.some(e=>e.source==="recheck"));
    }
    if(beatsBoth(demo)&&!demo.tickets.some(t=>t.lines.some(l=>l.symbol==="cherry"||l.symbol==="lemon"))&&
       (core!=="repair"||selected.effects.some(e=>e.source==="recheck")))
      g.firstExample??=example(s,demo);
  }
  assert.equal(!!demo,options>0);
  out.availableCounts[options]!++;
  out.unshownGuests+=Math.max(0,options-1);
  if(demo&&!beatsBoth(demo)&&better){
    out.betterPairHidden++;
    out.hiddenExample??=example(s,better);
  }
}

for (const policy of policies) {
  const details=challenges();
  const all = stats();
  const cores = { kitchen: stats(), security: stats(), repair: stats(), chapel: stats() };
  let firstAbsent: number | null = null;
  for (let i = 0; i < samples; i++) {
    const session = firstRest(firstSeed + i, policy), s=session.stay;
    const before = structuredClone(s);
    const demo = recommend(s);
    if(focus)controls(session,demo,details);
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
  console.log(JSON.stringify({ policy, firstSeed, samples, absent: samples - all.shown, firstAbsent, all, cores,
    ...(focus?{details}:{}) }));
}
