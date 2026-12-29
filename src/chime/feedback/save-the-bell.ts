import { allowance, canRing, deficit, lineCount, met, missingChance, preview, projectTicket,
  roomAt, steady, type Stay } from "../campaign";
import type { T } from "../copy";

// Protect the current fee and each commission independently: in Royal,
// losing one seal need not change whether the entire room is complete.
function losesProgress(s:Stay,held:Stay,moved:Stay){
  if(missingChance(held)||missingChance(moved))return true;
  if(deficit(moved)<=allowance(moved)&&deficit(held)>allowance(held))return true;
  const tasks=s.room===6?s.royal:[s.room];
  return tasks.some(task=>{
    if(met(moved,task)&&!met(held,task))return true;
    if(task===2)return lineCount(moved)>lineCount(held);
    if(task===3&&s.contract==="steady"&&!met(s,3))return steady(moved)>steady(held);
    if(task===4&&!met(s))return moved.spins.at(-1)!.payout>=roomAt(s).bet;
    return task===5&&!met(s);
  });
}

/** Explain a visible nudge/hold trade, never an unseen 7 or a future payout. */
export function saveTheBell(s:Stay,projection:Stay,t:T):string|null {
  if(s.machine.core!=="chapel"||s.phase!=="choose"||!s.pending||!s.gear||canRing(s))return null;
  const {bet,tickets}=roomAt(s);
  const slip=projection.spins.at(-1);
  if(projection.room!==s.room||projection.spins.length!==s.spins.length+1||
    projection.spins.length>=tickets||!slip||typeof slip.action!=="number"||
    slip.stops!==s.pending||slip.before!==s.machine)return null;

  const original=preview(s,"keep");
  const difference=slip.payout-original.payout;
  if(Math.abs(difference)>1.5*bet)return null;
  const held=projectTicket(s,"keep",original);
  const level=held.machine.omen;
  // At a break both options refill the notch. An already full bell gains
  // nothing then. With one ticket left a half charge cannot ring in time.
  const waiting=s.machine.omen===2&&held.gear&&!projection.gear;
  if(!waiting&&level<=projection.machine.omen)return null;
  if(level<2&&slip.ordinal>=tickets-1||losesProgress(s,held,projection))return null;

  const points=difference===0?t("同分","Same score"):difference>0?
    t("少 "+difference+" 分","−"+difference):t("多 "+(-difference)+" 分","+"+(-difference));
  return t("原盘","Keep ")+points+" · "+(waiting?t("留齿等 7","Save notch for 7"):
    level===2?t("蓄满钟","fill bell"):t("蓄钟 1/2","Bell 1/2"));
}
