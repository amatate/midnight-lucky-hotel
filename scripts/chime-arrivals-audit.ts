/**
 * node scripts/chime-arrivals-audit.ts [perBatch=256] [first=1] [second=123457]
 * node scripts/chime-arrivals-audit.ts lesson
 *
 * Direct starts 0/2/4, no previous cards, starting core fixed. No future
 * stops: compare legal gestures on this open slip only. Task reproduces
 * chime-audit/task, including parts and lowering the gramophone target.
 * Partner may prefer a visible ♪ for at most one face value, preserving
 * task progress and a current clear. Chapel-only reserve additionally
 * holds a notch for ringing or to finish charging, for at most 1.5 faces.
 * Signed is first attempt (even unpaid);
 * paidSigned requires a key and a stamp on the same attempt. Counts are
 * per policy and seed, not forecasts of player behavior.
 */
import assert from "node:assert/strict";
import { installation } from "./chime-audit.ts";
import type { Command, Entry, Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";
import type { Session } from "../src/chime/journal.ts";

const { step, CORES, met, lineCount, total, canRing, cleared, roomAt }=await import("../src/chime/campaign.ts");
const { duoState, qualifies }=await import("../src/chime/duo/duo.ts");
const { signatureOptions }=await import("../src/chime/duo/opportunity.ts");
const { dispatch, openStay, restore }=await import("../src/chime/journal.ts");
const policies=["task","partner"] as const;
type Policy=typeof policies[number]|"reserve";
const last=(s:Stay)=>s.spins.at(-1)!;

function progress(s:Stay){
  if(s.room===2)return Math.min(2,lineCount(s));
  if(s.room===4)return met(s)?2:Number(s.recording!==null||last(s).payout>=roomAt(s).bet);
  return 0;
}
function pick(session:Session,policy:Policy){
  const s=session.stay, {bet}=roomAt(s);
  const actions:Action[]=["keep"];
  if(s.gear)actions.push(0,1,2);
  if(canRing(s))actions.push("chime");
  const duo=duoState(session);
  const {notes,risks}=signatureOptions(s,duo);
  const options=actions.map(action=>{
    const next=step(s,{type:"collect",action,again:false});
    const t=last(next);
    assert(next!==s&&next.pending===null);
    const canSign=duo.count===0&&qualifies(t);
    assert.equal(notes.includes(action)||risks.has(action),canSign);
    const score=t.payout/bet+(action==="keep"&&t.ordinal%3?0.8:0)+
      progress(next)*3+(next.phase==="bill"&&cleared(next)?500:0);
    return {action,score,payout:t.payout,next,canSign};
  });
  type Choice=typeof options[number];
  const higher=(a:Choice,b:Choice)=>a.score>=b.score?a:b;
  const best=options.reduce(higher);
  const offers=options.filter(x=>notes.includes(x.action)&&x.payout>=best.payout-bet&&
    progress(x.next)>=progress(best.next)&&(!cleared(best.next)||cleared(x.next)));
  let choice=policy!=="task"&&offers.length?offers.reduce(higher):best;
  const held=options[0]!;
  if(policy==="reserve"&&!duo.count&&!offers.length&&s.gear&&
      (last(held.next).ordinal%3||held.next.machine.omen>s.machine.omen)&&
      held.payout>=best.payout-1.5*bet&&progress(held.next)>=progress(best.next)&&
      (!cleared(best.next)||cleared(held.next)))choice=held;
  return {action:choice.action,available:options.some(x=>x.canSign),note:notes.length>0,
    traded:choice.payout<best.payout,shifted:choice.action!==best.action};
}
function send(session:Session,c:Command){
  const next=dispatch(session,c);
  assert.notEqual(next,session);
  return next;
}

function visit(session:Session,policy:Policy){
  let available=false,note=false,traded=false,shifted=false;
  while(session.stay.phase!=="bill"){
    if(session.stay.phase==="rest")session=send(session,installation(session.stay,"task"));
    session=send(session,{type:"pull"});
    const choice=pick(session,policy);
    available ||= choice.available;
    note ||= choice.note;
    traded ||= choice.traded;
    shifted ||= choice.shifted;
    session=send(session,{type:"collect",action:choice.action});
    const s=session.stay;
    if(s.room===4&&s.phase!=="bill"&&!met(s)&&last(s).payout>=roomAt(s).bet&&
       (s.recording===null||last(s).payout<s.spins[s.recording]!.payout)){
      session=send(session,{type:"record",index:s.spins.length-1});
    }
  }
  const bill=session.stay;
  if(cleared(bill))session=send(session,{type:"pay",index:0});
  const s=session.stay,core=s.machine.core;
  const signed=duoState(session).stamps[core]?.ticket;
  assert.equal(signed,s.spins.find(qualifies));
  const paid=s.phase==="paid";
  const nonLine=s.spins.some(t=>!t.lines.length&&t.payout>0&&t.effects.some(e=>e.source===core&&e.amount>0));
  const newLine=s.spins.some(t=>t.effects.some(e=>e.source==="repair"&&e.amount===0)&&
    t.effects.some(e=>e.source==="recheck"&&e.amount>0));
  return {session,paid,signed,available,note,traded,shifted,nonLine,newLine,score:total(s),
    permanent:s.machine.silver>0,mission:met(s)};
}
type Result=ReturnType<typeof visit>;
function retry(first:Result,policy:Policy){
  if(first.paid)return first;
  const fresh=send(first.session,{type:"retry"});
  assert.equal(duoState(fresh).count,0);
  return visit(fresh,policy);
}
function proof(r:Result){
  const {book,stay:s}=r.session;
  assert.deepEqual(restore(JSON.stringify(book)),r.session);
  return {seed:s.seed,paid:r.paid,score:r.score,stamp:r.signed?.ordinal,
    steps:book.commands.filter(c=>c.type!=="pull").map(c=>c.type==="collect"?c.action:c),
    slips:s.spins.map(t=>[t.payout,t.lines.length])};
}

function sample(entry:Entry,n:number,starts:number[]){
  const checks=starts.flatMap(start=>Array.from({length:n},(_,i)=>start+i));
  const rows=CORES.map(core=>(core==="chapel"?[...policies,"reserve"] as const:policies).map(policy=>{
    const trials=checks.map(seed=>{
      const first=visit(openStay(seed,core,entry),policy);
      return {first,end:retry(first,policy)};
    });
    return {core,policy,trials};
  }));
  for(const [i,pair] of rows.entries())for(const [j,{core,policy,trials}] of pair.entries()){
    const first=trials.map(t=>t.first);
    const count=(f:(r:Result,i:number)=>unknown)=>first.filter(f).length;
    const task=(index:number)=>rows[i]![0]!.trials[index]!.first;
    // Chapel-only reserve retains partner's ♪ rule; compare with Kitchen partner.
    const kitchen=(index:number)=>rows[0]![policy==="reserve"?1:j]!.trials[index]!.first;
    const onlyHere=(r:Result,index:number)=>r.paid&&!kitchen(index).paid;
    const examples=first.map((r,index)=>({r,index})).filter(({r,index})=>onlyHere(r,index)&&r.signed);
    const example=examples.find(({r})=>core==="repair"?r.newLine:r.nonLine)??examples[0];
    const scores=first.map(r=>r.score).sort((a,b)=>a-b);
    console.log(JSON.stringify({entry,core,policy,n:first.length,
      batches:starts.map((seed,b)=>({seed,clears:first.slice(n*b,n*(b+1)).filter(r=>r.paid).length})),
      firstPaid:count(r=>r.paid),signed:count(r=>r.signed),byBreak:count(r=>r.signed&&r.signed.ordinal<=3),
      paidSigned:count(r=>r.signed&&r.paid),offered:count(r=>r.available),guided:count(r=>r.note),
      onlyFee:count(r=>r.mission&&!r.paid),median:scores[Math.floor((scores.length-1)/2)],
      afterRetry:trials.filter(t=>t.end.paid).length,
      signedAndPaidAfterRetry:trials.filter(t=>t.end.paid&&t.end.signed).length,
      shifted:count(r=>r.shifted),traded:count(r=>r.traded),lost:count((r,k)=>task(k).paid&&!r.paid),
      saved:count((r,k)=>!task(k).paid&&r.paid),nonLine:count(r=>r.nonLine),
      permanent:count(r=>r.permanent),weldAndRecheck:count(r=>r.newLine),
      zeroStamp:count(r=>r.signed?.payout===0),
      passNotKitchen:count(onlyHere),kitchenNotHere:count((r,k)=>!r.paid&&kitchen(k).paid),
      against:policy==="reserve"?[]:rows.filter((_,k)=>k!==i).map(rival=>({core:rival[j]!.core,
        paidOnlyHere:count((r,x)=>r.paid&&!rival[j]!.trials[x]!.first.paid),
        higher:count((r,x)=>r.score>rival[j]!.trials[x]!.first.score)})),
      ...(example&&policy==="task"?{example:proof(example.r),other:proof(kitchen(example.index))}:{})}));
  }
}

// A matched rehearsal, not the optimal solution. Same six stops. Skip parts
// to isolate salvage, a weld's recheck, and a bell on an otherwise blank spin.
function lesson(){
  let first:Stay|undefined;
  for(const core of CORES){
    let session=openStay(70,core);
    const actions:Action[]=[2,"keep","keep",core==="chapel"?"chime":1,"keep","keep"];
    for(const action of actions){
      if(session.stay.phase==="rest")session=send(session,{type:"install",part:null});
      session=send(send(session,{type:"pull"}),{type:"collect",action});
    }
    first??=session.stay;
    assert.deepEqual(session.stay.spins.map(t=>t.stops),first.spins.map(t=>t.stops));
    if(cleared(session.stay))session=send(session,{type:"pay",index:3});
    const {stay:s,book}=session;
    assert.deepEqual(restore(JSON.stringify(book)),session);
    console.log(JSON.stringify({entry:0,seed:70,core,actions,score:total(s),paid:s.phase==="paid",
      signed:duoState(session).stamps[core]?.ticket.ordinal??null,
      tickets:s.spins.map(t=>[t.payout,t.effects.map(e=>[e.source,e.amount])])}));
  }
}

if(process.argv[2]==="lesson")lesson();
else{
  const n=Number(process.argv[2]??256),starts=[Number(process.argv[3]??1),Number(process.argv[4]??123457)];
  if(!Number.isSafeInteger(n)||n<=0||starts.some(x=>!Number.isSafeInteger(x)||x<1||x+n>2**32)||
    starts[0]!+n>starts[1]!||process.argv.length>5)throw Error("Expected: count firstSeed secondSeed, no overlaps");
  for(const entry of [0,2,4] as const)sample(entry,n,starts);
}
