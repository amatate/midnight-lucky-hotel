/**
 * node scripts/chime-handoff-audit.ts [seedsPerCore=2000] [firstSeed=1]
 * c10 Standard: hold 3, install the first offer (default menu), hold 3,
 * print ticket #1 if cleared. Trial and live hits count that part's own
 * ledger event, even at zero, not a practice sample or a payout estimate.
 * Garden: same entry per strategy, fixed ↗, same task specialist picks at
 * both breaks. No retries, tuning, switching, exchange or stock manipulation.
 * Counts are stays. Primary rates condition on reaching Garden in this core;
 * common counts condition on reaching it with every core on the same seed.
 */
import assert from "node:assert/strict";
import { installation } from "./chime-audit.ts";
import { nextInt } from "../src/core/random.ts";
import type { Stay, Ticket } from "../src/chime/campaign.ts";
import type { Core, Part, Action } from "../src/chime/types.ts";

const { begin, offers, step, met, pair, total, deficit, allowance, cleared, canRing, CORES, ROOMS } =
  await import("../src/chime/campaign.ts");
const { comparison } = await import("../src/chime/feedback/ledger.ts");
const n=Number(process.argv[2]??2000), first=Number(process.argv[3]??1);
if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(first)||first<1||first+n>2**32||process.argv.length>4)
  throw Error("Expected positive samples per core and first seed, last seed <= 4294967295");
const policies=["hold","random","cash","lights"] as const;
type Policy=typeof policies[number];
const pct=(x:number,d:number)=>d?Math.round(1000*x/d)/10:null;
const event=(ticket:Ticket,part:Part)=>ticket.effects.find(e=>e.source===part);
const payouts=(s:Stay)=>s.spins.map(t=>t.payout);

