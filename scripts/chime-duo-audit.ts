/**
 * node scripts/chime-duo-audit.ts [seedsPerCore=256] [firstSeed=1]
 * Deterministic paired policy audit, not a player completion estimate.
 *
 * Full stay baseline: chime-audit/task fixed-core play. Then Standard + Garden:
 * fixed: same task policy. rotate: change to the next unsigned core at a
 * break/entrance once signed, cycling in CORES order, same play otherwise.
 * eager: rotate + take the best signature whenever possible. mission: as
 * eager, but preserve a current clear and double light. guarded: as mission,
 * also preserving immediate points relative to the task policy.
 * No hidden tickets evaluated. In all arms: free refit, fixed ↗, one retry
 * per stay, all 6/9 tickets. Rebooking restores entry and loses local stamps.
 * Each comparison pairs by seed AND starting core (begin(seed,core), not a
 * later switch at the portrait rail). Loadouts follow real offers.
 * Counts per policy are stays, not tickets. "initial" excludes successful
 * retries in that room. "paid" includes successful retries. Quartet at end
 * can include a final failed bill; paidWithQuartet requires both keys.
 */
import assert from "node:assert/strict";
import { installation, run, statistics } from "./chime-audit.ts";
import type { Stay, Command } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";

const { begin, step, cleared, met, canRing, CORES, roomAt, total } =
  await import("../src/chime/campaign.ts");
const { qualifies, duoState } = await import("../src/chime/duo/duo.ts");
const { openStay } = await import("../src/chime/journal.ts");
const { partWarning } = await import("../src/chime/copy.ts");
const size=Number(process.argv[2]??256), first=Number(process.argv[3]??1);
if (!Number.isSafeInteger(size)||size<1||!Number.isSafeInteger(first)||first<0||
    first+size>2**32||process.argv.length>4) throw Error("Expected positive seedsPerCore and first uint32 seed");

const policies=["fixed","rotate","eager","mission","guarded"] as const;
type Policy=typeof policies[number];
type Log = { seed:number; core:Core; room:number; retry:boolean; spin:number;
  kept:number; before:number; best:Action; bestPay:number; sign:Action; signPay:number;
  loseClear:boolean; losePair:boolean; actions:Command[] };

function turn(s:Stay,stamps:Set<Core>,policy:Policy) {
  assert(s.phase==="choose" && s.pending);
  const actions:Action[]=["keep"];
  if (s.gear) actions.push(0,1,2);
  if (canRing(s)) actions.push("chime");
  const options=actions.map(action=>{
    // Evaluate only what the player can preview on the current glass.
    const after=step(s,{type:"collect",action,again:false});
    const t=after.spins.at(-1)!;
    assert(!after.pending && t.action===action);
    const bonus=action==="keep" && after.spins.length%3 ? 0.8 : 0;
    const pair=s.room===1 && met(after);
    const clear=after.phase==="bill" && cleared(after);
    const score=t.payout/roomAt(s).bet + bonus + (pair?3:0) + (clear?500:0);
    return {action,score,payout:t.payout,clear,pair,sign:!stamps.has(t.before.core)&&qualifies(t)};
  });
  type Option=typeof options[number];
  const better=(a:Option,b:Option)=>b.score>a.score?b:a;
  const best=options.reduce(better);
  const signers=options.filter(a=>a.sign);
  const sign=signers.length?signers.reduce(better):undefined;
  const loseClear=!!sign && !sign.clear && best.clear;
  const losePair=!!sign && !sign.pair && best.pair;
  const protect=!loseClear && !losePair;
  const active=policy==="eager"||protect&&(policy==="mission"||policy==="guarded"&&sign&&sign.payout>=best.payout);
  const choice=active&&sign?sign:best;
  return {choice,best,sign,kept:options[0]!.payout,loseClear,losePair};
}

