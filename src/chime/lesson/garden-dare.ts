import { BASE_REELS } from "@/content/base-machine";
import type { StopSet } from "@/core/types";
import { canRing, pair, ROOMS, type Ticket } from "../campaign";
import { score, type Rules } from "../score";
import { newMachine, type Action, type Core, type Lamp, type Machine } from "../types";

// First entry in each row is also the guaranteed stock-machine lesson.
// The remaining stops cover alternate strips, meters and fitted parts.
const sheets:Record<Lamp,Record<Core,readonly StopSet[]>>={
  "diagonal-up":{
    kitchen: [[8,2,6],[4,2,3],[6,4,5],[4,6,6],[8,2,3],[4,2,6]],
    security:[[9,2,2],[6,3,6],[9,7,8],[1,0,9],[5,6,5],[6,7,6]],
    repair:  [[6,6,4],[6,2,4],[6,3,7],[0,2,1],[0,3,1],[8,2,7]],
    chapel:  [[10,2,4],[4,3,8],[9,3,7],[9,6,6],[9,2,3],[6,10,8]]
  },
  "diagonal-down":{
    kitchen: [[9,2,5],[5,2,2],[5,6,5],[7,4,4],[7,8,4],[5,6,6]],
    security:[[5,3,4],[8,2,6],[8,3,8],[6,8,5],[5,7,8],[8,2,0]],
    repair:  [[8,3,9],[0,2,6],[5,8,6],[9,2,8],[0,6,6],[6,6,6]],
    chapel:  [[11,3,5],[5,3,4],[9,1,6],[6,3,4],[5,7,8],[11,3,6]]
  }
};

type Dare={sample:boolean;tickets:Ticket[];rival:Ticket;answer:Ticket};
function copy(m:Machine):Machine{
  const [a,b,c]=m.reels;
  return {...m,reels:[[...a],[...b],[...c]],parts:[...m.parts],used:[...m.used]};
}

function play(before:Machine,stops:StopSet,lamp:Lamp,rules:Rules):Ticket[]{
  // Before c10 a held diagonal did not charge the chapel. Teach the real
  // last-ticket rule there, and expose that ordinal to the renderer.
  const last=rules===9&&before.core==="chapel";
  const moves:Action[]=["keep",0,1,2];
  if(canRing({machine:before,pending:stops,gear:true}))moves.push("chime");
  return moves.map(action=>{
    const {machine:_,...result}=score(before,stops,action,ROOMS[1].bet,last,lamp,true,rules);
    return {...result,action,stops,before,ordinal:last?3:1,lamp,gear:true};
  });
}

/** No seed or stay. At most six fixed hands on this machine, then one
 * stock example. Never pass off an accessory trigger as a core effect. */
export function gardenDare(machine:Machine,lamp:Lamp,rules:Rules):Dare{
  const before=copy(machine);
  const row=sheets[lamp][before.core];
  let best:Dare|undefined, quality=-1;
  function tryHand(m:Machine,stops:StopSet,sample:boolean){
    if(stops.some((stop,i)=>stop>=m.reels[i]!.length))return;
    const tickets=play(m,[...stops],lamp,rules);
    const rival=tickets.reduce((a,b)=>b.payout>a.payout?b:a);
    const wins=tickets.filter(pair);
    // Every valid solution must beat her on lights, not tie her on score.
    if(wins.some(t=>t.payout>=rival.payout))return;
    for(const answer of wins){
      const own=answer.effects.some(e=>e.source===m.core);
      const clearGap=rival.payout-answer.payout>=ROOMS[1].bet;
      const rank=4*Number(own)+2*Number(clearGap)+Number(wins.length===1);
      if(rank>quality){
        quality=rank;
        best={sample,tickets,rival,answer};
      }
    }
  }
  for(const stops of row){
    tryHand(before,stops,false);
    if(quality===7)break;
  }
  if(!best)tryHand(copy(newMachine(before.core,BASE_REELS)),row[0]!,true);
  if(!best)throw new Error("Invalid stock Garden lesson");
  return best;
}
