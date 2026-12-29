/**
 * node scripts/chime-fitting-audit.ts [samplesPerCore=256] [firstSeed=1]
 * Standard first workshop, no rebooking. Fixed starts; no future information
 * in action or equipment choices. All fits, including pass, share ticket stops.
 * "held" keeps all. "task" follows chime-audit/task's Standard scoring.
 * "old" uses the exact three moves. "practice" uses separate stock examples.
 * "actual" replays the actual last three moves without the part (receipt).
 * "vsPass" compares policy outcomes: the same player may *change* a move.
 * Every label counts stays (or offers where explicitly broken down by part).
 * Garden follow-through: paired Standard clears only; carry the chosen part
 * versus pass, no additional upgrades or changes on either path. Includes
 * carry effects on strips, charges and bag. Policy may react to every board.
 */
import assert from "node:assert/strict";
import { installation } from "./chime-audit.ts";
import type { Stay } from "../src/chime/campaign.ts";
import type { Action, Core, Part } from "../src/chime/types.ts";

const {begin, canRing, cleared, CORES, met, offers, roomAt, step, total} = await import("../src/chime/campaign.ts");
const {comparison, practice} = await import("../src/chime/feedback/ledger.ts");
const {firstFit} = await import("../src/chime/feedback/first-fit.ts");
const {variations} = await import("../src/chime/lesson/encore.ts");
const n=Number(process.argv[2]??256), first=Number(process.argv[3]??1);
if (!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(first)||first<0||
    first+n>2**32||process.argv.length>4) throw Error("Expected positive samples and first uint32 seed");

type Policy = "held"|"task";
function three(s:Stay, policy:Policy) {
  for(let i=0;i<3;i++) {
    assert(s.phase==="ready");
    s=step(s,{type:"pull"});
    const options:Action[]=["keep"];
    if(policy==="task" && s.gear) {
      options.push(0,1,2);
      if(canRing(s))options.push("chime");
    }
    s=options.map(action=>{
      const next=step(s,{type:"collect",action,again:false});
      const value=next.spins.at(-1)!.payout/roomAt(s).bet +
        (next.room===1&&met(next)?3:0) +
        (action==="keep"&&i<2?0.8:0) + (next.phase==="bill"&&cleared(next)?500:0);
      return {next,value};
    }).reduce((a,b)=>a.value>=b.value?a:b).next;
  }
  return s;
}

function garden(due:Stay,policy:Policy) {
  assert(cleared(due));
  let s=step(step(due,{type:"pay",index:0}),{type:"next"});
  while(s.phase!=="bill"){
    if(s.phase==="rest")s=step(s,{type:"install",part:null});
    s=three(s,policy);
  }
  assert(s.room===1&&s.spins.length===9);
  return s;
}

type Stats = Record<string,number>;
function add(stats:Stats,key:string,by:number|boolean=1){
  stats[key]=(stats[key]??0)+Number(by);
}
function entry(map:Record<string,Stats>,key:string) {
  return map[key]??={};
}

function probe(open:Stay, policy:Policy, nextCore:Core) {
  const same=open.machine.core===nextCore;
  const s=same?open:step(open,{type:"core",core:nextCore});
  const pass=three(step(s,{type:"install",part:null}),policy);
  const list=offers(s);
  assert(list.length===3);
  const rank=installation(s,"task");
  assert(rank.type==="install");
  const options=list.map(part=>{
    const start=step(s,{type:"install",part});
    const fit=comparison(s,start.machine,part);
    if (same && fit)assert.equal(fit.fromTotal,total(s));
    const end=three(start,policy);
    assert(end.phase==="bill");
    for(let i=3;i<6;i++)assert.deepEqual(pass.spins[i]!.stops,end.spins[i]!.stops);
    const actual=firstFit(end);
    const old=fit?fit.toTotal-fit.fromTotal:undefined;
    const live=actual?actual.actual-actual.without:undefined;
    const fired=end.spins.slice(3).some(t=>t.effects.some(e=>e.source===part));
    const vsPass=total(end)-total(pass);
    return {part,start,fit,old,live,fired,vsPass,end};
  });
  const ranked=options.find(o=>o.part===rank.part);
  const oldBest=options.reduce((a,b)=>(a.old??0)>=(b.old??0)?a:b);
  const passOK=cleared(pass);
  // Tie break for oldBest is the first visible option, even if all show zero.
  return {options,ranked,oldBest,pass,passOK,s,same};
}

