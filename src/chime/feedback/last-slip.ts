import { canRing, cleared, roomAt, step, type Stay } from "../campaign";
import type { Action } from "../types";

/** Would keeping this visible last slip save a room the proposed move loses?
 * Compare both bills with the ordinary command rules (including top-ups).
 * A rejected move leaves the ticket open and must not trigger a warning. */
export function savesRoom(s:Stay,action:Action):boolean {
  if(action==="keep"||s.phase!=="choose"||!s.pending||!s.gear||
    s.spins.length+1!==roomAt(s).tickets)return false;
  const moved=step(s,{type:"collect",action});
  return moved.phase==="bill"&&!cleared(moved)&&cleared(step(s,{type:"collect",action:"keep"}));
}

// Ring disappears behind Cancel while a reel is selected. On the last
// ticket a failed hold can hide a legal bell that would save the room.
// Check the full commission, not just the reward printed on Ring.
export function bellFinish(s:Stay,action:Action):boolean {
  if(action==="chime"||s.phase!=="choose"||s.spins.length+1!==roomAt(s).tickets||!canRing(s))return false;
  const held=step(s,{type:"collect",action:"keep"});
  if(held.phase!=="bill"||cleared(held))return false;
  if(action!=="keep"){
    const moved=step(s,{type:"collect",action});
    if(moved.phase!=="bill"||cleared(moved))return false;
  }
  const rang=step(s,{type:"collect",action:"chime"});
  return rang.phase==="bill"&&cleared(rang);
}
