/**
 * node scripts/chime-twin-audit.ts [seedsPerCore=256] [firstSeed=724000] [entry=0]
 * node scripts/chime-twin-audit.ts lesson
 *
 * Same c10 check-in and Twin Star arrival in each branch. No room-5 retries.
 * Menus and draws go through step(); no balance, reel or contract injections.
 */
import { installation, run, statistics } from "./chime-audit.ts";
import type { Command, Entry, Stay } from "../src/chime/campaign.ts";
import type { Action } from "../src/chime/types.ts";
const { allowance, begin, canRing, cleared, CORES, deficit, met, roomAt, stars, step, total } =
  await import("../src/chime/campaign.ts");

function send(s:Stay,c:Command){
  const after=step(s,c);
  if(after===s||s.rules!==10)throw new Error(JSON.stringify({seed:s.seed,room:s.room,cmd:c}));
  return after;
}
const cash=(s:Stay)=>deficit(s)<=allowance(s);
const earned=(s:Stay)=>s.spins.at(-1)!.payout;
const actionOf=(s:Stay)=>s.spins.at(-1)!.action;
function verifyPayment(s:Stay) {
  const paid=step(s,{type:"pay",index:0});
  if(cleared(s)?paid.phase!=="paid" || paid.bag!==s.bag+total(s)-roomAt(s).fee : paid!==s)
    throw new Error("Payment gate disagrees: "+s.seed);
}
function choices(pending:Stay) {
  const actions:Action[]=["keep"];
  if(pending.gear)actions.push(0,1,2);
  if(canRing(pending))actions.push("chime");
  return actions.map(action=>send(pending,{type:"collect",action}));
}

function lesson(seed:838|412) {
  let s=begin(seed,"kitchen",4);
  const print=(data:object)=>console.log(JSON.stringify({seed,...data}));
  for(let i=0;i<14;i++){
    s=send(send(s,{type:"pull"}),{type:"collect",action:"keep"});
    if(i===(seed===838?1:0))s=send(s,{type:"record",index:i});
    if(s.phase==="rest")s=send(s,{type:"install",part:null});
    if(i===8){
      print({room:4,spins:s.spins.map(t=>t.payout),total:total(s),record:s.recording});
      s=send(send(s,{type:"pay",index:0}),{type:"next"});
    }
  }
  const p=send(s,{type:"pull"});
  const outcomes=choices(p);
  if(s.firstStar!==false||!p.gear||outcomes.filter(cleared).length!==1)
    throw new Error("Twin Star exercise drifted");
  print({room:5,spins:s.spins.map(t=>t.payout),total:total(s),bag:s.bag,pending:p.pending});
  for(const x of outcomes){
    verifyPayment(x);
    const ticket=x.spins.at(-1)!;
    print({action:actionOf(x),rows:[0,1,2].map(r=>ticket.grid.map(col=>col[r])),
      payout:ticket.payout,total:total(x),stars:stars(x),clear:cleared(x),lines:ticket.lines.map(w=>w.lineId)});
  }
}

// The default stamp is whatever won first. The standard audit prefers a notch stamp.
// "flex" deliberately avoids forecasting: if three 1x results would cover the
// shortfall, keep a natural star for more ways to finish; otherwise free the notch.
const policies=["cash","task","spent","natural","flex","blind4"] as const;
type Policy=typeof policies[number];
function stamp(s:Stay,policy:Policy):Stay {
  if(policy==="task"||policy==="cash"||policy==="blind4")return s;
  const spent=policy==="flex"?deficit(s)>allowance(s)+3*roomAt(s).bet:policy==="spent";
  return s.firstStar!==spent && s.spins.some(x=>x.payout>0&&(x.action!=="keep")===spent)
    ?send(s,{type:"star",used:spent}):s;
}

function pick(outcomes:Stay[],policy:Policy){
  if(policy==="blind4"&&outcomes[0]!.spins.length===4)return outcomes[1]!;
  const points=(s:Stay)=>{
    if(policy==="cash")return earned(s);
    const hold=actionOf(s)==="keep"&&s.spins.length%3 ? .8 : 0;
    return earned(s)/roomAt(s).bet+hold+3*stars(s)+(s.phase==="bill"&&cleared(s)?500:0);
  };
  return outcomes.reduce((best,x)=>points(x)>points(best)?x:best);
}

// A structural impossibility is independent of future symbols. A room can also
// become unsolvable at the last visible draw despite passing this cheap check.
function lost(s:Stay){
  if(s.spins.length<4||s.spins.length>5)return false;
  const paid=s.spins.slice(3).filter(t=>t.payout>0);
  const needUsed=s.firstStar!==true&&!paid.some(t=>t.action!=="keep");
  const needNatural=s.firstStar!==false&&!paid.some(t=>t.action==="keep");
  return needUsed&&!s.gear || Number(needUsed)+Number(needNatural)>6-s.spins.length;
}