function collect(s:Stay,policy:Policy) {
  const draw=step(s,{type:"pull"});
  assert(draw.phase==="choose"&&draw.pending);
  const take=(action:Action)=>step(draw,{type:"collect",action,again:false});
  const hold=take("keep");
  if(!draw.gear||policy==="hold")return hold;
  const moves:Action[]=[0,1,2];
  if(canRing(draw))moves.push("chime");
  if(policy==="random"){
    // Independent policy stream: one random ticket per round, then a
    // uniform legal spend on that ticket. Never advance the game's RNG.
    const key=(s.seed^0x5ae6713b^Math.imul(0x13a5ba1d,Math.floor(s.spins.length/3)))>>>0;
    const when=nextInt({value:key},3);
    return when.value===s.spins.length%3?take(moves[nextInt(when.rng,moves.length).value]!):hold;
  }
  // Until the first double light, rank a pair ahead of any non-pair.
  // Otherwise take the highest immediate payout. Ties: keep, left, mid, right, ring.
  const prioritize=policy==="lights"&&!met(s);
  return moves.map(take).reduce((best,next)=>{
    const a=best.spins.at(-1)!, b=next.spins.at(-1)!;
    if(prioritize&&pair(a)!==pair(b))return pair(b)?next:best;
    return b.payout>a.payout?next:best;
  },hold);
}
const holdThree=(s:Stay)=>collect(collect(collect(s,"hold"),"hold"),"hold");
function standard(seed:number,core:Core){
  const rest=holdThree(begin(seed,core,0,10));
  const part=offers(rest)[0]!;
  const fitted=step(rest,{type:"install",part});
  const trial=comparison(rest,fitted.machine,part);
  assert(trial&&trial.fromTotal===total(rest));
  const end=holdThree(fitted);
  assert(end.phase==="bill"&&end.spins.length===6);
  const live=end.spins.slice(3).some(t=>event(t,part));
  const entry=cleared(end)?step(step(end,{type:"pay",index:0}),{type:"next"}):undefined;
  if(entry)assert(entry.room===1&&entry.machine.core===core&&entry.machine.parts[0]===part);
  return {part,trial:!!trial.fired,live,entry,standard:payouts(end),trialDelta:trial.toTotal-trial.fromTotal};
}
function garden(entry:Stay,policy:Policy){
  let s=entry;
  const picks=[];
  for(let i=0;i<9;i++){
    if(s.phase==="rest"){
      const cmd=installation(s,"task");
      assert(cmd.type==="install"&&cmd.part!==null&&cmd.slot===undefined);
      picks.push([offers(s).indexOf(cmd.part)+1,cmd.part]);
      s=step(s,cmd);
    }
    s=collect(s,policy);
  }
  assert(s.phase==="bill"&&s.spins.length===9&&s.lamp==="diagonal-up"&&picks.length===2);
  if(policy==="random")assert.equal(s.spins.filter(t=>t.action!=="keep").length,3);
  return {s,picks,summary:{hit:met(s),funded:deficit(s)<=allowance(s),clear:cleared(s),topUp:cleared(s)&&deficit(s)>0}};
}
type Summary=ReturnType<typeof garden>["summary"];
type Row={seed:number;trial:boolean;live:boolean;garden?:Record<Policy,Summary>;firstRoundHit?:boolean};
const rows=new Map<Core,Row[]>();
const common=new Set(Array.from({length:n},(_,i)=>first+i));
const examples:Partial<Record<Core,{rank:number;data:object}>>={};
console.log(JSON.stringify({rules:10,first,seedsPerCore:n,rooms:ROOMS.slice(0,2),policies}));
for(const core of CORES){
  const track:Row[]=[];
  for(let seed=first;seed<first+n;seed++){
    const {trial,live,part,entry,standard:paid,trialDelta}=standard(seed,core);
    const row:Row={seed,trial,live};
    track.push(row);
    if(!entry){common.delete(seed);continue;}
    const held=garden(entry,"hold");
    const summaries={} as Record<Policy,Summary>;
    for(const policy of policies){
      const run:ReturnType<typeof garden>=policy==="hold"?held:garden(entry,policy);
      assert.deepEqual(run.picks,held.picks);
      assert.deepEqual(run.s.spins.map(t=>t.stops),held.s.spins.map(t=>t.stops));
      summaries[policy]=run.summary;
    }
    row.garden=summaries;
    const s=held.s, ticket=s.spins.slice(0,3).find(t=>event(t,part));
    row.firstRoundHit=!!ticket;
    if(core==="kitchen"||live||!held.summary.clear||!ticket)continue;
    // Search finished stays only; these hand-picked examples aren't extra samples.
    const award=event(ticket,part)!.amount;
    const rank=8*Number(trial)+4*Number(award>0)+2*Number(pair(ticket))+Number(ticket.ordinal===1);
    if(rank>(examples[core]?.rank??-1))examples[core]={rank,data:{seed,core,part,trial,trialDelta,standard:paid,
      bag:entry.bag,garden:payouts(s),firstHit:ticket.ordinal,effects:ticket.effects.map(e=>[e.source,e.amount]),
      picks:held.picks,firstPair:s.spins.find(pair)!.ordinal,total:total(s),topUp:deficit(s)}};
  }
  rows.set(core,track);
}

function report(core:Core,track:Row[]){
  const count=(test:(x:Row)=>boolean)=>track.filter(test).length;
  const trial=count(r=>r.trial), silent=count(r=>r.trial&&!r.live), reached=count(r=>!!r.garden);
  const trialOnlyReached=count(r=>r.trial&&!r.live&&!!r.garden);
  const reappearsByThirdHold=count(r=>r.trial&&!r.live&&!!r.firstRoundHit);
  const garden=policies.map(policy=>{
    const get=(r:Row)=>r.garden?.[policy];
    const clear=count(r=>!!get(r)?.clear);
    return {policy,met:count(r=>!!get(r)?.hit),funded:count(r=>!!get(r)?.funded),clear,clearPct:pct(clear,reached),
      topUp:count(r=>!!get(r)?.topUp),commonClear:count(r=>common.has(r.seed)&&!!get(r)?.clear),
      gainedVsCash:count(r=>!!get(r)?.clear&&!r.garden?.cash.clear),
      lostVsCash:count(r=>!!r.garden?.cash.clear&&!get(r)?.clear)};
  });
  console.log(JSON.stringify({core,starts:n,trial,actual:count(r=>r.live),trialOnly:silent,
    silentPctOfTrial:pct(silent,trial),silentPctOfStarts:pct(silent,n),reached,reachedPct:pct(reached,n),
    trialOnlyReached,reappearsByThirdHold,common:common.size,garden,example:examples[core]?.data}));
}
for(const [core,track] of rows)report(core,track);
