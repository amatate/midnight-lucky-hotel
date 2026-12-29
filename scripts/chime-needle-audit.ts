/**
 * node scripts/chime-needle-audit.ts [n=256] [first=1] [second=123457] [entry=0|4]
 * node scripts/chime-needle-audit.ts lesson
 *
 * Matched c10 first attempts, not estimates of player behavior. "low"
 * reproduces chime-audit task; change only when to set/lower the needle.
 * "passive" is a separate negative control: keep all nine, record like low.
 * "late" deliberately ignores spins #1–7. "waitSmall" waits for <120 until #7.
 * Also replay identical gestures to isolate the decision from task AI.
 * No stop injection. All hypothetical perks are counted AFTER payment checks.
 */
import assert from "node:assert/strict";
import { installation, run, statistics } from "./chime-audit.ts";
import type { Command, Entry, Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";

const { begin, CORES, roomAt, canRing, step, total, cleared, met, allowance, deficit } =
  await import("../src/chime/campaign.ts");
const { dispatch, openStay, restore }=await import("../src/chime/journal.ts");

const policies=["low","first","waitSmall","hold120","hold180","seek120","seek180","late","passive"] as const;
type Policy=typeof policies[number];
const last=(s:Stay)=>s.spins.at(-1)!;
const needle=(s:Stay)=>s.recording===null?0:s.spins[s.recording]!.payout;
const reply=(s:Stay)=>s.recording===null?undefined:s.spins.find(t=>t.ordinal>s.recording!+1&&t.payout>=needle(s));
const short=(s:Stay)=>Math.max(0,deficit(s)-allowance(s));

// A successful answer is irreversible. "hold" sets the first eligible
// take, but protects a high take through #6. "seek" also skips smaller
// initial takes through #3. Both accept a cheaper take in the final round.
function record(s:Stay,p:Policy){
  const i=s.spins.length, v=last(s).payout, target=needle(s);
  if(i===roomAt(s).tickets||v<roomAt(s).bet||met(s))return false;
  if(p==="low"||p==="passive")return true;
  if(p==="first")return !target;
  if(p==="late")return i===8;
  if(p==="waitSmall")return !!target||v<120||i>=7;
  const tier=p.endsWith("120")?120:180;
  if(!target)return p.startsWith("hold")||i>=4||v>=tier;
  return target<tier||v>=tier||i>=7;
}

function play(s:Stay,c:Command){
  const next=step(s,c);
  assert.notEqual(next,s,JSON.stringify([s.seed,s.room,s.phase,c]));
  return next;
}
function select(s:Stay){
  const opts:Action[]=["keep"];
  if(s.gear)opts.push(0,1,2);
  if(canRing(s))opts.push("chime");
  const {bet}=roomAt(s);
  const value=(action:Action)=>{
    const next=play(s,{type:"collect",action});
    const payout=last(next).payout;
    const progress=met(next)?2:Number(next.recording!==null||payout>=bet);
    return payout/bet+Number(action==="keep"&&!!(next.spins.length%3))*0.8+
      progress*3+Number(next.phase==="bill"&&cleared(next))*500;
  };
  let best=opts[0]!,top=value(best);
  for(const move of opts.slice(1)){
    const n=value(move);
    if(n>top){top=n;best=move;}
  }
  return best;
}

// Capture the real loadout/bag and the baseline first bill independently.
// Later rooms and the reference bill are not inputs to the action policy.
function arrive(seed:number,core:Core,start:Entry){
  let entry:Stay|undefined, bill:Stay|undefined, recovered=false;
  const prefix:Command[]=[];
  run(seed,core,"task",start,statistics(),{observe:(before,c,after)=>{
    if(before.room<4)prefix.push(c);
    if(before.room!==4)return;
    entry??=before;
    if(after.phase==="bill"){
      bill??=after;
      if(after.retry===4&&cleared(after))recovered=true;
    }
  }});
  if(!entry)return;
  assert(bill&&entry.rules===10&&entry.phase==="ready");
  return {entry,bill,prefix,recovered};
}

function attempt(entry:Stay,policy:Policy,fixed?:readonly Action[]){
  let s=entry;
  const commands:Command[]=[];
  const takes:number[]=[];
  function send(c:Command){s=play(s,c);commands.push(c);}
  while(s.phase!=="bill"){
    if(s.phase==="rest")send(installation(s,"task"));
    send({type:"pull"});
    send({type:"collect",action:fixed?.[s.spins.length]??(policy==="passive"?"keep":select(s))});
    if(record(s,policy)){
      takes.push(s.spins.length);
      send({type:"record",index:s.spins.length-1});
    }
  }
  const paid=step(s,{type:"pay",index:0});
  assert.equal(paid.phase==="paid",cleared(s));
  if(cleared(s))assert.equal(paid.bag,s.bag+total(s)-roomAt(s).fee);
  assert.equal(!!reply(s),met(s));
  return {s,takes,commands};
}
type Trial=ReturnType<typeof attempt>;

function counts(){
  return {n:0,paid:0,matched:0,onlyFee:0,onlyTask:0,both:0,noneEligible:0,
    skippedAll:0,unanswered:0,recordOnce:0,replaced:0,multipleReplacements:0,
    matchedAfterReplacement:0,firstThree:0,late:0,ties:0,paid120:0,paid180:0,paid240:0,
    fee30at120:0,fee60at120:0,fee30at180:0,fee60at180:0,
    passLost:0,passGained:0,goldGained:0,goldLost:0,changedMoves:0,
    fixedPassLost:0,fixedPassGained:0,fixedGoldGained:0,changedTake:0};
}
type Counts=ReturnType<typeof counts>;
function tally(out:Counts,t:Trial,base:Trial,fixed:Trial){
  const {s,takes}=t, a=base.s, fee=short(s), value=needle(s);
  const paid=cleared(s),hit=met(s);
  const can=s.spins.slice(0,-1).some(x=>x.payout>=roomAt(s).bet);
  const gold=(x:Stay)=>cleared(x)&&needle(x)>=180;
  out.n++;
  out.paid+=Number(paid);out.matched+=Number(hit);
  out.onlyFee+=Number(hit&&fee>0);out.onlyTask+=Number(!hit&&!fee);out.both+=Number(!hit&&fee>0);
  out.noneEligible+=Number(!can);out.skippedAll+=Number(can&&!takes.length);
  out.unanswered+=Number(!!takes.length&&!hit);out.recordOnce+=Number(takes.length===1);
  out.replaced+=Number(takes.length>=2);out.multipleReplacements+=Number(takes.length>=3);
  out.matchedAfterReplacement+=Number(takes.length>=2&&hit);
  out.firstThree+=Number(!!takes.length&&takes[0]!<=3);
  out.late+=Number(takes[0]===8);
  out.ties+=Number(reply(s)?.payout===value);
  out.paid120+=Number(paid&&value>=120);out.paid180+=Number(gold(s));out.paid240+=Number(paid&&value>=240);
  if(hit&&fee>0){
    out.fee30at120+=Number(value>=120&&fee<=30);out.fee60at120+=Number(value>=120&&fee<=60);
    out.fee30at180+=Number(value>=180&&fee<=30);out.fee60at180+=Number(value>=180&&fee<=60);
  }
  out.passLost+=Number(cleared(a)&&!paid);out.passGained+=Number(!cleared(a)&&paid);
  out.goldGained+=Number(cleared(a)&&!gold(a)&&gold(s));
  out.goldLost+=Number(gold(a)&&paid&&!gold(s));
  out.changedMoves+=Number(a.spins.some((v,i)=>v.action!==s.spins[i]!.action));
  out.fixedPassLost+=Number(cleared(a)&&!cleared(fixed.s));
  out.fixedPassGained+=Number(!cleared(a)&&cleared(fixed.s));
  out.fixedGoldGained+=Number(cleared(a)&&!gold(a)&&gold(fixed.s));
  out.changedTake+=Number(fixed.takes.join()!==base.takes.join());
}

// Exercise the same journal export/replay used on mobile. The printed card
// uses #1 intentionally; the cut must retain the real recording and reply.
function proof(start:Entry,prefix:Command[],t:Trial){
  const {s,takes,commands}=t;
  let session=openStay(s.seed,s.machine.core,start);
  for(const cmd of [...prefix,...commands]){
    const before=session;
    session=dispatch(session,cmd);
    assert.notEqual(session,before);
  }
  assert.deepEqual(session.stay,s);
  if(cleared(s)){
    session=dispatch(session,{type:"pay",index:0});
    assert.equal(session.book.cut?.recorded.ordinal,s.recording!+1);
    assert.equal(session.book.cut?.reply.ordinal,reply(s)?.ordinal);
  }
  assert.deepEqual(restore(JSON.stringify(session.book)),session);
  return {seed:s.seed,start,core:s.machine.core,bag:s.bag,total:total(s),paid:cleared(s),takes,
    value:needle(s),answer:reply(s)?.ordinal,points:s.spins.map(x=>x.payout),
    actions:s.spins.map(x=>x.action),parts:commands.filter(x=>x.type==="install"),
    ...(start?{}:{prefix:prefix.filter(x=>x.type!=="pull").map(x=>x.type==="collect"?x.action:x)})};
}

function table(){return Object.fromEntries(policies.map(p=>[p,counts()])) as Record<Policy,Counts>;}
function sample(n:number,starts:number[],entry:Entry){
  const all=table(),examples=new Set<string>();
  for(const core of CORES){
    const per=table();
    let canRetry=0,recovered=0;
    const reached=starts.map(first=>{
      let arrived=0;
      for(let seed=first;seed<first+n;seed++){
        const route=arrive(seed,core,entry);
        if(!route)continue;
        arrived++;
        const base=attempt(route.entry,"low");
        assert.deepEqual(base.s,route.bill);
        canRetry+=Number(!cleared(base.s)&&base.s.retry===null);
        recovered+=Number(route.recovered);
        const actions=base.s.spins.map(x=>x.action);
        for(const p of policies){
          const trial:Trial=p==="low"?base:attempt(route.entry,p);
          const fixed:Trial=trial.s.spins.every((x,i)=>x.action===actions[i])?trial:attempt(route.entry,p,actions);
          assert.deepEqual(fixed.s.spins,base.s.spins);
          assert(!met(fixed.s)||met(base.s));
          for(const rows of [per,all])tally(rows[p],trial,base,fixed);
          const a=base.s,b=fixed.s;
          const tag=p==="first"&&cleared(a)&&!met(b)?"lower-to-save":
            p==="hold180"&&cleared(a)&&cleared(b)&&needle(a)<180&&needle(b)>=180?"keep-high":
            p==="seek180"&&cleared(a)&&cleared(b)&&needle(a)<180&&needle(b)>=180&&base.takes[0]!==fixed.takes[0]?"wait-high":
            p==="hold180"&&cleared(a)&&!met(b)?"high-risk":
            p==="low"&&met(a)&&short(a)>0&&short(a)<=60&&needle(a)>=180?"fee-gap":null;
          if(tag&&!examples.has(tag)){
            examples.add(tag);
            console.log(JSON.stringify({tag,low:proof(entry,route.prefix,base),
              ...(trial===base?{}:{alternative:proof(entry,route.prefix,fixed)})}));
          }
        }
      }
      return arrived;
    });
    console.log(JSON.stringify({core,reached,canRetry,recovered,low:per.low,
      strategies:policies.map(p=>[p,per[p].paid,per[p].paid180])}));
  }
  for(const p of policies)console.log(JSON.stringify({policy:p,entry,nPerBatch:n,starts,...all[p]}));
}

function lesson(){
  for(const [seed,p] of [[1,"seek180"],[3,"hold180"],[18,"hold180"],[123649,"low"]] as const){
    const entry=begin(seed,"kitchen",4);
    const low=attempt(entry,"low");
    const alt=attempt(entry,p,low.s.spins.map(x=>x.action));
    console.log(JSON.stringify({seed,low:proof(4,[],low),...(p==="low"?{}:{[p]:proof(4,[],alt)})}));
  }
  for(const seed of [838,287]){
    const commands:Command[]=[];
    let s=begin(seed,"kitchen",4);
    function send(c:Command){s=play(s,c);commands.push(c);}
    while(s.phase!=="bill"){
      if(s.phase==="rest")send({type:"install",part:null});
      send({type:"pull"});send({type:"collect",action:"keep"});
      if(seed===838&&s.spins.length===2)send({type:"record",index:1});
    }
    assert.equal(cleared(s),seed===838);
    if(seed===838)assert.deepEqual([needle(s),reply(s)?.ordinal,total(s)],[204,4,840]);
    else assert(!s.spins.slice(0,-1).some(x=>x.payout>=60)&&last(s).payout>=60);
    console.log(JSON.stringify({seed,allKeep:proof(4,[],{s,commands,takes:seed===838?[2]:[]})}));
  }
}

if(process.argv[2]==="lesson")lesson();
else{
  const n=Number(process.argv[2]??256),starts=[Number(process.argv[3]??1),Number(process.argv[4]??123457)];
  const entry=Number(process.argv[5]??0);
  if(!Number.isSafeInteger(n)||n<1||starts.some(x=>!Number.isSafeInteger(x)||x<1||x+n>2**32)||
      starts[0]!+n>starts[1]!||(entry!==0&&entry!==4)||process.argv.length>6)throw Error("Expected n first second 0|4");
  sample(n,starts,entry);
}
