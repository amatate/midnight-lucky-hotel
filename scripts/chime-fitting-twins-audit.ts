/**
 * node scripts/chime-fitting-twins-audit.ts [count=256] [firstSeed=1]
 * One Standard break, no retry, no core swap. Each drawing is shared by
 * pass + three offers; use task's move on the PASS machine for all four.
 * Also test all holds. No further RNG or seed search in the strategy.
 * Separate "chase" on that hold opening: use a notch only if the part
 * activates without giving up any of the current hold. Replay the chosen
 * moves on a bare machine to isolate part gain from moving the reel.
 * Branch counts are opportunities on an open ticket, not a promise that
 * spending the notch will beat saving it on the rest of the round.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts";
import type { Command, Stay, Ticket } from "../src/chime/campaign.ts";
import type { Action, Core, Part } from "../src/chime/types.ts";

const {begin,canRing,cleared,CORES,offers,roomAt,step,total}=await import("../src/chime/campaign.ts");
const {firstFit}=await import("../src/chime/feedback/first-fit.ts");
const count=Number(process.argv[2]??256),first=Number(process.argv[3]??1);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(first)||first<1||
    first+count>2**32||process.argv.length>4)throw Error("Expected: count firstSeed");
type Policy="task"|"hold";
type Counts=Record<string,number>;
const inc=(c:Counts,k:string,v:number|boolean=true)=>{c[k]=(c[k]??0)+Number(v);};
const row=(c:Record<string,Counts>,k:string)=>c[k]??={};
const last=(s:Stay)=>s.spins.at(-1)!;
const visible=(t:Ticket)=>JSON.stringify([t.grid,t.payout]);
function send(s:Stay,c:Command){
  const next=step(s,c);
  assert.notEqual(next,s);
  return next;
}
function legal(s:Stay){
  const actions:Action[]=["keep"];
  if(s.gear)actions.push(0,1,2);
  if(canRing(s))actions.push("chime");
  return actions;
}
function bank(s:Stay,action:Action){return send(s,{type:"collect",action,again:false});}
function task(s:Stay,policy:Policy){
  if(policy==="hold")return "keep";
  const score=(action:Action)=>{
    const next=bank(s,action);
    return last(next).payout/roomAt(s).bet+(action==="keep"&&next.spins.length%3?0.8:0)
      +(next.phase==="bill"&&cleared(next)?500:0);
  };
  return legal(s).reduce((a,b)=>score(a)>=score(b)?a:b);
}
// Match BreakRoom defaults: Kitchen starts on dab; other cores on coat.
function install(s:Stay,part:Part|null,toggle=false){
  const dab=(s.machine.core==="kitchen")!==toggle;
  return send(s,{type:"install",part,...(part==="lacquer"&&dab?{paint:"dab"}:{}),
    ...(part==="supper"&&toggle?{meal:"other"}:{})});
}

type Swap={turn:number;action:Action;pick:number;without:number;with:number};
type Control={draw:Stay;pass:Stay};
function twin(s:Stay,part:Part,control:Control[],toggle=false){
  let fitted=install(s,part,toggle);
  let opportunity:Swap|undefined;
  for(const {pass,draw:original} of control){
    const draw=send(fitted,{type:"pull"});
    const actual=last(pass);
    assert.deepEqual(draw.pending,actual.stops);
    // A changed strip can affect charge. Never substitute a hold for a ring.
    if(actual.action==="chime"&&!canRing(draw))return;
    const chosen=bank(draw,actual.action);
    for(const action of legal(draw)){
      if(action===actual.action||opportunity)continue;
      if(action==="chime"&&!canRing(original))continue;
      const same=bank(original,action);
      const trial=bank(draw,action);
      const value=last(trial).payout;
      if(value>last(same).payout&&value>=last(chosen).payout&&
         last(trial).effects.some(e=>e.source===part)){
        opportunity={turn:actual.ordinal,action,pick:last(chosen).payout,without:last(same).payout,with:value};
      }
    }
    fitted=chosen;
  }
  const baseline=control.at(-1)!.pass;
  const proof=firstFit(fitted);
  assert(proof);
  const delta=total(fitted)-total(baseline);
  assert.equal(delta,proof.actual-proof.without);
  const slips=fitted.spins.slice(3);
  const look=slips.map(visible).join("|");
  const grid=slips.some((x,i)=>JSON.stringify(x.grid)!==JSON.stringify(last(control[i]!.pass).grid));
  return {part,fitted,look,delta,grid,opportunity,fired:proof.fired.length>0,
    seen:grid||proof.changed.length>0,score:proof.changed.length>0};
}

type Eval=NonNullable<ReturnType<typeof twin>>;
function measure(c:Counts,x:Eval,pass:Stay){
  inc(c,"n");inc(c,"fired",x.fired);inc(c,"seen",x.seen);inc(c,"grid",x.grid);
  inc(c,"score",x.score);inc(c,"gain",x.delta>0);inc(c,"loss",x.delta<0);inc(c,"sum",x.delta);
  inc(c,"rescue",cleared(x.fitted)&&!cleared(pass));inc(c,"spoil",!cleared(x.fitted)&&cleared(pass));
  inc(c,"quietButTry",!x.seen&&!!x.opportunity);
}

// Rivet needs a miss and a later blank. Tart needs a live jar mark and a
// fruit. Try the best available trigger now (leftmost tie), not the next draw.
function chase(s:Stay,part:"rivet"|"pastry",hold:Stay,c:Counts){
  let fitted=install(s,part),pass=install(s,null);
  for(let i=0;i<3;i++){
    const draw=send(fitted,{type:"pull"});
    const idle=bank(draw,"keep");
    let pick=idle;
    for(const move of legal(draw)){
      if(typeof move!=="number")continue;
      const trial=bank(draw,move);
      const hit=last(trial).effects.find(e=>e.source===part);
      if(part==="rivet"?i===2||!hit:!hit?.cells?.length)continue;
      if(last(trial).payout>last(pick).payout||pick===idle&&last(trial).payout===last(idle).payout)
        pick=trial;
    }
    fitted=pick;
    pass=bank(send(pass,{type:"pull"}),last(pick).action);
    assert.deepEqual(last(pass).stops,last(pick).stops);
  }
  const slips=fitted.spins.slice(3);
  inc(c,"n");inc(c,"used",slips.some(t=>t.action!=="keep"));
  inc(c,"changedCell",slips.some(t=>t.effects.some(e=>e.source===part&&e.cells?.length)));
  inc(c,"gainSameMoves",total(fitted)>total(pass));inc(c,"lossSameMoves",total(fitted)<total(pass));
  inc(c,"beatHold",total(fitted)>total(hold));inc(c,"lostToHold",total(fitted)<total(hold));
  return total(fitted)>total(pass)&&total(fitted)>total(hold)?
    {part,moves:fitted.spins.map(t=>t.action),actual:total(fitted),without:total(pass),allHold:total(hold)}:undefined;
}

function audit(core:Core,policy:Policy){
  const parts:Record<string,Counts>={},toggles:Record<string,Counts>={};
  const chaseStats:Counts={};
  const overall:Counts={},workshops:Counts={},examples:Record<string,unknown>={};
  for(let seed=first;seed<first+count;seed++){
    let s=begin(seed,core);
    for(let i=0;i<3;i++){
      const draw=send(s,{type:"pull"});
      s=bank(draw,task(draw,policy));
    }
    assert(s.phase==="rest"&&s.rules===10);
    let pass=install(s,null);
    const control:Control[]=[];
    for(let i=0;i<3;i++){
      const draw=send(pass,{type:"pull"});
      pass=bank(draw,task(draw,policy));
      control.push({draw,pass});
    }
    const list=offers(s);
    const results:Eval[]=[];
    for(const part of list){
      if(policy==="hold"&&(part==="rivet"||part==="pastry")){
        const hit=chase(s,part,pass,chaseStats);
        if(hit)examples.chase??={seed,...hit};
      }
      const x=twin(s,part,control);
      if(!x){inc(workshops,"illegalPair");continue;}
      results.push(x);
      measure(overall,x,pass);measure(row(parts,part),x,pass);
      if(part==="lacquer"||part==="supper"){
        const other=twin(s,part,control,true);
        if(other)measure(row(toggles,part),other,pass);
      }
      const receipt={seed,part,offers:list,moves:pass.spins.map(t=>t.action),paid:cleared(x.fitted),
        without:pass.spins.slice(3).map(t=>t.payout),with:x.fitted.spins.slice(3).map(t=>t.payout)};
      if(!x.seen&&x.opportunity)examples[part]??={...receipt,try:x.opportunity};
      if(x.delta<0)examples.loss??=receipt;
    }
    if(results.length!==3)continue;
    inc(workshops,"n");
    inc(workshops,"anyEvent",results.some(x=>x.fired));
    inc(workshops,"anyVisible",results.some(x=>x.seen));
    inc(workshops,"anyGain",results.some(x=>x.delta>0));
    inc(workshops,"offerVisualDifference",new Set(results.map(x=>x.look)).size>1);
    inc(workshops,"offerBillDifference",new Set(results.map(x=>x.delta)).size>1);
    inc(workshops,"offerClearDifference",new Set(results.map(x=>cleared(x.fitted))).size>1);
    if(!results.some(x=>x.fired))examples.silent??={seed,offers:list,moves:pass.spins.map(t=>t.action),
      paid:cleared(pass),points:pass.spins.map(t=>t.payout)};
  }
  return {core,policy,count,first,workshops,overall,parts,toggles,chaseStats,examples};
}
for(const policy of ["task","hold"] as const)for(const core of CORES)console.log(JSON.stringify(audit(core,policy)));
