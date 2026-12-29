/** @jsxImportSource react */
import { begin, CORES, ROOMS, type Entry, type KeyCard } from "../campaign";
import { title, translateFor, type T } from "../copy";
import { lineup, voiceOf } from "../keepsakes/band";
import { Portrait } from "../story/Portrait";
import type { Core } from "../types";
import { duoActors, duoName } from "./duo";
import "./check-in.css";

interface Props {
  english:boolean;
  core:Core;
  stage:number;
  song:readonly KeyCard[];
  pick:(core:Core)=>void;
  practice:()=>void;
  start:(entry:Entry)=>void;
}

function firstMove(core:Core,t:T){
  switch(core){
    case "kitchen":return t("樱桃或柠檬连线？别拨齿，直接收下。","Cherry or lemon line? Bank it without nudging.");
    case "security":return t("试拨一列，拨完还留空白，就够两份废料。","Preview a nudge. One blank left plus the nudge makes two scraps.");
    case "repair":return t("试拨一列，把铃铛从底下拨进来，焊成百搭。","Preview a reel. Nudge a bell in at the bottom to weld a Wild.");
    case "chapel":return t("空盘蓄钟。留一齿，蓄满两格见 7 就敲钟。","Miss to charge. Save a notch. At two charges, ring on a 7.");
  }
}

// A draft only. The caller owns the selected core and commits it on a room tap.
export function CheckIn({english,core,stage,song,pick,practice,start}:Props){
  const t=translateFor(english);
  const band=lineup(song);
  const voices=new Set(band.map(card=>voiceOf(card.spin)));
  return <div className="ci-check-in" lang={english?"en":"zh-CN"}>
    <div className="ci-heading">
      <strong>{t("挑下次搭档","Next partner")}</strong>
      <span>{t("房卡乐队","Key band")} {band.length}/{CORES.length}</span>
    </div>
    <div className="ci-roster" role="group" aria-label={t("选择下次搭档","Choose your next partner")}>
      {CORES.map(id=>{
        const selected=id===core, heard=voices.has(id);
        return <button type="button" key={id} data-core={id} data-heard={heard} aria-pressed={selected}
          onClick={()=>pick(id)}>
          <Portrait actor={duoActors[id]} id="arrival" expression={selected?1:0} english={english}/>
          <b>{duoName(id,t)}</b>
          <small>{heard?t("已入队","In band"):t("待加入","Open")}</small>
        </button>;
      })}
    </div>
    <div className="ci-cue" aria-live="polite" aria-atomic="true">
      <b>{duoName(core,t)}{t("：",": ")}</b>{firstMove(core,t)}
      <small>{t("印下这盘，选入合奏就能入队。","Print that spin and use it in your song.")}</small>
    </div>
    <button className="ci-practice" type="button" onClick={practice}>
      <span>{t("下次机芯：","Next core: ")}{title(t,core)}</span>
      <b>{t("先练习","Practice")} <i aria-hidden="true">›</i></b>
    </button>
    <p className="ci-notice">{t("点房间才重开：机台、旅费和本晚签名重置，房卡和故事保留。",
      "Pick a room to reset this stay, machine, bag and signatures. Keys and story stay.")}
      {stage>=2&&t("短住不继承旧配件。"," Short stay: presets, not your old parts.")}</p>
    <div className="ci-rooms" role="group" aria-label={t("选择起点，重新入住","Choose a room to check in")}>
      {([0,2,4] as const).filter(entry=>entry<=stage).map(entry=>{
        const room=ROOMS[entry];
        const count=ROOMS.length-entry;
        // Read the preset from the pure campaign initializer, never the current cabinet.
        const {parts}=begin(0,core,entry).machine;
        return <button key={entry} type="button" onClick={()=>start(entry)}>
          <strong>{entry===0?t("从标准房开始","Start at Standard"):t("短住 · ","Short stay · ")+t(room.zh,room.en)}</strong>
          <span>{count}{t(" 间"," rooms")} <i aria-hidden="true">›</i></span>
          <small>{parts.length?parts.map(id=>title(t,id)).join(" · "):t("从零改装 · 无预装配件","Build from scratch · No preset parts")}</small>
        </button>;
      })}
    </div>
  </div>;
}
