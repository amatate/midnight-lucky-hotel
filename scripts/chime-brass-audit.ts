/**
 * node scripts/chime-brass-audit.ts 256 1
 * node scripts/chime-brass-audit.ts 256 123457
 *
 * c10, entire stays (one rebooking included), matched on core + seed.
 * "offered" is the original Standard workshop, never reclassified on retry.
 * task: chime-audit's specialist; skip: decline that first part only.
 * paint: take Brass regardless of rank; otherwise use task, including retries.
 * repair/chapel: transfer on Garden entry, including a Garden rebooking.
 * reset: once Brass is off and the middle has <6 fruits, spend one workshop
 * restoring the factory strip. All the above are legal player decisions.
 *
 * cap2 and aim are hypotheses. cap2 seals after two actual applications
 * per stay (rolled back on rebooking); aim requires a middle-reel nudge.
 * dab: choose the one-spin finish on the first real Brass installation.
 * A failed Standard stay restores the real entry (no part or paint mode).
 * The part keeps its slot and rank. Compare without optimizing for either.
 * Each JSON row counts stays, not independent players. paid[0..6] includes
 * retries. gain/loss are paired seven-key reversals against the named arm.
 * standardHit: first attempt only. everHit, coats: any lacquer mode, excluding
 * rolled-back spins. dabStays / dabEvents / dabNoBell include failed attempts.
 * pairedFruit: sums of real center-strip fruit at entry, only for stays with
 * both arms reaching that room. empty counts strips with zero physical fruit.
 */