function inspect(open:Stay,policy:Policy,parts:Record<string,Stats>,seats:Record<string,Stats>,summary:Stats) {
  const core=open.machine.core;
  const base=probe(open,policy,core);
  const {options,passOK,s}=base;
  const raised=options.some(o=>(o.old??0)>0);
  const useful=options.some(o=>o.fit?.useful);
  const actualGain=options.some(o=>(o.live??0)>0);
  const diff=options.some(o=>o.vsPass!==0);
  const noHit=options.every(o=>!o.fit?.fired);
  add(summary,"workshops");
  add(summary,"feeAlreadyMet",total(s)>=roomAt(s).fee);
  add(summary,"noVisibleGain",!raised);
  add(summary,"noHit",noHit);
  add(summary,"noEvidence",!useful);
  add(summary,"noGainButLaterGain",!raised&&actualGain);
  add(summary,"noLiveGain",!actualGain);
  add(summary,"allMissLater",options.every(o=>!o.fired));
  add(summary,"differsFromPass",diff);
  add(summary,"differentOfferTotals",new Set(options.map(o=>o.vsPass)).size>1);
  add(summary,"differentOfferClears",new Set(options.map(o=>cleared(o.end))).size>1);
  add(summary,"anyOfferRescues",!passOK&&options.some(o=>cleared(o.end)));
  add(summary,"rescueNoVisibleGain",!passOK&&!raised&&options.some(o=>cleared(o.end)));
  if (!raised) {
    // Answer a retrospective question on three *old* stops, never play this way live.
    const alternatives=variations(s,core);
    let gain=false;
    for(const {tickets} of alternatives) {
      gain=options.some(o=>{
        const v=comparison({...s,spins:tickets},o.start.machine,o.part);
        return v && v.toTotal>v.fromTotal;
      });
      if(gain)break;
    }
    add(summary,"oldMoveCanRevealGain",gain);
  }
  const controlGarden=passOK?garden(base.pass,policy):null;
  for(const o of options) {
    const {part,fit,old,live,fired,vsPass,end}=o;
    const rec=entry(parts,part);
    add(rec,"offers"); add(rec,"noFairReplay",!fit);
    add(rec,"oldHit",!!fit?.fired); add(rec,"oldGain",(old??0)>0); add(rec,"oldLoss",(old??0)<0);
    add(rec,"actualHit",fired); add(rec,"actualGain",(live??0)>0); add(rec,"actualLoss",(live??0)<0);
    add(rec,"noFairReceipt",live===undefined);
    add(rec,"vsPassGain",vsPass>0); add(rec,"vsPassLoss",vsPass<0); add(rec,"vsPassDelta",vsPass);
    add(rec,"rescues",!passOK&&cleared(end)); add(rec,"spoils",passOK&&!cleared(end));
    if(controlGarden&&cleared(end)){
      const next=garden(end,policy);
      const hit=next.spins.some(t=>t.effects.some(e=>e.source===part));
      add(rec,"gardenPaired");
      add(rec,"gardenHit",hit);
      add(rec,"silentUntilGarden",hit&&!fired);
      add(rec,"gardenDelta",total(next)-total(controlGarden));
      add(rec,"gardenGainedPair",met(next)&&!met(controlGarden));
      add(rec,"gardenLostPair",!met(next)&&met(controlGarden));
      add(rec,"gardenGainedClear",cleared(next)&&!cleared(controlGarden));
      add(rec,"gardenLostClear",!cleared(next)&&cleared(controlGarden));
    }
    if (!fit?.useful) {
      const example=practice(zh=>zh,s,part);
      add(rec,"sampleShown",!!example);
      add(rec,"sampleRequiresExtraPart",!!example?.from.machine.parts.length);
      add(rec,"sampleButNoLiveGain",!!example && live!==undefined && live<=0);
    }
  }
  for (const next of CORES) {
    const variant=core===next?base:probe(open,policy,next);
    const rec=entry(seats,next);
    add(rec,"workshops");
    const fit=variant.options[0]!.fit;
    add(rec,"noFairBaseline",!fit);
    add(rec,"differentBaseline",!!fit && fit.fromTotal!==total(open));
    add(rec,"noVisibleGain",!variant.options.some(o=>(o.old??0)>0));
    add(rec,"passPaid",variant.passOK);
    add(rec,"firstPaid",cleared(variant.options[0]!.end));
    const current=variant.ranked?.end??variant.pass;
    const control=base.ranked?.end??base.pass;
    add(rec,"rankedPaid",cleared(current));
    add(rec,"oldBestPaid",cleared(variant.oldBest.end));
    add(rec,"rankedGainVsSame",!cleared(control)&&cleared(current));
    add(rec,"rankedLossVsSame",cleared(control)&&!cleared(current));
    add(rec,"rankedDeltaVsSame",total(current)-total(control));
    add(rec,"rankedDeltaVsPass",total(current)-total(variant.pass));
    add(rec,"firstDeltaVsPass",variant.options[0]!.vsPass);
    add(rec,"oldBestDeltaVsPass",variant.oldBest.vsPass);
  }
}

console.log(JSON.stringify({n,first,version:begin(first).rules}));
for (const policy of ["held","task"] as const) {
  const parts:Record<string,Stats>={};
  for(const core of CORES) {
    const seats:Record<string,Stats>={}, summary:Stats={};
    for(let seed=first;seed<first+n;seed++)inspect(three(begin(seed,core),policy),policy,parts,seats,summary);
    console.log(JSON.stringify({policy,core,summary,seats}));
  }
  console.log(JSON.stringify({policy,parts}));
}
