/**
 * node scripts/chime-window-audit.ts [count=256] [first=1] [second=123457]
 * Paired c10 Panorama attempts from actual Standard and Garden task runs.
 * The three controls change ONLY the action policy inside Panorama. Same
 * starting core, specialist installs, one shared retry, no future previews.
 * raw/paid histograms index first bills by window count (0–5). "Any"
 * includes rebooking. Choices count stays, not individual moves. "Desk"
 * compares visible options *on task's path*, independent of task's pick.
 * These are policy samples, not human success rates or theoretical maxima.
 */
import assert from "node:assert/strict";
import { installation, run, statistics } from "./chime-audit.ts";
import type { Command, Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";

const { CORES, step, total, met, cleared, deficit, allowance, lineCount, windows, roomAt, canRing } =
  await import("../src/chime/campaign.ts");
const { dispatch, openStay, restore } = await import("../src/chime/journal.ts");
const count=Number(process.argv[2]??256), starts=[Number(process.argv[3]??1),Number(process.argv[4]??123457)];
if(!Number.isSafeInteger(count)||count<=0||starts.some(n=>!Number.isSafeInteger(n)||n<1||n+count>2**32)||
  starts[0]!+count>starts[1]!||process.argv.length>5)throw Error("Expected: count, start, later non-overlapping start");

const policies=["hold","task","chase","safe"] as const;
type Policy=typeof policies[number];
const paid=(s:Stay)=>cleared(s);
const lit=(s:Stay)=>lineCount(s);
const stamp=(s:Stay)=>paid(s)&&lit(s)>=4?lit(s):0;
const slip=(s:Stay)=>s.spins.at(-1)!;
function play(s:Stay,c:Command){
  const next=step(s,c);
  assert.notEqual(next,s,JSON.stringify([s.seed,s.room,s.phase,c]));
  return next;
}

// The baseline runs normally. Only the entry and first bill determine the
// paired experiment; the bill is used solely for an equality check.
function arrival(seed:number,core:Core){
  const prefix:Command[]=[];
  let entry:Stay|undefined, bill:Stay|undefined;
  run(seed,core,"task",0,statistics(),{observe:(_,command,s)=>{
    if(!entry)prefix.push(command);
    if(s.room!==2)return;
    if(!entry){assert.equal(s.rules,10);assert.equal(s.phase,"ready");entry=s;}
    if(s.phase==="bill"&&!bill)bill=s;
  }});
  if(!entry)return;
  assert(bill);
  return {entry,prefix,bill};
}

function select(options:Stay[],policy:Policy){
  const held=options[0]!;
  if(policy==="hold")return held;
  const {bet,tickets}=roomAt(held);
  // Safe stays with task until some visible option locks in payment.
  // Then only compare options with that guarantee. No value for future draws.
  const locked=policy==="safe"?options.filter(paid):[];
  const pool=locked.length?locked:options;
  const cap=policy==="chase"||locked.length?5:2;
  const score=(s:Stay)=>slip(s).payout/bet+(slip(s).action==="keep"&&s.spins.length%3?0.8:0)+
    3*Math.min(cap,lit(s))+(s.spins.length===tickets&&paid(s)?500:0);
  return pool.reduce((a,b)=>score(b)>score(a)?b:a);
}

function attempt(start:Stay,policy:Policy){
  let s=start;
  const path:Command[]=[];
  const decisions={addressChoice:false,extraChoice:false,stampAvailable:false,canImprove:false,
    upgradeLocked:false,upgradeCosts:false,lastChance:false,deskCashTrade:false,deskHeldTrade:false,
    deskLastTrade:false,deskFourth:false,deskFifth:false};
  while(s.phase!=="bill"){
    if(s.phase!=="choose"){
      const cmd:Command=s.phase==="rest"?installation(s,"task"):{type:"pull"};
      s=play(s,cmd);path.push(cmd);continue;
    }
    const moves:Action[]=s.gear?["keep",0,1,2]:["keep"];
    if(canRing(s))moves.push("chime");
    const options=moves.map(action=>play(s,{type:"collect",action,again:false}));
    const pick=select(options,policy);
    if(policy==="task"&&options.length>1){
      const counts=options.map(lit), high=Math.max(...counts),low=Math.min(...counts);
      decisions.addressChoice ||= high>=2&&low<2;
      decisions.extraChoice ||= met(s)&&high>low;
      decisions.stampAvailable ||= high>=4&&high>low&&high>lit(s);
      // Would an explicit choice between the richest ticket and the rarest
      // available paid stamp cost real points? Ignore tied cash alternatives.
      const secured=options.filter(paid);
      if(secured.length>1){
        const rich=Math.max(...secured.map(total));
        const rare=Math.max(...secured.map(stamp));
        if(rare>=4&&secured.every(x=>total(x)<rich||stamp(x)<rare)){
          decisions.deskCashTrade=true;
          decisions.deskFourth ||= rare===4;
          decisions.deskFifth ||= rare===5;
          decisions.deskLastTrade ||= pick.phase==="bill";
          decisions.deskHeldTrade ||= paid(options[0]!)&&[4,5].includes(rare)&&
            (total(options[0]!)===rich||stamp(options[0]!)===rare);
        }
      }
      const upgrades=options.filter(x=>lit(x)>=4&&lit(x)>lit(pick));
      if(upgrades.length){
        decisions.canImprove=true;
        decisions.upgradeLocked ||= upgrades.some(paid);
        decisions.upgradeCosts ||= upgrades.every(x=>total(x)<total(pick));
        decisions.lastChance ||= pick.phase==="bill"&&paid(pick)&&upgrades.some(paid);
      }
    }
    s=pick;
    path.push({type:"collect",action:slip(pick).action});
  }
  return {s,path,decisions};
}
type Trial=ReturnType<typeof attempt>;

function counters(){
  return {raw:[0,0,0,0,0,0],paid:[0,0,0,0,0,0],twoByBreak:0,paidByBreak:0,
    shortOnly:0,missingOnly:0,both:0,topups:0,retried:0,recovered:0,paidAny:0,moonAny:0,dawnAny:0};
}
function tally(a:ReturnType<typeof counters>,s:Stay,policy:Policy){
  const firstThree=s.spins.slice(0,3);
  a.raw[lit(s)]!++;
  if(windows(firstThree).length>=2){
    a.twoByBreak++;
    a.paidByBreak+=Number(firstThree.reduce((v,t)=>v+t.payout,0)+allowance(s)>=roomAt(s).fee);
  }
  if(paid(s)){
    a.paid[lit(s)]!++;
    a.topups+=Number(deficit(s)>0);
  }else{
    if(met(s))a.shortOnly++;
    else if(deficit(s)>allowance(s))a.both++;
    else a.missingOnly++;
    if(s.retry===null){
      a.retried++;
      s=attempt(play(s,{type:"retry"}),policy).s;
      a.recovered+=Number(paid(s));
    }
  }
  a.paidAny+=Number(paid(s));
  a.moonAny+=Number(stamp(s)===4);
  a.dawnAny+=Number(stamp(s)===5);
}

function changes(){
  return {different:0,passLost:0,passGained:0,upgrade:0,downgrade:0,newDawn:0,paidLess:0,pointsGivenUp:0};
}
function compare(out:ReturnType<typeof changes>,a:Stay,b:Stay){
  out.different+=Number(a.spins.some((t,i)=>b.spins[i]!.action!==t.action));
  out.passLost+=Number(paid(a)&&!paid(b));
  out.passGained+=Number(!paid(a)&&paid(b));
  if(!paid(a)||!paid(b))return;
  out.downgrade+=Number(stamp(a)>stamp(b));
  if(stamp(a)<stamp(b)){
    out.upgrade++;
    out.newDawn+=Number(stamp(b)===5);
    out.paidLess+=Number(total(b)<total(a));
    out.pointsGivenUp+=Math.max(0,total(a)-total(b));
  }
}

// The example route must also pass the real journal and replay validators.
function verify(seed:number,core:Core,prefix:Command[],trial:Trial){
  let session=openStay(seed,core);
  for(const c of [...prefix,...trial.path]){
    const before=session;
    session=dispatch(session,c);
    assert.notEqual(session,before);
  }
  const {s}=trial;
  assert.deepEqual(s,session.stay);
  if(paid(s)){
    session=dispatch(session,{type:"pay",index:5});
    assert.deepEqual(session.book.post?.latest,windows(s.spins));
  }
  assert.deepEqual(restore(JSON.stringify(session.book)),session);
  return {seed,core,score:total(s),bagBefore:s.bag,paid:paid(s),lit:windows(s.spins),
    steps:session.book.commands.filter(c=>c.type!=="pull").map(c=>c.type==="collect"?c.action:c),
    slips:s.spins.map(t=>[t.action,t.payout,windows([t])])};
}
function example16(){
  const k:Command={type:"collect",action:"keep"};
  const triple:Command[]=[{type:"pull"},k,{type:"pull"},k,{type:"pull"},k];
  const prefix:Command[]=[...triple,{type:"core",core:"chapel"},{type:"install",part:"supper",meal:"fruit"},
    ...triple.slice(0,5),{type:"collect",action:"chime"},{type:"pay",index:5},{type:"next"},
    ...triple,{type:"install",part:"curtain"},...triple,{type:"install",part:"warmth"},...triple,
    {type:"pay",index:8},{type:"next"}];
  const s=prefix.reduce(play,openStay(16,"kitchen").stay);
  assert.equal(s.room,2);
  const task=verify(16,"kitchen",prefix,attempt(s,"task"));
  const safe=verify(16,"kitchen",prefix,attempt(s,"safe"));
  console.log(JSON.stringify({example16:{task,safe}}));
}
function report(){
  const methods={hold:counters(),task:counters(),chase:counters(),safe:counters()};
  const delta={chase:changes(),safe:changes()};
  const choices:Record<string,number>={};
  const batches=starts.map(first=>({first,entered:0,retryAvailable:0}));
  return {methods,choices,batches,delta};
}
const overall=report();
function analyze(core:Core){
  const {methods,choices,batches,delta}=report();
  const examples:Record<string,unknown>={};
  for(const [j,batch] of batches.entries())for(let i=0;i<count;i++){
    const seed=batch.first+i;
    const entry=arrival(seed,core);
    if(!entry)continue;
    batch.entered++;
    batch.retryAvailable+=Number(entry.entry.retry===null);
    overall.batches[j]!.entered++;
    overall.batches[j]!.retryAvailable+=Number(entry.entry.retry===null);
    const task=attempt(entry.entry,"task");
    assert.deepEqual(task.s,entry.bill);
    for(const out of [choices,overall.choices])for(const [key,value] of Object.entries(task.decisions))
      out[key]=(out[key]??0)+Number(value);
    for(const policy of policies){
      const trial=policy==="task"?task:attempt(entry.entry,policy);
      tally(methods[policy],trial.s,policy);
      if(policy!=="safe"&&policy!=="chase")continue;
      const a=task.s,b=trial.s;
      compare(delta[policy],a,b);
      compare(overall.delta[policy],a,b);
      const event=policy==="safe"&&paid(a)&&stamp(a)<5&&stamp(b)===5&&total(a)>total(b)?"dawnForCash":
        policy==="chase"&&paid(a)&&!paid(b)?"lostBill":undefined;
      if(event&&!examples[event])examples[event]=[task,trial].map(t=>verify(seed,core,entry.prefix,t));
    }
  }
  for(const policy of policies){
    const row=methods[policy],sum=overall.methods[policy];
    for(const k of ["raw","paid"] as const)row[k].forEach((n,i)=>sum[k][i]!+=n);
    for(const k of Object.keys(row) as (keyof typeof row)[])if(k!=="raw"&&k!=="paid")sum[k]+=row[k];
  }
  console.log(JSON.stringify({core,count,batches,methods,choices,delta,examples}));
}
example16();
for(const core of CORES)analyze(core);
console.log(JSON.stringify({core:"all",countPerCorePerBatch:count,...overall}));
