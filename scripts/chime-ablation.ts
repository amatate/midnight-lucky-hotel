/**
 * Paired c10 policy / single-board ablations. No saves, altered game rules or future draws.
 * node scripts/chime-ablation.ts [samples=2000] [firstSeed=913000] [all|parts|weld|short|bench]
 * A "ban" is a *player* refusing that choice, never a change to what the house offers.
 */
import { installation, run, specialist, statistics, universal, type Policy } from "./chime-audit.ts";
import type { Command, Entry, Stay, Ticket } from "../src/chime/campaign.ts";
import type { Core, Part } from "../src/chime/types.ts";
import type { ReelSet, SymbolId } from "../src/core/types.ts";
const { allowance, capacity, cleared, CORES, deficit, met, offers, roomAt, ROOMS, total }=await import("../src/chime/campaign.ts");
const { CURRENT_RULES,score }=await import("../src/chime/score.ts");
const { BASE_REELS }=await import("../src/content/base-machine.ts");

const samples=Number(process.argv[2]??2000), start=Number(process.argv[3]??913000), group=process.argv[4]??"all";
if (CURRENT_RULES!==10 || !Number.isSafeInteger(samples) || samples<1 || !Number.isSafeInteger(start)
    || start<0 || start+samples>2**32 || !["all","parts","short","weld","bench"].includes(group))
  throw new Error("Expected c10 and samples firstSeed all|parts|short|weld|bench");

const report=(data:object)=>console.log(JSON.stringify(data));
const round=(n:number)=>Math.round(10000*n)/10000;
report({rules:CURRENT_RULES,samples,start,group});
const pass={type:"install",part:null} as const;
type Pick=(s:Stay)=>Command;
const ranked=(order:readonly Part[]):Pick=>s=>installation(s,"mixed",order);
const shared=ranked(universal);
const fill=(position:"first"|"last"|"mixed",limit=4):Pick=>s=>{
  if(s.machine.parts.length>=Math.min(limit,capacity(s)))return pass;
  if(position==="mixed")return shared(s);
  return {type:"install",part:offers(s).at(position==="first"?0:-1)??null};
};
function promote(...items:Part[]){
  return ranked([...items,...universal.filter(p=>!items.includes(p))]);
}

interface Track {
  id:string;
  results:boolean[];
}
function paired(results:boolean[],control:Track) {
  const gain=results.filter((win,i)=>win&&!control.results[i]).length;
  const loss=results.filter((win,i)=>!win&&control.results[i]).length;
  const delta=(gain-loss)/samples;
  const half=1.96*Math.sqrt(Math.max(0,(gain+loss)/samples-delta**2)/Math.max(samples-1,1));
  return {vs:control.id,gain,loss,pp:round(100*delta),approx95pp:samples>1?round(100*half):null};
}
interface Config {
  id:string;
  action?:Policy;
  core?:Core;
  entry?:Entry;
  choosePart?:Pick;
  vs?:Track;
  details?:boolean;
}
// A run never intercepts a draw or changes a tape. Optional observers see completed commands only.
function measure({id,action="mixed",core="repair",entry=0,choosePart,vs,details}:Config):Track {
  const stats=statistics(),results:boolean[]=[];
  let wins=0,direct=0;
  const welds=ROOMS.map(()=>[0,0,0]), bag=ROOMS.map(()=>0);
  const installed:Record<string,number>={};
  const observe=(s:Stay,cmd:Command)=>{
    if(s.retry===s.room)return;
    if(cmd.type==="pull"&&!s.spins.length){
      const values=welds[s.room]!;
      values[s.machine.silver]=values[s.machine.silver]!+1;
      bag[s.room]=bag[s.room]!+Number(s.bag>=roomAt(s).bet);
    }
    if(cmd.type==="install"&&cmd.part)installed[cmd.part]=(installed[cmd.part]??0)+1;
  };
  const options={...(choosePart?{choosePart}:{}),...(details?{observe}:{})};
  for(let i=0;i<samples;i++){
    const end=run(start+i,core,action,entry,stats,options);
    const won=end.cards.length===ROOMS.length-entry;
    results.push(won);
    wins+=Number(won);
    direct+=Number(won&&end.retry===null);
  }
  report({id,core,entry,action,direct,wins,firstRoom:stats[entry]!.first,...(vs&&paired(results,vs))});
  if(details)report({detail:id,installed,rooms:stats.slice(entry).map((s,i)=>({
    room:i+entry,entered:s.entered,first:s.first,paid:s.paid,fee:s.short,task:s.missed,both:s.both,
    welds:welds[i+entry],fullTopUp:bag[i+entry],roots:s.roots,
    pointsPerTicket:Object.fromEntries(Object.entries(s.awards).map(([key,value])=>[key,
      round(value/Math.max(1,s.entered)/ROOMS[i+entry]!.tickets/ROOMS[i+entry]!.bet)]))
  }))});
  return {id,results};
}

