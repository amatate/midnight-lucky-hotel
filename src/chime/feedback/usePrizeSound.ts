import {useCallback, useEffect, useMemo, useRef} from "react";
import {playSfx, unlockAudio} from "@/presentation/audio";
import {playCoreCue} from "./cue";
import {playPartnerEncore} from "./partner-cue";
import {playPrizeChord} from "./prize-chord";
import {headliner, prizeTier} from "./prize-tiers";
import type {Core} from "../types";
import type {Print} from "../campaign";

// One trigger at the command boundary. No audio on restore, preview or rerender.
export function usePrizeSound(){
  const stop=useRef<(()=>void)|undefined>(undefined);
  const hush=useCallback(()=>{stop.current?.();stop.current=undefined},[]);
  useEffect(()=>{
    document.addEventListener("visibilitychange",hush);
    window.addEventListener("pagehide",hush);
    return ()=>{hush();document.removeEventListener("visibilitychange",hush);window.removeEventListener("pagehide",hush)};
  },[hush]);
  const play=useCallback((spin:Print,core:Core,bet:number,rollingAgain=false,signed=false,staged=false)=>{
    if(document.hidden)return;
    unlockAudio();
    hush();
    const fired=spin.effects.some(e=>e.source===core);
    const coreStop=playCoreCue(core,spin.effects);
    const encoreStop=signed?playPartnerEncore(core):undefined;
    const tier=staged?prizeTier(spin,bet):"ordinary";
    const phrase=headliner(tier)||tier==="chain"?tier:null;
    const chordStop=phrase?playPrizeChord(phrase):undefined;
    stop.current=()=>{coreStop?.();encoreStop?.();chordStop?.()};
    if(phrase)return;
    if(!fired&&typeof spin.action==="number")playSfx("hold");
    if(spin.payout>=bet*4)playSfx("big-win");
    else if(!rollingAgain&&spin.payout>bet)playSfx("win");
    else if(!fired&&spin.payout)playSfx("coin");
    else if(!fired&&!rollingAgain&&spin.action==="keep")playSfx("ui");
  },[hush]);
  return useMemo(()=>Object.assign(play,{stop:hush}),[play,hush]);
}
