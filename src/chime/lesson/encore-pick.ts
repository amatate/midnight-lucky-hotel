import { CORES, lampActive, met, pair, total, type Stay } from "../campaign";
import type { Core } from "../types";
import { encore, variations, type Encore } from "./encore";

export const notch = (take:Encore) => take.tickets.findIndex(t=>t.action!=="keep");

// The notch must cause the signature event on this ticket. Paying for a
// natural weld or an existing recycle is not a solution to the puzzle.
export function solves(take:Encore, held:Encore):boolean {
  const at=notch(take);
  if(at<0 || take.core!==held.core)return false;
  const ticket=take.tickets[at]!;
  const fired=ticket.effects.find(e=>e.source===take.core);
  if(!fired)return false;
  const before=held.tickets[at]!.effects.find(e=>e.source===take.core);
  switch(take.core){
    case "security": return fired.amount>0 && !before?.amount;
    // Once the welds are full, a bell line pays wages instead of making a
    // Wild. A nudge that replaces those wages with a spot weld still counts.
    case "repair": return (!before || before.amount>0) && !!fired.cells?.length && fired.amount===0;
    case "kitchen": return !before;
    case "chapel": return ticket.action==="chime" && fired.amount>0;
  }
}

// A bell press isn't legal on another core. State explicitly that the other
// machine holds on that ticket rather than treating this as a nudge.
export function sameGesture(s:Stay,take:Encore,core:Core) {
  const at=notch(take);
  const move=take.tickets[at]?.action;
  return at<0 || move==="chime" && core!=="chapel"
    ? encore(s,core) : encore(s,core,at,move);
}

// Prefer an example where spending the notch *causes* the missing pair.
// Read the old slip's lamp, never the setting for the upcoming round.
function teachesPair(take:Encore, held:Encore) {
  const at=notch(take);
  return at>=0 && pair(take.tickets[at]!) && !pair(held.tickets[at]!);
}
const needsVine=(s:Stay)=>lampActive(s)&&!met(s,1);
export function gardenTake(s:Stay,take:Encore,held=needsVine(s)?encore(s,take.core):undefined){
  return needsVine(s)&&!!held&&teachesPair(take,held);
}

export function demonstration(s:Stay, core:Core):Encore|undefined {
  const takes=variations(s,core);
  const held=takes[0];
  if(!held)return;
  const ranked=takes.filter(take=>solves(take,held)).sort((a,b)=>b.total-a.total);
  // At the first workshop a big nudge can hide what the guest actually adds.
  // Compare against the core on the slips, even after a swap at this break.
  if(s.room===0&&s.retry===null&&s.spins.length===3){
    const original=s.spins[0]!.before.core, banked=total(s);
    return ranked.find(t=>t.total>banked&&t.total>(sameGesture(s,t,original)?.total??Infinity))??ranked[0];
  }
  return (needsVine(s)?ranked.find(take=>teachesPair(take,held)):undefined)??ranked[0];
}

export function recommend(s:Stay):Encore|undefined {
  if(s.phase!=="rest"||!s.spins.length)return;
  const original=s.spins.at(-1)!.before.core;
  const available=CORES.filter(c=>c!==original).map(c=>demonstration(s,c)).filter(t=>t!==undefined);
  const examples=available.filter(t=>gardenTake(s,t));
  const options=examples.length?examples:available;
  // An invitation is not a promise. Prefer a demonstration that beats both
  // comparisons, then a gain from the core itself, then a useful trade-off.
  const banked=s.spins.slice(-3).reduce((sum,t)=>sum+t.payout,0);
  const better=options.filter(t=>t.total>(sameGesture(s,t,original)?.total??Infinity));
  const uplift=better.filter(t=>t.total>banked);
  const recovered=options.filter(t=>t.total>banked);
  const pool=[uplift,better,recovered,options].find(p=>p.length)??[];
  return pool.length ? pool[(s.seed+s.room+Math.floor(s.spins.length/3))%pool.length] : undefined;
}
