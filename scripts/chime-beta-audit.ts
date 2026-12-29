/**
 * node scripts/chime-beta-audit.ts [samples per core=128] [first seed=1]
 * Branch at identical first entries under the existing task policy. Compare
 * local score maximization with following a visible opportunity. No lookahead,
 * reserved notch, extra retry, save, UI telemetry or change to the ticket deck.
 */
import {installation,run,statistics} from "./chime-audit.ts";
import type {Stay} from "../src/chime/campaign.ts";
import type {Action} from "../src/chime/types.ts";
import assert from "node:assert/strict";
const {roomOpportunity}=await import("../src/chime/feedback/decision.ts");
const {CORES,step,canRing,met,cleared,roomAt}=await import("../src/chime/campaign.ts");
const n=Number(process.argv[2]??128), first=Number(process.argv[3]??1);
assert(Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(first)&&first>=0&&first+n<=2**32);

function play(start:Stay,guided:boolean){
  let s=start,changed=0;
  for(let i=0;i<roomAt(s).tickets;i++){
    if(s.phase==="rest")s=step(s,installation(s,"task"));
    assert.equal(s.phase,"ready");
    const draw=step(s,{type:"pull"});
    const moves:Action[]=draw.gear?["keep",0,1,2]:["keep"];
    if(canRing(draw))moves.push("chime");
    const trials=moves.map(action=>step(draw,{type:"collect",action}));
    const best=(states:Stay[])=>states.reduce((a,b)=>b.spins.at(-1)!.payout>a.spins.at(-1)!.payout?b:a);
    s=best(trials);
    if(!guided)continue;
    const opening=roomOpportunity(draw,"keep");
    const selected=roomOpportunity(draw,s.spins.at(-1)!.action);
    const hint=selected??opening;
    if(!hint)continue;
    const choices=trials.filter(state=>hint==="pair"?met(state,1):cleared(state));
    assert(choices.length);
    const picked=best(choices);
    if(picked!==s)changed++;
    s=picked;
  }
  assert.equal(s.phase,"bill");
  return {paid:cleared(s),task:met(s),changed};
}
function row(){return {entered:0,greedy:0,guided:0,rescued:0,lost:0,changed:0,greedyTask:0,guidedTask:0};}
for(const core of CORES){
  const stats=statistics();
  const garden=row(),royal=row();
  for(let seed=first;seed<first+n;seed++){
    run(seed,core,"task",0,stats,{observe(s,action){
      if(action.type!=="pull"||s.spins.length||s.retry===s.room||(s.room!==1&&s.room!==6))return;
      const a=play(s,false),b=play(s,true);
      const result=s.room===1?garden:royal;
      result.entered++;
      result.greedy+=Number(a.paid);result.guided+=Number(b.paid);
      result.greedyTask+=Number(a.task);result.guidedTask+=Number(b.task);
      result.rescued+=Number(!a.paid&&b.paid);result.lost+=Number(a.paid&&!b.paid);
      result.changed+=Number(b.changed>0);
    }});
  }
  assert(garden.entered===stats[1]!.entered&&royal.entered===stats[6]!.entered);
  console.log(JSON.stringify({first,n,core,garden,royal,taskPaid:stats[6]!.paid}));
}
