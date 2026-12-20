import { playSfx } from "@/presentation/audio";
import { CHIME_STOPS } from "../ChimeDrums";

// The ticket is already drawn and journaled. If the player switches apps,
// finish this reveal on return without replaying missed stops or drawing again.
export function scheduleReveal(ms:number, soundStops:boolean, finish:(resumed:boolean)=>void) {
  const timers:number[]=[];
  let finished=false;
  function cancel(){
    timers.splice(0).forEach(id=>window.clearTimeout(id));
    document.removeEventListener("visibilitychange",visibility);
  }
  function complete(resumed=false){
    if(document.hidden||finished)return;
    finished=true;
    cancel();
    finish(resumed);
  }
  function visibility(){
    if(document.hidden)timers.splice(0).forEach(id=>window.clearTimeout(id));
    else complete(true);
  }
  document.addEventListener("visibilitychange",visibility);
  if(!document.hidden){
    if(soundStops)CHIME_STOPS.forEach((at,i)=>timers.push(window.setTimeout(()=>{
      if(!document.hidden)playSfx("stop",.95+i*.04);
    },at-100)));
    timers.push(window.setTimeout(complete,ms));
  }
  return cancel;
}
