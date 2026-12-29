/**
 * node scripts/chime-request-audit.ts [count=512] [firstSeed=1] [wantedPart]
 * Standard only. Same immediate-gain policy as chime-tempo-audit. No retry
 * or equipment on the measured six spins. The fitting check is a separate
 * branch at the break: both trays use the same fixed preference ranking.
 * Request decisions may read the offered notes only, never the next stops.
 */
import assert from "node:assert/strict";
import { specialist, universal } from "./chime-audit.ts";
import type { RequestNote, Stay } from "../src/chime/campaign.ts";
import type { Action, Core, Part } from "../src/chime/types.ts";

const { begin, canRing, CORES, matchedRequest, offers, preview, requestOptions, ROOMS, step, total } =
  await import("../src/chime/campaign.ts");
const { PARTS }=await import("../src/chime/types.ts");
const count=Number(process.argv[2]??512), firstSeed=Number(process.argv[3]??1);
const wanted=process.argv[4] as Part|undefined;
if(process.argv.length>5 || !Number.isSafeInteger(count) || count<1 || count>512 ||
   !Number.isSafeInteger(firstSeed) || firstSeed<1 || firstSeed+count>2**32 ||
   (wanted!==undefined && !PARTS.includes(wanted)))
  throw Error("Expected count (1..512), firstSeed (>=1), last seed <= 4294967295, optional part ID");

type Policy="none"|"first"|"favorite"|"target";
const targets:Record<Core,Part>={kitchen:"twins",security:"rivet",repair:"echo",chapel:"warmth"};
const pct=(n:number,d:number)=>d ? Math.round(1000*n/d)/10 : null;

function choose(notes:readonly RequestNote[],policy:Policy,order:readonly Part[],target:Part){
  if(policy==="none")return;
  if(policy==="first")return notes[0];
  if(policy==="target")return notes.find(n=>n.part===target);
  for(const part of order){
    const note=notes.find(n=>n.part===part);
    if(note)return note;
  }
}

// Only the drawn, currently visible ticket is previewed. Ties favor keeping
// the notch, then left, middle, right, ring. Commit through the real step.
function bank(s:Stay){
  let action:Action="keep";
  if(s.gear){
    let best=preview(s,"keep").payout;
    const moves:Action[]=[0,1,2];
    if(canRing(s))moves.push("chime");
    for(const move of moves){
      const value=preview(s,move).payout;
      if(value>best){ best=value; action=move; }
    }
  }
  return step(s,{type:"collect",action});
}

function play(seed:number,core:Core,policy:Policy,order:readonly Part[],target:Part){
  let s=begin(seed,core);
  const turns=[];
  for(let i=0;i<3;i++){
    const notes=requestOptions(s);
    const choice=choose(notes,policy,order,target);
    if(notes.length){
      assert(!s.gear && s.phase==="ready");
      const previous=s.spins.at(-1)!;
      for(const n of notes)assert.equal(n.symbol,previous.grid[n.reel][1]);
    }
    const draw=step(s,choice ? {type:"pull",request:choice.reel} : {type:"pull"});
    assert(draw.pending);
    s=bank(draw);
    const ticket=s.spins.at(-1)!;
    assert.deepEqual(ticket.request,choice);
    const hit=!!matchedRequest(ticket);
    assert.equal(hit,!!choice && ticket.grid[choice.reel].includes(choice.symbol));
    turns.push({ticket:i+1,notes,choice,hit});
  }
  assert.equal(s.phase,"rest");
  const shop=s, tray=offers(s);
  s=step(shop,{type:"install",part:null});
  for(let i=3;i<ROOMS[0].tickets;i++){
    assert.equal(requestOptions(s).length,0);
    s=bank(step(s,{type:"pull"}));
  }
  assert(s.phase==="bill" && !s.machine.parts.length);
  return {s,shop,tray,turns};
}

type Run=ReturnType<typeof play>;
function fitted({shop,tray}:Run,order:readonly Part[]){
  const part=order.find(id=>tray.includes(id))!;
  const fit=step(shop,{type:"install",part});
  assert.equal(fit.phase,"ready");
  assert.deepEqual(fit.machine.parts,[part]);
  return part;
}

function audit(core:Core,policy:Exclude<Policy,"none">) {
  const target=wanted??targets[core];
  const order=[...new Set([...specialist[core],...universal,...PARTS])];
  const fitOrder=policy==="target"?[target,...order]:order;
  const tally={roomsOffered:0,ticketsOffered:0,roomsSent:0,sent:0,hits:0,retryOffered:0,
    retrySent:0,retryHit:0,extraParts:0,changedFit:0,targetBefore:0,targetAfter:0};
  const examples:Record<string,unknown>={};
  for(let seed=firstSeed;seed<firstSeed+count;seed++){
    const control=play(seed,core,"none",order,target);
    const test=play(seed,core,policy,order,target);
    const {s,tray,turns}=test;
    const available=turns.filter(t=>t.notes.length);
    const sent=turns.filter(t=>t.choice);
    const hits=sent.filter(t=>t.hit);
    // Compare every stop, visible symbol, action and settlement. The note
    // itself is the only ticket metadata allowed to differ.
    assert.equal(total(s),total(control.s));
    assert.deepEqual(s.machine,control.s.machine);
    assert.equal(s.gear,control.s.gear);
    assert.equal(s.spins.length,ROOMS[0].tickets);
    for(const [i,t] of s.spins.entries()){
      const {request:_,...actual}=t;
      const {request:__,...expected}=control.s.spins[i]!;
      assert.deepEqual(actual,expected);
    }
    assert.equal(control.tray.length,3);
    assert(hits.length<=1);
    assert.deepEqual(tray,[...control.tray,...hits.map(t=>t.choice!.part)]);
    assert.equal(new Set(tray).size,tray.length);
    const before=fitted(control,fitOrder),after=fitted(test,fitOrder);
    const retry=!!turns[1]!.choice && !turns[1]!.hit && !!turns[2]!.notes.length;
    tally.roomsOffered+=Number(available.length>0);
    tally.ticketsOffered+=available.length;
    tally.roomsSent+=Number(sent.length>0);
    tally.sent+=sent.length;
    tally.hits+=hits.length;
    tally.retryOffered+=Number(retry);
    tally.retrySent+=Number(retry && !!turns[2]!.choice);
    tally.retryHit+=Number(retry && turns[2]!.hit);
    tally.extraParts+=tray.length-control.tray.length;
    tally.targetBefore+=Number(control.tray.includes(target));
    tally.targetAfter+=Number(tray.includes(target));
    const trace=()=>({seed,actions:s.spins.slice(0,3).map(t=>t.action),
      requests:sent.map(t=>({ticket:t.ticket,...t.choice,hit:t.hit})),tray,before,after});
    if(before!==after){
      assert.equal(after,tray[3]);
      tally.changedFit++;
      examples.changedFit??=trace();
    }
    if(retry && turns[2]!.hit)examples.retryHit??=trace();
  }
  return {core,policy,target,firstSeed,count,...tally,
    offeredPct:pct(tally.roomsOffered,count),hitPctOfSent:pct(tally.hits,tally.sent),
    fourthOptionPct:pct(tally.extraParts,count),changedFitPct:pct(tally.changedFit,count),
    identicalTickets:count*ROOMS[0].tickets,identicalOriginalTrays:count,examples};
}

for(const core of CORES)for(const policy of ["first","favorite","target"] as const)
  console.log(JSON.stringify(audit(core,policy)));