if(group==="all"||group==="parts"){
  // Separate the route policy's one extra action weight from its part priorities.
  const pro=measure({id:"pro",action:"route"});
  const order=[...new Set([...specialist.repair,...universal])];
  const plain=measure({id:"pro0",choosePart:ranked(order),vs:pro,details:true});
  const mixed=measure({id:"mixed",choosePart:shared,vs:plain,details:true});
  const withPlant=measure({id:"mixedP",choosePart:shared,action:"route",vs:mixed});
  report({id:"mixed-vs-pro",...paired(mixed.results,pro)});
  report({id:"mixedP-vs-pro",...paired(withPlant.results,pro)});
  for(const core of CORES)if(core!=="repair"){
    const other=measure({id:core+"-pro0",core,choosePart:ranked([...specialist[core],...universal])});
    measure({id:core+"-shared",core,choosePart:shared,vs:other});
  }
  for(const p of universal){
    measure({id:"skip-"+p,choosePart:ranked(universal.filter(x=>x!==p)),vs:mixed});
    if(!["curtain","supper"].includes(p))measure({id:"lead-"+p,choosePart:promote(p),vs:mixed});
  }
  for(const list of [["supper"],["curtain"],["infection"],["supper","curtain"]] as Part[][])
    measure({id:"pro+"+list.join("+"),choosePart:ranked([...list,...order]),vs:plain});
  const fillOnly=measure({id:"fill",choosePart:fill("mixed"),vs:mixed});
  measure({id:"first",choosePart:fill("first"),vs:fillOnly});
  measure({id:"last",choosePart:fill("last"),vs:fillOnly});
  measure({id:"two",choosePart:fill("mixed",2),vs:fillOnly});
  measure({id:"bare",choosePart:()=>pass,vs:mixed});
}
if(group==="all"||group==="short"){
  for(const entry of [2,4] as const){
    for(const core of CORES){
      const base=measure({id:core+"-task-"+entry,action:"task",core,entry});
      const same=measure({id:core+"-shared-"+entry,action:"task",core,entry,choosePart:shared,vs:base});
      if(core==="repair"){
        measure({id:"repair-pass-"+entry,action:"task",entry,choosePart:()=>pass,vs:same});
        measure({id:"repair-mixed-"+entry,entry,choosePart:shared,vs:same,details:true});
      }
    }
  }
}

if(group==="all"||group==="bench"){
  // Follow-up: the next accessory on the ladder can matter as much as the
  // missing one. Compare policies refusing Brass Paint as a substitute too.
  const order=[...new Set([...specialist.repair,...universal])];
  const plain=measure({id:"plain",choosePart:ranked(order)});
  measure({id:"plain-noPaint",choosePart:ranked(order.filter(p=>p!=="lacquer")),vs:plain,details:true});
  const unpainted=universal.filter(p=>p!=="lacquer");
  const base=measure({id:"mixed-noPaint",choosePart:ranked(unpainted)});
  for(const part of universal.slice(0,4)){
    const noPart=universal.filter(p=>p!==part);
    let fallback=0;
    // Count actual installations, including retries, not raw offers.
    const picked=ranked(noPart);
    const replace:Pick=s=>{
      const c=picked(s);
      if(c.type==="install" && c.part==="lacquer")fallback++;
      return c;
    };
    const one=measure({id:"missing-"+part,choosePart:replace});
    const both=measure({id:"noPaint-"+part,choosePart:ranked(noPart.filter(p=>p!=="lacquer")),vs:base});
    report({id:"fallback-"+part,paintInstalls:fallback,...paired(both.results,one)});
  }
}

/**
 * Restrict to rooms where BOTH runs arrive on that seed and compare their
 * first attempts. A separate no-feedback replay subtracts the physical welds,
 * keeping the silver cap, action costs, charges and previously edited tape.
 */
