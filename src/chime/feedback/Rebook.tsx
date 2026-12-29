/** @jsxImportSource react */
import { useState } from "react";
import { CORES, roomAt, total, type Stay } from "../campaign";
import { meter, partWarning, title, type T } from "../copy";
import { duoName } from "../duo/duo";
import { firstPull } from "../lesson/encore-lines";
import type { Core, Part } from "../types";
import { art } from "./DeviceArt";
import { rebooking } from "./rebooking";
import "./rebook.css";

export function CoreRack({core,t,pick}:{core:Core;t:T;pick:(id:Core)=>void}){
  return <div role="group" className="rb-rack" aria-label={t("改签机芯","Rebooking core")}>
    {CORES.map(id=><button type="button" key={id} aria-pressed={id===core} onClick={()=>{if(id!==core)pick(id)}}>
      {art(id)}{id==="kitchen"?t("厨房","Kitchen"):title(t,id)}
    </button>)}
  </div>;
}

const itemList=(ids:readonly Part[],t:T)=>ids.map(id=>title(t,id)).join(t("、",", "));

export function IdleParts({s,t}:{s:Stay;t:T}){
  const idle=s.machine.parts.filter(id=>partWarning(s.machine,id,t));
  return idle.length?<small className="rb-alert">{t("暂不生效：","Inactive: ")}{itemList(idle,t)}</small>:null;
}

export function Rebook({s,t,initial,back,confirm,fromTrial=false,unsigned}:{
  unsigned:readonly Core[];
  s:Stay;t:T;initial:Core;back:()=>void;confirm:(core:Core)=>void;fromTrial?:boolean;
}){
  const [core,pick]=useState(initial);
  const reset=rebooking(s);
  if(!reset)return null;
  const {next,returned,restored,resetStrip}=reset;
  const m={...next.machine,core};
  const room=roomAt(s);
  return <section className="rb-check">
    <div className="rb-paper">
      <header><b>{t("改签 · ","Rebook with ")}{title(t,core)}</b><span>{t(room.zh,room.en)}</span></header>
      <p>{total(s)?t("本房 ","Room ")+total(s)+" → 0":t("本房重开","Restart room")} · {s.bag!==next.bag?
        t("旅费 ","Bag ")+s.bag+" → "+next.bag:t("保留旅费 ","Keep bag: ")+s.bag}</p>
      {!!returned.length&&<p className="rb-return">{t("交回：","Return: ")}{itemList(returned,t)}</p>}
      {!!restored.length&&<p>{t("找回：","Restored: ")}{itemList(restored,t)}</p>}
      {!!m.parts.length&&<p>{t("装回：","Equipped: ")}{itemList(m.parts,t)}</p>}
      {!!next.bench.length&&<p>{t("备件：","Spares: ")}{itemList(next.bench,t)}</p>}
      {resetStrip&&<p className="rb-return">{t("轮带和焊点退回入房时。","Strips and welds reset to room entry.")}</p>}
      {unsigned.length>0&&<p className="rb-return">{t("撤回本房签名：","Signatures lost: ")}
        {unsigned.map(id=>duoName(id,t)).join(t("、",", "))}</p>}
    </div>
    <CoreRack core={core} t={t} pick={pick}/>
    <div aria-live="polite" className="rb-voice">
      <b>{meter(t,m)}</b> · {firstPull(m,t)}
      <IdleParts s={{...next,machine:m}} t={t}/>
    </div>
    <p>{t("用掉本次入住唯一的改签。重发 "+room.tickets+" 张新券，免费改装一次。已领房卡保留。",
      "Use your only rebooking for "+room.tickets+" fresh tickets and one free refit. Keep your keys.")}</p>
    {fromTrial&&<small>{t("试算分数和操作不带入新房账。","Practice scores and moves don’t carry over.")}</small>}
    <div className="rb-actions">
      <button type="button" onClick={back}>{fromTrial?t("回去接着试","Back to practice"):t("先不改签","Go back")}</button>
      <button type="button" className="c-gold" onClick={()=>confirm(core)}>{t("确认改签","Confirm rebooking")}</button>
    </div>
  </section>;
}
