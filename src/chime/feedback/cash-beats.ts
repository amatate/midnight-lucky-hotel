import type { Print } from "../campaign";
import type { Effect } from "../types";

// Two notes apart in the hotel's rising six-note chime. The last note
// attacks at 425 ms, before the motor starts. No extra ticket is drawn.
export const MOTOR_LEAD_MS=500;
const PULSE=170;
const RISE=132;
export const chimes=(ticket:Print,bet:number)=>ticket.payout>=4*bet;

export interface Beat {
  readonly entries:readonly Effect[];
  readonly at:number;
  readonly from:number;
  readonly to:number;
}

// The three brass windows sit where the nudge keys normally are. Preserve
// receipt order, folding any overflow into window III. Marks aren't money.
export function cashBeats(ticket:Print):Beat[]{
  const hits=ticket.effects.filter(e=>e.amount>0);
  let total=0;
  return hits.slice(0,3).map((hit,i)=>{
    const entries=i===2?hits.slice(2):[hit];
    const from=total;
    for(const e of entries)total+=e.amount;
    return {entries,at:PULSE*i,from,to:total};
  });
}

export function counterAt(beats:readonly Beat[],elapsed:number){
  if(!beats.length)return 0;
  const index=Math.min(beats.length-1,Math.max(0,Math.floor(elapsed/PULSE)));
  const beat=beats[index]!;
  if(beat.entries[0]?.source==="base")return beat.to;
  const p=Math.min(1,Math.max(0,(elapsed-beat.at)/RISE));
  return beat.from+Math.round((beat.to-beat.from)*(1-(1-p)**3));
}
