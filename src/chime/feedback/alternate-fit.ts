import type { Stay } from "../campaign";
import type { Action, Machine, Part } from "../types";
import { roundFit } from "./round-fit";

/** Ticket numbers are one-based; reel indices are zero-based. Null means
 * all three were held, not that the original notch is still in play. */
type Move = { ordinal: number; action: Exclude<Action, "keep"> } | null;
export interface AlternateFit {
  previous: Move;
  move: Move;
  fromTotal: number;
  toTotal: number;
  delta: number;
  firedAt: number;
  gainAt: number;
}

/** For roundFit only. Copy the action schedule, never rewrite the guest's slips. */
export function reassignNotch(s:Stay,move:Move):Stay {
  return {...s,spins:s.spins.map(t=>({...t,gear:!move||t.ordinal<=move.ordinal,
    action:move?.ordinal===t.ordinal?move.action:"keep"}))};
}

/** A teaching example on Standard's first three receipts, not a hint about
 * the next round. Replay both sides from #1, with the same reassigned notch.
 * Prefer a better final score over exaggerating a bonus by sacrificing a win. */
export function alternateFit(s:Stay, machine:Machine, part:Part):AlternateFit|undefined {
  if(s.room!==0||s.phase!=="rest"||s.spins.length!==3||s.machine.core!==machine.core)return;
  const old=s.machine.parts;
  if(old.length>1||old.includes(part)||machine.parts.length!==old.length+1||
     machine.parts[old.length]!==part||old.some((id,i)=>id!==machine.parts[i]))return;
  if(machine.meal!==s.machine.meal&&(part!=="supper"||s.rules!==10))return;

  let previous:Move=null;
  for(const [i,{ordinal,action,gear}] of s.spins.entries()){
    if(ordinal!==i+1||gear!==(previous===null))return;
    if(action!=="keep"){
      if(previous)return;
      previous={ordinal,action};
    }
  }
  const moves:Move[]=[null];
  for(const ordinal of [1,2,3]){
    for(const action of [0,1,2] as const)moves.push({ordinal,action});
    if(machine.core==="chapel")moves.push({ordinal,action:"chime"});
  }
  let best:AlternateFit|undefined;
  for(const move of moves){
    if(move?.ordinal===previous?.ordinal&&move?.action===previous?.action)continue;
    // Clear the original move even when it was a ring. roundFit checks a
    // hypothetical ring on *both* machines and carries all three settlements.
    const fit=roundFit(reassignNotch(s,move),machine);
    if(!fit||fit.to.total<=fit.from.total)continue;
    const {from,to}=fit;
    const delta=to.total-from.total;
    if(best&&(to.total<best.toTotal||to.total===best.toTotal&&delta<=best.delta))continue;
    const fired=to.tickets.find(t=>t.effects.some(e=>e.source===part));
    if(!fired)continue;
    const gains=to.tickets.map((t,i)=>t.payout-from.tickets[i]!.payout);
    best={previous,move,fromTotal:from.total,toTotal:to.total,delta,
      firedAt:fired.ordinal,gainAt:gains.indexOf(Math.max(...gains))+1};
  }
  return best;
}