import assert from "node:assert/strict";
import { installation, run, statistics } from "./chime-audit.ts";
import type { Command, Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";
const { CORES, ROOMS, canRing, cleared, lineCount, met, offers, roomAt, stars, steady, burst, step } =
  await import("../src/chime/campaign.ts");
const samples=Number(process.argv[2]??64), first=Number(process.argv[3]??1);
if(!Number.isSafeInteger(samples)||samples<1||!Number.isSafeInteger(first)||first<0||
    first+samples>2**32||process.argv.length>4)throw Error("Positive samples and uint32 first seed expected");

type Arm="task"|"skip"|"paint"|"reset"|"cap2"|"aim"|"dab"|"task-repair"|"paint-repair"|"task-chapel"|"paint-chapel";
const fruit=(s:Stay)=>s.machine.reels[1].filter(x=>x==="cherry"||x==="lemon").length;
// The task selector is private. Reproduce its weights here; assert the entire
// unmodified branch matches chime-audit for every seed before using its pairs.
function progress(s:Stay,r=s.room):number {
  switch(r){
    case 1:return Number(met(s,1));
    case 2:return Math.min(2,lineCount(s));
    case 3:return s.contract==="burst"?Number(met(s,3)):Math.min(3,steady(s));
    case 4:return met(s)?2:Number(s.recording!==null||s.spins.at(-1)!.payout>=roomAt(s).bet);
    case 5:return stars(s);
    case 6:return s.royal.reduce((v,id)=>v+progress(s,id),0);
    default:return 0;
  }
}
function collect(draw:Stay,arm:Arm,coats:number){
  const moves:Action[]=["keep"];
  if(draw.gear)moves.push(0,1,2);
  if(canRing(draw))moves.push("chime");
  let best:Stay|undefined, high=-Infinity;
  for(const action of moves){
    // A scoped "already used" flag suppresses just the Brass trigger. Strip
    // it immediately, so an earlier hold doesn't consume a later aimed coat.
    const m=draw.machine;
    const block=(arm==="cap2"&&coats>=2||arm==="aim"&&action!==1)&&
      m.parts.includes("lacquer")&&!m.used.includes("lacquer");
    const view:Stay=block?{...draw,machine:{...m,used:[...m.used,"lacquer"]}}:draw;
    const after=step(view,{type:"collect",action,again:false});
    const slip=after.spins.at(-1)!;
    assert(after!==view&&after.pending===null&&slip.action===action);
    const score=slip.payout/roomAt(draw).bet+(action==="keep"&&slip.ordinal%3?0.8:0)+
      3*progress(after)+(after.phase==="bill"&&cleared(after)?500:0);
    if(score<=high)continue;
    high=score;
    best=block?{...after,machine:{...after.machine,used:after.machine.used.filter(x=>x!=="lacquer")},
      spins:[...draw.spins,{...slip,before:m}]}:after;
  }
  return best!;
}

function visit(open:Stay,arm:Arm){
  const transfer=arm.endsWith("-repair")?"repair":arm.endsWith("-chapel")?"chapel":null;
  const firstPick:Command=arm.startsWith("task")?installation(open,"task"):
    arm==="dab"?{type:"install",part:"lacquer",paint:"dab"}:
    {type:"install",part:arm==="skip"?null:"lacquer"};
  assert(firstPick.type==="install");
  let s=step(open,firstPick);
  assert(s.phase==="ready");
  if(arm==="dab")assert(s.machine.parts.includes("lacquer")&&s.machine.paint==="dab");
  let coats=0,checkpoint=0,reset=false,standardHit=false,dabEvents=0,dabNoBell=0;
  const middle=[fruit(open)];
  function send(c:Command){
    const next=step(s,c);
    assert(next!==s);
    s=next;
  }
  while(s.phase!=="checkout"){
    const prev=s.spins.at(-1),room=roomAt(s);
    if(transfer&&s.room===1&&!prev&&s.machine.core!==transfer&&(s.phase==="ready"||s.phase==="rest"))
      send({type:"core",core:transfer});
    if(s.room===4&&prev&&s.spins.length<room.tickets&&(s.phase==="ready"||s.phase==="rest")&&
       !met(s)&&prev.payout>=room.bet&&(s.recording===null||prev.payout<s.spins[s.recording]!.payout))
      send({type:"record",index:s.spins.length-1});
    switch(s.phase){
      case "ready":
        if(!prev&&s.room===3)send({type:"contract"});
        send({type:"pull"});
        break;
      case "choose":{
        s=collect(s,arm,coats);
        const last=s.spins.at(-1)!;
        if(last.effects.some(e=>e.source==="lacquer")){
          coats++;
          if(s.room===0&&s.retry===null)standardHit=true;
          if(arm==="cap2")assert(coats<=2);
          if(arm==="aim")assert.equal(last.action,1);
          if(last.before.paint==="dab"){
            const reel=last.action;
            assert(typeof reel==="number");
            dabEvents++;
            if(!last.lines.some(line=>line.symbol==="bell"&&line.cells[reel][1]===2))dabNoBell++;
          }
        }
        break;
      }
      case "rest":
        if(s.room===3&&prev&&s.contract==="steady"&&burst(s)>=3*room.bet)send({type:"contract"});
        if(s.room===5&&prev&&s.firstStar===false&&s.spins.some(t=>t.payout>0&&t.action!=="keep"))
          send({type:"star",used:true});
        if(arm==="reset"&&!reset&&s.room>=1&&!s.machine.parts.includes("lacquer")&&fruit(s)<6){
          send({type:"tune",edit:{kind:"reset",reel:1}});
          reset=true;
        }else send(installation(s,"task"));
        break;
      case "bill":
        if(cleared(s))send({type:"pay",index:0});
        else if(s.retry===null){send({type:"retry"});coats=checkpoint;}
        else send({type:"leave"});
        break;
      case "paid":
        if(s.room===ROOMS.length-1)send({type:"leave"});
        else{
          send({type:"next"});
          checkpoint=coats;
          middle.push(fruit(s));
        }
        break;
    }
  }
  return {s,middle,coats,standardHit,reset,dabEvents,dabNoBell,
    firstBrass:firstPick.part==="lacquer",won:s.cards.length===ROOMS.length};
}

type Result=ReturnType<typeof visit>;
function stats(){
  return {n:0,paid:ROOMS.map(()=>0),direct:0,wins:0,gain:0,loss:0,reset:0,
    firstBrass:0,standardHit:0,everHit:0,coats:0,dabStays:0,dabEvents:0,dabNoBell:0,
    pairedFruit:ROOMS.map(()=>({both:0,control:0,arm:0,empty:0}))};
}
function add(r:ReturnType<typeof stats>,x:Result,ref:Result){
  r.n++;
  r.wins+=Number(x.won);
  r.direct+=Number(x.won&&x.s.retry===null);
  r.gain+=Number(x.won&&!ref.won);
  r.loss+=Number(!x.won&&ref.won);
  r.reset+=Number(x.reset);
  r.firstBrass+=Number(x.firstBrass);
  r.standardHit+=Number(x.standardHit);
  r.everHit+=Number(x.coats>0);
  r.coats+=x.coats;
  r.dabStays+=Number(x.dabEvents>0);
  r.dabEvents+=x.dabEvents;
  r.dabNoBell+=x.dabNoBell;
  for(const [i,t] of r.pairedFruit.entries()){
    if(i<x.s.cards.length)r.paid[i]!++;
    const a=ref.middle[i],b=x.middle[i];
    if(a===undefined||b===undefined)continue;
    t.both++;t.control+=a;t.arm+=b;t.empty+=Number(!b);
  }
}

function audit(core:Core){
  const table=new Map<string,ReturnType<typeof stats>>();
  for(let seed=first;seed<first+samples;seed++){
    let open:Stay|undefined;
    const end=run(seed,core,"task",0,statistics(),{observe:(before,cmd)=>{
      if(!open&&cmd.type==="install")open=before;
    }});
    assert(open&&open.rules===10&&open.room===0&&open.spins.length===3);
    const offered=offers(open).includes("lacquer");
    const cache=new Map<Arm,Result>();
    const play=(id:Arm)=>{
      if(!cache.has(id))cache.set(id,visit(open!,id));
      return cache.get(id)!;
    };
    assert.deepEqual(play("task").s,end);
    function compare(arm:Arm,vs:Arm){
      const key=JSON.stringify({core,offered,arm,vs});
      if(!table.has(key))table.set(key,stats());
      add(table.get(key)!,play(arm),play(vs));
    }
    compare("task","task");
    compare("skip","task");
    if(!offered)continue;
    compare("paint","task");
    compare("paint","skip");
    for(const arm of ["reset","cap2","aim","dab"] as const)compare(arm,"paint");
    compare("dab","task");
    for(const target of ["repair","chapel"] as const){
      if(core===target)continue;
      compare(`task-${target}`,"task");
      compare(`paint-${target}`,"paint");
      compare(`paint-${target}`,`task-${target}`);
    }
  }
  for(const [key,r] of table)console.log(JSON.stringify({...JSON.parse(key),...r}));
}
console.log(JSON.stringify({samples,first,rules:10,rooms:ROOMS.map(r=>r.en)}));
for(const core of CORES)audit(core);
