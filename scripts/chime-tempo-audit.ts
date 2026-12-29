/**
 * node scripts/chime-tempo-audit.ts [count=512] [firstSeed=1]
 * Standard only, no equipment or retry. One JSON row per policy and core.
 * "now": spend at the first strictly profitable opportunity in a round.
 * "last": only consider spending on its third ticket. Ties favor keep,
 * then left / middle / right / ring. No future draw is used by either.
 * "auto" means no post-spin choice; a pull is still required to start.
 * Effects and symbol matches are observations AFTER the room is over.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts";
import type { Stay, Ticket } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";

const { begin, canRing, cleared, CORES, preview, ROOMS, step, total } = await import("../src/chime/campaign.ts");
const count=Number(process.argv[2]??512), firstSeed=Number(process.argv[3]??1);
if(process.argv.length>4 || !Number.isSafeInteger(count) || count<1 || count>512 ||
   !Number.isSafeInteger(firstSeed) || firstSeed<1 || firstSeed+count>2**32)
  throw Error("Expected count (1..512), firstSeed (>=1), last seed <= 4294967295");

type Policy="now"|"last";
const cols=[0,1,2] as const;
const empty=(t:Ticket)=>!t.lines.length && !t.payout;
const pct=(n:number,d:number)=>d ? Math.round(1000*n/d)/10 : null;

function decide(s:Stay,policy:Policy):Action {
  if(!s.gear || (policy==="last" && s.spins.length%3!==2))return "keep";
  const actions:Action[]=[...cols];
  if(canRing(s))actions.push("chime");
  let action:Action="keep", best=preview(s,"keep").payout;
  for(const move of actions){
    const points=preview(s,move).payout;
    if(points>best){ action=move; best=points; }
  }
  return action;
}

function play(seed:number,core:Core,policy:Policy) {
  let s=begin(seed,core);
  for(let i=0;i<ROOMS[0].tickets;i++){
    if(s.phase==="rest")s=step(s,{type:"install",part:null});
    s=step(s,{type:"pull"});
    assert(s.phase==="choose"&&s.pending);
    const action=decide(s,policy);
    s=step(s,{type:"collect",action});
    assert.equal(s.spins.length,i+1);
  }
  assert(s.phase==="bill"&&!s.machine.parts.length);
  return s;
}

function audit(core:Core,policy:Policy) {
  const spend={first:0,second:0,third:0,unused:0,ring:0};
  const auto={rooms:0,rounds:0,tickets:0,empty:0,lit:0,litNoPoints:0,sameTop:0,sameReel:0};
  const pairs={bothEmpty:0,bothQuiet:0,oneEmpty:0};
  const examples:Record<string,unknown>={};
  let passed=0, points=0;
  for(let seed=firstSeed;seed<firstSeed+count;seed++){
    const s=play(seed,core,policy);
    passed+=Number(cleared(s));
    points+=total(s);
    if(s.spins.some(t=>!t.gear))auto.rooms++;
    for(let offset=0;offset<s.spins.length;offset+=3){
      const round=s.spins.slice(offset,offset+3);
      const index=round.findIndex(t=>t.action!=="keep");
      const locked=round.filter(t=>!t.gear);
      assert.equal(locked.length,index<0?0:2-index);
      assert(locked.every(t=>t.action==="keep"));
      spend[index<0?"unused":index===0?"first":index===1?"second":"third"]++;
      if(round.some(t=>t.action==="chime"))spend.ring++;
      if(!locked.length)continue;
      auto.rounds++;
      if(locked.length===2){
        const zero=locked.filter(empty).length;
        if(zero===2)pairs.bothEmpty++;
        if(zero===1)pairs.oneEmpty++;
        if(zero===2 && locked.every(t=>!t.effects.length))pairs.bothQuiet++;
        const key=zero===2?"bothEmpty":"twoAuto";
        examples[key]??={seed,round:1+offset/3,action:round[0]!.action,
          payouts:round.map(t=>t.payout),effects:locked.map(t=>t.effects.map(e=>e.source))};
      }
      for(const t of locked){
        auto.tickets++;
        if(empty(t))auto.empty++;
        if(t.effects.some(e=>e.source===core)){
          auto.lit++;
          if(!t.payout)auto.litNoPoints++;
        }
        // Compare visible settled symbols, not physical stop indices or odds.
        // Exclude blanks/cracks. Count at most one hit per automatic ticket.
        const previous=s.spins[t.ordinal-2]!;
        const matches=cols.filter(c=>{
          const top=previous.grid[c][0];
          return top!=="blank" && top!=="crack" && t.grid[c].includes(top);
        });
        if(matches.length)auto.sameReel++;
        if(matches.some(c=>previous.grid[c][0]===t.grid[c][0]))auto.sameTop++;
      }
    }
  }
  const tickets=count*ROOMS[0].tickets, rounds=tickets/3;
  assert.equal(spend.first+spend.second+spend.third+spend.unused,rounds);
  assert.equal(auto.tickets,spend.first*2+spend.second);
  if(policy==="last")assert.equal(auto.tickets,0);
  return {core,policy,firstSeed,rooms:count,rounds,tickets,passed,meanPoints:points/count,spend,auto,
    twoAuto:{rounds:spend.first,...pairs},percent:{
      pass:pct(passed,count),roomsAuto:pct(auto.rooms,count),roundsAuto:pct(auto.rounds,rounds),
      ticketsAuto:pct(auto.tickets,tickets),twoAutoRounds:pct(spend.first,rounds),
      bothEmptyOfPairs:pct(pairs.bothEmpty,spend.first),bothEmptyOfAllRounds:pct(pairs.bothEmpty,rounds),
      emptyOfAuto:pct(auto.empty,auto.tickets),coreLitOfAuto:pct(auto.lit,auto.tickets),
      sameTopOfAuto:pct(auto.sameTop,auto.tickets),sameReelOfAuto:pct(auto.sameReel,auto.tickets)
    },examples};
}

for(const policy of ["now","last"] as const)for(const core of CORES){
  console.log(JSON.stringify(audit(core,policy)));
}
