import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const LIGHT_DRUM_KEY="midnight-lucky-hotel.chime.lightweight";
function preferred(){
  try{return localStorage.getItem(LIGHT_DRUM_KEY)==="1"}catch{return false}
}

// Measure sustained pressure during motion only. No device fingerprint, frame
// arrays, per-frame React updates, timers on the idle screen or network calls.
export function frameProbe(){
  let last:number|undefined, elapsed=0, missed=0, frames=0;
  return (now:number)=>{
    const dt=last===undefined?0:now-last;
    last=now;
    if(dt<=0)return false;
    frames++;
    // Cap isolated scheduling hiccups; 30 Hz panels are a supported target.
    elapsed+=Math.min(dt,100);
    if(dt>=39)missed++;
    return elapsed>=450 && missed>=5 && missed*3>=frames && elapsed>frames*36;
  };
}

export function watchSpin(mark:()=>void) {
  if(document.hidden||!window.requestAnimationFrame)return;
  const sample=frameProbe();
  let id=0, closed=false;
  function stop(){
    closed=true;
    cancelAnimationFrame(id);
    document.removeEventListener("visibilitychange",stop);
    window.removeEventListener("pagehide",stop);
  }
  function tick(now:number){
    if(closed||document.hidden)return;
    if(sample(now)){stop();mark();}
    else id=requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange",stop);
  window.addEventListener("pagehide",stop);
  id=requestAnimationFrame(tick);
  return stop;
}

export function useDrumBudget(rolling:boolean,reduced:boolean){
  const [manual,setManual]=useState(preferred);
  const [automatic,auto]=useState(false);
  const slow=useRef(false);
  const lightweight=manual||automatic;
  const flag=useCallback(()=>{slow.current=true},[]);
  useEffect(()=>{
    if(rolling&&!reduced&&!lightweight)return watchSpin(flag);
  },[rolling,reduced,lightweight,flag]);
  // A downgrade never swaps a moving drum for a paper strip mid-reveal.
  useLayoutEffect(()=>{
    if(!rolling&&slow.current){slow.current=false;auto(true)}
  },[rolling]);
  function select(on:boolean){
    slow.current=false;
    auto(false);
    setManual(on);
    try{localStorage.setItem(LIGHT_DRUM_KEY,on?"1":"0")}catch{/* this visit only */}
  }
  return {lightweight,automatic,select};
}
