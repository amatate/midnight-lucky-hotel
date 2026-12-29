/** @jsxImportSource react */
import { useLayoutEffect, useRef, useState } from "react";
import { CORES, ROOMS, type KeyCard, type Ticket } from "../campaign";
import { translateFor, type T } from "../copy";
import { duoActors, duoName, duoTask } from "../duo/duo";
import type { Core } from "../types";
import type { Choices } from "../story/script";
import { Portrait } from "../story/Portrait";
import { voiceOf, type arrange } from "./band";
import { renderBand } from "./bandMusic";
import { noteName, scoreKey } from "./melody";
import { usePlayer } from "./usePlayer";
import "./band.css";

const roomTitle=(room:number,t:T)=>t(ROOMS[room]!.zh,ROOMS[room]!.en);
const instruments: Record<Core,[string,string]>={
  kitchen:["玻璃瓶","Glass"],security:["废铁片","Iron"],repair:["焊铃","Silver"],chapel:["低钟","Bronze"]
};
type Plan=ReturnType<typeof arrange>;

interface Props {
  english:boolean;
  plan:Plan;
  sound:Choices["sound"];
  back:()=>void;
  inspect:(room:number, earlier?:boolean)=>void;
  invite?:((core:Core)=>void)|undefined;
}

export function BandStand({english,plan,sound,back,inspect,invite}:Props){
  const t=translateFor(english);
  const {band,changes}=plan;
  const first=changes[0];
  const seats=(core:Core)=>band.find(k=>voiceOf(k.spin)===core);
  const [focus,select]=useState(()=>CORES.find(c=>!seats(c))??voiceOf(band[0]!.spin)!);
  const {play,position,stop,quiet}=usePlayer(true,renderBand);
  // Playback follows the lead without changing the player's selection or
  // moving the stop button when a different musician takes over.
  const take=seats(focus);
  const lead=position?.card??band[0];
  const soloist=lead&&voiceOf(lead.spin);
  const full=band.length===4;
  const entrance=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{entrance.current?.focus();},[]);
  return <section className="ck-band" aria-label={t("房卡乐队","Key band")}>
    <div className="ck-bandleader">
      <button ref={entrance} type="button" onClick={back}>{t("‹ 房卡","‹ Keys")}</button>
      <b>{t("房卡乐队","Key band")} · {band.length}/4</b>
    </div>
    <div className="ck-footlights" role="group" aria-label={t("查看乐手","View players")}>
      {CORES.map(core=>{
        const key=seats(core);
        return <button type="button" key={core} aria-pressed={focus===core} data-here={!!key} data-core={core}
          data-playing={!!position&&soloist===core}
          onClick={()=>{stop();select(core);}}>
          <Portrait id="margin" actor={duoActors[core]} expression={key?2:0} english={english}/>
          <b>{duoName(core,t)}</b>
          <small>{key?"♪ 0"+(key.room+1):t("空位","Open")}</small>
        </button>;
      })}
    </div>
    <div className="ck-program" aria-live="polite">
      <b>{duoName(focus,t)} · {t(...instruments[focus])}</b>
      {take?<button type="button" onClick={()=>inspect(take.room)}>{roomTitle(take.room,t)} · #{take.spin.ordinal} ›</button>
        :<span>{duoTask(focus,t)}</span>}
    </div>
    {lead&&soloist&&<div className="ck-rehearse" data-own-sound="">
      <div className="ck-roll" aria-hidden="true">{scoreKey(lead).notes.map((n,i)=>
        <span key={i} data-note={i===position?.note} data-accent={n.accent}>{noteName(n.midi)}</span>)}</div>
      <button type="button" className="c-gold" onClick={()=>position?stop():play(band,true,sound)}>
        {position?t("■ 停止","■ Stop"):quiet?t("▶ 看演奏","▶ Follow score"):
          full?t("▶ 四人同台","▶ Play full band"):t("▶ 听排练","▶ Play rehearsal")}
        {" · "}{duoName(soloist,t)}
      </button>
    </div>}
    {first&&<button type="button" className="ck-plan" onClick={()=>inspect(first.room,first.earlier)}>
      <b>{changes.length>1?t("先保留","Keep "):t("可添","Add ")}{duoName(first.voice,t)}</b>
      <span>{t("查看","View ")}{roomTitle(first.room,t)} · {first.earlier?t("旧版","Older"):t("新版","Latest")} ›</span>
    </button>}
    {!take&&invite&&!changes.some(c=>c.voice===focus)&&
      <button type="button" onClick={()=>invite(focus)}>{t("下次请","Next stay with ")}{duoName(focus,t)}{t("领奏","")} ›</button>}
    <p>{full?t("澪：客人，包场费嘛……给我留张前排票，就算结清！","Mio: The room hire? Save me a front-row seat and we’ll call it even!") :
      t("每间房印一人的招牌动作，选入合奏。可以跨夜收集，同一人只演最低楼层的房卡。","Use a different player’s move per room. Keys carry over. Each plays their lowest floor.")}</p>
  </section>;
}

// A different take in the same room can replace the band's only copy of a part.
export function switchNote(song:readonly KeyCard[],candidate:KeyCard,t:T){
  const other=song.filter(k=>k.room!==candidate.room);
  const current=song.find(k=>k.room===candidate.room);
  if(!current)return null;
  const now=voiceOf(current.spin),next=voiceOf(candidate.spin);
  const sole=(core:Core)=>!other.some(c=>voiceOf(c.spin)===core);
  if(now===next)return null;
  const changes=[now&&sole(now)&&t("换下","Remove ")+duoName(now,t),next&&sole(next)&&t("加入","Add ")+duoName(next,t)].filter(Boolean);
  return changes.length?t("换版后：","If selected: ")+changes.join(" · "):null;
}

export function BandProof({t,song,room,tickets,index,pick}:{
  t:T; song:readonly KeyCard[]; room:number; tickets:readonly Ticket[]; index:number; pick:(i:number)=>void;
}){
  const present=new Set(song.map(c=>voiceOf(c.spin)));
  const options=new Map<Core,number>();
  tickets.forEach((ticket,i)=>{
    const voice=voiceOf(ticket);
    if(voice&&!present.has(voice)&&(!options.has(voice)||index===i))options.set(voice,i);
  });
  if(!options.size)return null;
  const current=song.find(k=>k.room===room);
  return <div className="ck-print-band" role="group" aria-label={t("房卡乐队 · 选印票","Key band · Pick a print")}>
    <span>{t("房卡乐队","Key band")}<small>{current?t("印好再选入合奏","Use take after printing"):
      t("选票不改房账","Same room total")}</small></span>
    {Array.from(options,([voice,i])=><button type="button" key={voice} aria-pressed={i===index} onClick={()=>pick(i)}>
      {i===index?"✓ ":"+"}{duoName(voice,t)} #{tickets[i]!.ordinal}
    </button>)}
  </div>;
}