if(group==="all"||group==="weld"){
  const p=ranked([...specialist.repair,...universal]);
  const stats=statistics();
  function visits(seed:number,choosePart:Pick){
    const first=new Map<number,Stay>();
    run(seed,"repair","mixed",0,stats,{choosePart,observe:(_,cmd,s)=>{
      if(cmd.type==="collect"&&s.phase==="bill"&&s.retry!==s.room)first.set(s.room,s);
    }});
    return first;
  }
  function unweld(t:Ticket):ReelSet {
    // No physical edits are chosen by these policies. Every extra Wild must
    // therefore be a repaired bell (including a former fruit painted brass).
    let count=0;
    const strips=t.before.reels.map((strip,x)=>strip.map((sym,y):SymbolId=>{
      if(sym!=="wild"||BASE_REELS[x]![y]==="wild")return sym;
      count++; return "bell";
    })) as unknown as ReelSet;
    if(count!==2)throw new Error("Snapshot does not contain two permanent welds");
    return strips;
  }
  function bucket(){
    return {n:0,held:0,bare:0,unweld:0,neither:0,chosen:0,chosenUnweld:0,multiline:0,multiUnweld:0};
  }
  // Only matched first attempts with two welds on both machines. Use every
  // ticket; always compare Keep on the same stop independently of the AI.
  function replay(t:Ticket,bet:number,b:ReturnType<typeof bucket>){
    const physical=unweld(t);
    const compute=(reels:ReelSet,parts:readonly Part[],action:Ticket["action"]="keep")=>
      score({...t.before,reels,parts},t.stops,action,bet,t.ordinal%3===0,t.lamp,t.gear);
    const held=compute(t.before.reels,t.before.parts), less=compute(physical,t.before.parts);
    b.n++;
    b.held+=held.payout/bet;
    b.unweld+=less.payout/bet;
    b.bare+=compute(t.before.reels,[]).payout/bet;
    b.neither+=compute(physical,[]).payout/bet;
    b.chosen+=t.payout/bet;
    b.chosenUnweld+=compute(physical,t.before.parts,t.action).payout/bet;
    b.multiline+=Number(held.lines.length>=2);
    b.multiUnweld+=Number(less.lines.length>=2);
  }
  const p0=bucket(),mixed=bucket();
  const roomStats=()=>({first:0,fee:0,task:0,two:0,gross:0,core:0,base:0});
  const matched=ROOMS.map(()=>({n:0,pro:roomStats(),hybrid:roomStats()}));
  for(let i=0;i<samples;i++){
    const pro=visits(start+i,p),common=visits(start+i,shared);
    for(const [r,a] of pro){
      const b=common.get(r);
      if(!b)continue;
      const m=matched[r]!,room=ROOMS[r]!;
      m.n++;
      for(const [s,id] of [[a,"pro"],[b,"hybrid"]] as const){
        m[id].first+=Number(cleared(s));
        m[id].fee+=Number(deficit(s)<=allowance(s));
        m[id].task+=Number(met(s));
        m[id].two+=Number(s.entry.machine.silver===2);
        m[id].gross+=total(s)/room.bet;
        for(const t of s.spins)for(const e of t.effects){
          if(e.source==="base")m[id].base+=e.amount/room.bet;
          if(e.source==="repair"||e.source==="recheck")m[id].core+=e.amount/room.bet;
        }
      }
      for(const [j,t] of a.spins.entries()){
        const u=b.spins[j]!;
        if(t.stops.some((x,k)=>x!==u.stops[k]))throw new Error("Unmatched room stops");
        if(t.before.silver===2&&u.before.silver===2){
          replay(t,room.bet,p0);replay(u,room.bet,mixed);
        }
      }
    }
  }
  matched.forEach(({n,pro,hybrid},room)=>{
    const rates=({gross,core,base,...rest}:ReturnType<typeof roomStats>)=>{
      const weight=Math.max(1,n)*ROOMS[room]!.tickets;
      return {...rest,gross:round(gross/weight),core:round(core/weight),base:round(base/weight)};
    };
    report({room,n,pro:rates(pro),hybrid:rates(hybrid)});
  });
  for(const [id,b] of Object.entries({p0,mixed})){
    const {n,...values}=b;
    report({id,n,...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,round(v/Math.max(1,n))]))});
  }
}
