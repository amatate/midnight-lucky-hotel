import {useCallback, useEffect, useRef} from "react";
import {playSfx, unlockAudio} from "@/presentation/audio";
import {playCoreCue} from "./cue";
import type {Core} from "../types";
import type {Print} from "../campaign";

// One trigger at the command boundary. No audio on restore, preview or rerender.
export function usePrizeSound(){
  const stop=useRef<(()=>void)|undefined>(undefined);
  useEffect(()=>{
    function hush(){ stop.current?.();stop.current=undefined; }
    document.addEventListener("visibilitychange",hush);
    return ()=>{hush();document.removeEventListener("visibilitychange",hush)};
  },[]);
  return useCallback((spin:Print,core:Core,bet:number,rollingAgain=false)=>{
    if(document.hidden)return;
    unlockAudio();
    stop.current?.();
    const fired=spin.effects.some(e=>e.source===core);
    stop.current=playCoreCue(core,spin.effects);
    if(!fired&&typeof spin.action==="number")playSfx("hold");
    if(spin.payout>=bet*4)playSfx("big-win");
    else if(!rollingAgain&&spin.payout>bet)playSfx("win");
    else if(!fired&&spin.payout)playSfx("coin");
    else if(!fired&&!rollingAgain&&spin.action==="keep")playSfx("ui");
  },[]);
}