function visit(seed:number,core:Core,policy:Policy,examples:Map<string,Log>) {
  let s=begin(seed,core);
  let stamps=new Set<Core>(), settled=new Set<Core>();
  let switches=0, idled=0, traded=0, erased=0;
  let hadTrade=false, missedClear=false, missedPair=false, quartetSeen=false;
  const initial=[false,false], paid=[false,false];
  const actions:Command[]=[];
  function send(c:Command) {
    const after=step(s,c);
    assert(after!==s && actions.length<100);
    actions.push(c);s=after;
  }
  while (true) {
    if (policy!=="fixed" && (s.phase==="rest" || s.phase==="ready"&&!s.spins.length)
       && stamps.has(s.machine.core)&&stamps.size<4) {
      const index=CORES.indexOf(s.machine.core);
      const next=CORES.slice(index+1).concat(CORES.slice(0,index)).find(id=>!stamps.has(id))!;
      const prior=s.machine;
      send({type:"core",core:next});
      switches++;
      if (prior.parts.some(p=>!partWarning(prior,p,zh=>zh)&&partWarning(s.machine,p,zh=>zh)))idled++;
    }
    if (s.phase==="rest")send(installation(s,"task"));
    assert(s.phase==="ready");
    send({type:"pull"});
    const {choice,best,sign,kept,loseClear,losePair}=turn(s,stamps,policy);
    if (choice!==best && sign) {
      traded++;
      if (sign.payout<best.payout) hadTrade=true;
      if (loseClear) missedClear=true;
      if (losePair) missedPair=true;
      const key=loseClear?"clear":losePair?"pair":sign.payout<best.payout?"points":"priority";
      if (!examples.has(key))examples.set(key,{seed,core,room:s.room,retry:s.room===s.retry,
        spin:s.spins.length+1,kept,before:total(s),best:best.action,bestPay:best.payout,
        sign:sign.action,signPay:sign.payout,loseClear,losePair,actions:[...actions]});
    }
    send({type:"collect",action:choice.action});
    const slip=s.spins.at(-1)!;
    if (qualifies(slip))stamps.add(slip.before.core);
    if (stamps.size===4)quartetSeen=true;
    if (s.spins.length<roomAt(s).tickets)continue;
    if (cleared(s)) {
      initial[s.room]=s.retry!==s.room;
      paid[s.room]=true;
      send({type:"pay",index:0});
      settled=new Set(stamps);
      if (s.room===1)break;
      send({type:"next"});
    } else if (s.retry===null) {
      erased=stamps.size-settled.size;
      stamps=new Set(settled);
      send({type:"retry"});
    } else break;
  }
  // The same signatures must survive command replay in the actual playbill.
  const book={...openStay(seed,core).book,commands:actions};
  assert.deepEqual(Object.keys(duoState({book,stay:s}).stamps),[...stamps]);
  return {initial,paid,retry:s.retry,switches,idled,traded,erased,hadTrade,missedClear,missedPair,quartetSeen,
    quartetAtEnd:stamps.size===4,signed:stamps.size};
}

type Result=ReturnType<typeof visit>;
console.log(JSON.stringify({size,first,cores:CORES,policies}));
for(const core of CORES) {
  const stats=statistics(), examples=new Map<string,Log>();
  const results=new Map<Policy,Result[]>();
  for(const policy of policies)results.set(policy,[]);
  for(let seed=first;seed<first+size;seed++) {
    const baseline=run(seed,core,"task",0,stats);
    for(const p of policies){
      const result=visit(seed,core,p,examples);
      if(p==="fixed") {
        assert.equal(result.paid[1],baseline.cards.length>=2);
        assert.equal(result.paid[0],baseline.cards.length>=1);
      }
      results.get(p)!.push(result);
    }
  }
  console.log(JSON.stringify({core,fixedTask:stats.map(({entered,first,paid,retry,short,missed,both})=>
    ({entered,first,paid,retry,short,missed,both}))}));
  for(const policy of policies) {
    const track=results.get(policy)!;
    const fixed=results.get("fixed")!, rotate=results.get("rotate")!;
    const count=(test:(v:Result,i:number)=>unknown)=>track.filter(test).length;
    const rooms=[0,1].map(room=>({
      initial:count(r=>r.initial[room]),paid:count(r=>r.paid[room]),retry:count(r=>r.retry===room),
      saved:count(r=>r.retry===room&&r.paid[room]),
      lostVsFixed:count((r,i)=>!r.paid[room]&&fixed[i]!.paid[room]),
      gainedVsFixed:count((r,i)=>r.paid[room]&&!fixed[i]!.paid[room]),
      lostVsRotate:count((r,i)=>!r.paid[room]&&rotate[i]!.paid[room]),
      gainedVsRotate:count((r,i)=>r.paid[room]&&!rotate[i]!.paid[room])
    }));
    console.log(JSON.stringify({core,policy,rooms,switched:count(r=>r.switches),idled:count(r=>r.idled),
      pursued:count(r=>r.traded),gaveUpPoints:count(r=>r.hadTrade),
      lostPair:count(r=>r.missedPair),lostClear:count(r=>r.missedClear),
      lostPairOrClear:count(r=>r.missedPair||r.missedClear),
      lostStampOnRetry:count(r=>r.erased),quartetSeen:count(r=>r.quartetSeen),
      quartetAtEnd:count(r=>r.quartetAtEnd),paidWithQuartet:count(r=>r.paid[1]&&r.quartetAtEnd),
      signatures:[0,1,2,3,4].map(n=>count(r=>r.signed===n))}));
  }
  console.log(JSON.stringify({core,examples:Object.fromEntries(examples)}));
}
