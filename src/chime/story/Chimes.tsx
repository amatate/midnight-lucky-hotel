/** @jsxImportSource react */
import { useEffect, useRef, useState } from "react";
import { playMechanicalBed } from "@/presentation/audio";
import { scoreKey } from "../keepsakes/melody";
import type { KeyCard, Task } from "../campaign";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";

const BEAT = 300;
const DESK_BELL = BEAT * 12 + 280;

// Each seal sings the first stop of its three reels. A loan has no print,
// so let the Royal key answer instead. Old albums get the house arpeggio.
export function windowNotes(live?:readonly KeyCard[], selected?:readonly Task[]) {
  const royal = live?.find(k=>k.room===6);
  if (!royal || selected?.length!==2) return Array.from({length:12},(_,i)=>[67,64,62,55][i%4]!);
  const phrase=(key:KeyCard, indices:number[])=>{
    const {notes}=scoreKey(key);
    return indices.map(i=>{
      const midi=notes[i]!.midi;
      return midi>74 ? midi-12 : midi;
    });
  };
  return [...selected.flatMap(id=>phrase(live?.find(k=>k.room===id)??royal,[0,3,6])),
    ...phrase(royal,[1,2,4,5,7,8])];
}

export function renderChimes(notes=windowNotes()) {
  const track = new Float32Array(Math.ceil((DESK_BELL / 1000 + 1.4) * SAMPLE_RATE));
  for (let n = 0; n <= 12; n++) {
    const desk = n === 12;
    const start = Math.round((desk ? DESK_BELL : n * BEAT) * SAMPLE_RATE / 1000);
    const pitch = desk ? 1174.66 : 440 * 2 ** ((notes[n]! - 69) / 12);
    const duration = desk ? 1.35 : .85;
    for (let i = 0; i < duration * SAMPLE_RATE; i++) {
      const t = i / SAMPLE_RATE;
      const phase = 2 * Math.PI * pitch * t;
      const note = Math.sin(phase) + .28 * Math.sin(phase * 2.74) + .13 * Math.sin(phase * 4.03);
      const volume = (desk ? .29 : .18) * Math.min(1, t * 250) * Math.exp(-6 * t / duration);
      track[start + i] = track[start + i]! + note * volume;
    }
  }
  return track;
}

function lowBell(){
  const layer=new Float32Array(Math.ceil(1.32 * SAMPLE_RATE));
  for(let i=0;i<layer.length;i++){
    const t=i/SAMPLE_RATE;
    layer[i]=.16 * Math.min(1,t*170)*Math.exp(-4.8*t)*
      (Math.sin(2*Math.PI*587.33*t)+.24*Math.sin(2*Math.PI*880*t));
  }
  return layer;
}

type ChimeProps={
  english:boolean; onPlaying:(playing:boolean)=>void; reduced?:boolean;
  live?:readonly KeyCard[]|undefined; selected?:readonly Task[];
};

export function Chimes({english, onPlaying, reduced, live, selected}: ChimeProps) {
  const [take,setTake]=useState(0);
  const [phase,setPhase]=useState<"ready"|"armed"|"solo"|"duet"|"paused">("ready");
  const joined=useRef(false);
  // Freeze the arrangement for one visit. Reader progress and a re-render
  // of the parent must not restart this performance.
  const [notes]=useState(()=>windowNotes(live,selected));
  useEffect(()=>{
    joined.current=false;
    setPhase("ready");
    onPlaying(true);
    let disposed=false;
    const stop=playMechanicalBed(renderChimes(notes));
    let stopLayer:(()=>void)|undefined;
    const desk=window.setTimeout(()=>{
      setPhase(joined.current?"duet":"solo");
      if(joined.current)stopLayer=playMechanicalBed(lowBell());
    }, DESK_BELL);
    const finish=window.setTimeout(()=>{cancel();onPlaying(false);}, DESK_BELL+1400);
    function cancel(){
      if(disposed)return;
      disposed=true;
      window.clearTimeout(desk);
      window.clearTimeout(finish);
      stopLayer?.();
      stop();
    }
    const pause=()=>{
      if(disposed)return;
      cancel();
      setPhase("paused");
      onPlaying(false);
    };
    const hidden=()=>{if(document.hidden)pause();};
    document.addEventListener("visibilitychange",hidden);
    window.addEventListener("pagehide",pause);
    hidden();
    return ()=>{
      document.removeEventListener("visibilitychange",hidden);
      window.removeEventListener("pagehide",pause);
      cancel();
    };
  },[take,onPlaying,notes]);
  const t=(zh:string,en:string)=>english?en:zh;
  return <>
    <div key={take} className="cs-choir" data-quiet={reduced||phase==="paused"}>
      <div className="cs-windows" role="img" aria-label={t("钟楼的十二扇窗","Twelve windows in the clock tower")}>
        {notes.map((_,n)=><span key={n} style={{animationDelay:n*BEAT+"ms"}}/>)}
      </div>
      <button className="cs-desk-bell" data-phase={phase} data-own-sound="" type="button"
        disabled={phase!=="ready"} onClick={()=>{joined.current=true;setPhase("armed");}}>
        <img src={import.meta.env.BASE_URL+"art/reels/bell-v2.webp"} alt=""/>
        <span aria-live="polite">{phase==="armed"?t("等最后一拍","On the last beat"):
          phase==="duet"?t("客人和澪","You & Mio"):phase==="solo"?t("澪","Mio"):
          phase==="paused"?t("已暂停","Paused"):t("一起按铃","Join Mio")}</span>
      </button>
    </div>
    <button type="button" data-own-sound="" onClick={()=>setTake(n=>n+1)}>{t("重听钟声","Hear again")}</button>
  </>;
}