function attempt(entry:Stay,policy:Policy){
  let s=entry, exposed=false,dead=false,burned=false;
  let noStar=false,noWay=false,split=false,trade=false;
  let both=false;
  for(let i=1;i<=6;i++){
    if(s.phase==="rest"){
      both=new Set(s.spins.filter(t=>t.payout>0).map(t=>t.action==="keep")).size===2;
      s=stamp(s,policy);
      s=send(s,installation(s,"task"));
    }
    const options=choices(send(s,{type:"pull"}));
    if((i===4||i===5)&&!lost(s)){
      exposed ||= options.some(x=>lost(x)&&actionOf(x)!=="keep"&&!earned(x))&&options.some(x=>!lost(x));
    }
    const chosen=pick(options,policy);
    if(!lost(s)&&lost(chosen)){
      dead=true;
      burned=actionOf(chosen)!=="keep"&&earned(chosen)===0;
    }
    if(i===6){
      const keep=options[0]!;
      noStar=!options.some(x=>met(x));
      noWay=!options.some(cleared);
      split=noWay&&!noStar&&options.some(cash);
      trade=cash(keep)&&!met(keep)&&options.some(x=>cleared(x)&&earned(x)>0&&earned(x)<earned(keep));
    }
    s=chosen;
  }
  verifyPayment(s);
  return {stay:s,both,exposed,dead,burned,noStar,noWay,split,trade};
}

function counts(){
  return {paid:0,money:0,star:0,missingStarOnly:0,both:0,exposed:0,dead:0,burned:0,
    noStar:0,noWay:0,split:0,trade:0,saved:0,lost:0,ambiguousSaved:0,ambiguousLost:0};
}
type Tables=Record<Policy,ReturnType<typeof counts>>;
function tables(){return Object.fromEntries(policies.map(p=>[p,counts()])) as Tables;}

function sample(samples:number,first:number,entry:Entry){
  const stats=statistics(),all=tables();
  let n=0;
  const witnesses=new Set<string>();
  for(const core of CORES){
    const perCore=tables();
    let entrants=0;
    for(let seed=first;seed<first+samples;seed++){
      // Hold the entire earlier stay fixed. Use the production audit as a
      // consistency check for the only branch with its exact stamp policy.
      const trace:Stay[]=[];
      run(seed,core,"task",entry,stats,{observe:(_,c,s)=>{
        if(s.room!==5||s.retry===5)return;
        if(c.type==="next"||c.type==="collect"&&s.phase==="bill")trace.push(s);
      }});
      const [arrival,reference]=trace;
      if(!arrival)continue;
      entrants++;n++;
      const baseline=attempt(arrival,"task");
      for(const policy of policies){
        const result=policy==="task"?baseline:attempt(arrival,policy);
        const s=result.stay;
        if(policy==="spent"&&JSON.stringify(s)!==JSON.stringify(reference))throw new Error("Audit mismatch: "+seed);
        const saved=cleared(s)&&!cleared(baseline.stay);
        const setback=!cleared(s)&&cleared(baseline.stay);
        for(const table of [all,perCore]){
          const row=table[policy];
          row.paid+=Number(cleared(s));
          row.money+=Number(cash(s));
          row.star+=Number(met(s));
          row.missingStarOnly+=Number(!met(s)&&cash(s));
          for(const key of ["both","exposed","dead","burned","noStar","noWay","split","trade"] as const)
            row[key]+=Number(result[key]);
          row.saved+=Number(saved);
          row.lost+=Number(setback);
          row.ambiguousSaved+=Number(saved&&baseline.both);
          row.ambiguousLost+=Number(setback&&baseline.both);
        }
        const tag=policy==="blind4"&&result.burned&&cleared(baseline.stay)?"empty-notch":
          policy==="natural"?(saved?"keep-natural":setback?"avoid-natural":null):null;
        if(tag&&!witnesses.has(tag)){
          witnesses.add(tag);
          const view=(x:Stay)=>({actions:x.spins.map(t=>t.action),points:x.spins.map(t=>t.payout),
            total:total(x),stamp:x.firstStar,stars:stars(x),clear:cleared(x)});
          console.log(JSON.stringify({tag,seed,core,entry,bag:s.bag,default:view(baseline.stay),alternative:view(s)}));
        }
      }
    }
    console.log(JSON.stringify({core,entrants,paid:Object.fromEntries(policies.map(p=>[p,perCore[p].paid]))}));
  }
  for(const policy of policies)console.log(JSON.stringify({policy,n,...all[policy]}));
}

if(process.argv[2]==="lesson"){
  lesson(838);lesson(412);
}else{
  const samples=Number(process.argv[2]??256),first=Number(process.argv[3]??724000),entry=Number(process.argv[4]??0);
  if(!Number.isSafeInteger(samples)||samples<1||!Number.isSafeInteger(first)||first<0||
      first+samples>2**32||(entry!==0&&entry!==2&&entry!==4))throw new Error("Expected samples seed 0|2|4 or lesson");
  sample(samples,first,entry);
}
