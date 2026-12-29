/** @jsxImportSource react */
import { useMemo, useState, type ReactNode } from "react";
import type { Audition } from "./audition";
import { duoActors as actors, qualifies } from "../duo/duo";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { NotchBoard } from "./NotchBoard";
import { offers, type Stay } from "../campaign";
import { meter, partWarning, title, translateFor, type T } from "../copy";
import { GardenLights } from "../feedback/GardenLights";
import { art } from "../feedback/DeviceArt";

import { Portrait } from "../story/Portrait";
import type { Action, Core } from "../types";
import { type Encore, variations } from "./encore";
import { describeTake, invite } from "./encore-lines";
import { gardenTake, notch, sameGesture, solves } from "./encore-pick";
import "./weld-challenge.css";
import "./encore.css";

function trick(core:Core,t:T){
  switch(core){
    case "repair":return t("焊百搭","Weld");
    case "security":return t("收废料","Salvage");
    case "chapel":return t("敲钟","Ring");
    case "kitchen":return t("熬果酱","Jam");
  }
}
function task(core:Core,t:T){
  switch(core){
    case "security":return t("拨一下，帮原本凑不齐的废料配成对。","Nudge to salvage a pair you’d otherwise miss.");
    case "repair":return t("拨出一颗原来焊不到的百搭","Nudge to weld a new Wild.");
    case "chapel":return t("把齿留给有 7 的那一盘，敲响钟","Save your notch. Ring on a 7.");
    case "kitchen":return t("拨出一条原来没有的水果线","Nudge a fruitless spin into a fruit win.");
  }
}

function dare(core:Core,t:T){
  switch(core){
    case "security":return t("看好啦，拆废料也能点亮双灯。","Watch me light both with scrap.");
    case "repair":return t("借我一颗铃，我把两盏灯焊亮！","One bell. I’ll weld both lights on!");
    case "kitchen":return t("两盏灯，一勺果酱。想尝尝吗？","Two lights, one spoon of jam. A taste?");
    case "chapel":return t("这三盘里，有一声钟能点亮双灯。","One bell can light both. Hear it?");
  }
}

export function EncoreInvitation({s,t,open,undo,fixed,answer,practice}:{
  practice:boolean;
  s:Stay; t:T; open:()=>void; undo:(core:Core)=>void; fixed:()=>void; answer:Encore|undefined;
}){
  const core=s.machine.core;
  const original=s.spins.at(-1)?.before.core;
  if(original&&original!==core){
    return <section className="cex-fit" aria-live="polite">
      {art(core)}<div><b>{title(t,core)} · {meter(t,s.machine)}</b>
        <span>{invite(core,t).tip}</span></div>
      <button className="cex-undo" onClick={()=>undo(original)}>
        {t("换回","Refit ")}{title(t,original)}
      </button>
    </section>;
  }
  if(!answer)return <button onClick={fixed}>{title(t,core)} · {t("用同一盘试四枚机芯","Compare four cores")} ›</button>;
  const guest=invite(answer.core,t);
  if(s.room===0)return <button type="button" className="cex-invite" data-core={answer.core} onClick={open} aria-haspopup="dialog">
    <Portrait actor={actors[answer.core]} expression={1} id="arrival" english={t("","en")==="en"}/>
    <span><b>{guest.name} · {trick(answer.core,t)}</b>
      {practice?t("试练习票","Practice"):t("试刚才三盘","Try your slips")} ›</span>
  </button>;
  return <button className="cex-invite" data-core={answer.core} onClick={open}>
    {art(answer.core)}<span><b>{guest.name} · {title(t,answer.core)}</b>
      <span>{gardenTake(s,answer)?dare(answer.core,t):guest.line}</span></span><strong>{t("试一齿","Try it")} ›</strong>
  </button>;
}

function actionName(move:Action,t:T){
  return move==="chime"?t("敲钟","Ring"):move==="keep"?t("留","Hold"):
    [t("拨左","Left"),t("拨中","Middle"),t("拨右","Right")][move];
}

type Props={
  s:Stay; english:boolean; reduce:boolean; answer:Encore;
  onFit:((core:Core)=>void)|undefined; onBack:()=>void;
};

export function EncoreRoom({guests,...props}:Props&{guests:Audition[]}){
  const t=translateFor(props.english);
  const [selected,choose]=useState(props.answer.core);
  const guest=guests.find(g=>g.answer.core===selected);
  if(!guest)return <Rehearsal {...props} round={props.s}/>;
  return <Rehearsal key={selected} {...props} answer={guest.answer} round={guest.round}>
    <div role="group" className="cex-guests" aria-label={t("选择试演搭档","Try a partner")}>
      {guests.map(({answer:{core}})=><button key={core} type="button" aria-pressed={core===selected}
        onClick={()=>{choose(core);unlockAudio();playSfx("ui");}}>
        <Portrait actor={actors[core]} expression={core===selected?1:0} id="arrival" english={props.english}/>
        <span>{invite(core,t).name}<small>{trick(core,t)}</small></span>
      </button>)}
    </div>
  </Rehearsal>;
}

function Rehearsal({s,round,answer,english,reduce,onFit,onBack,children}:Props&{round:Stay;children?:ReactNode}){
  const t=translateFor(english);
  const {core}=answer;
  const guest=invite(core,t);
  const practice=round!==s;
  const choices=useMemo(()=>variations(round,core),[round,core]);
  const held=choices[0]!;
  const [index,focus]=useState(0);
  const [pick,select]=useState<Encore>(held);
  const [shown,reveal]=useState(false);
  const ticket=pick.tickets[index]!;
  const original=ticket.before;
  const at=notch(pick);
  const target=gardenTake(s,answer,held);
  const success=(take:Encore)=>solves(take,held)&&(!target||gardenTake(s,take,held));
  const won=success(pick);
  const signedButSame=at>=0&&!solves(pick,held)&&qualifies(pick.tickets[at]!);
  const already=signedButSame?(core==="repair"
    ?t("这盘本来就焊得上。再找一盘。","Already welded. Try a different slip.")
    :t("这盘本来就能回收。再找一盘。","Already salvaged. Try another slip.")):null;
  const real=round.spins.slice(-3);
  const actual=real.reduce((n,ticket)=>n+ticket.payout,0);
  const comparison=sameGesture(round,pick,s.machine.core)!;
  const proposed={...s.machine,core};
  const lost=proposed.parts.filter(p=>partWarning(proposed,p,t)&&!partWarning(s.machine,p,t));
  const suggested=offers({...s,machine:proposed});
  const ring=choices.find(c=>c.tickets[index]?.action==="chime");
  const ringing=pick.tickets[at]?.action==="chime";
  const diff=pick.total-actual;
  const result=practice?t("练习 "+pick.total+" 分","Practice "+pick.total):
    diff===0?t("和实收一样","Tied banked"):diff>0?t("比实收多 ","Above banked by ")+diff:t("比实收少 ","Below banked by ")+(-diff);
  const readyToRing=core==="chapel"&&!ring&&original.omen<2&&
    (pick.tickets[index+1]?.before??pick.after).omen===2;
  const cue=core!=="chapel"?t("选一盘，拨一次","Pick a slip. Spend one notch."):
    ring?t("有 7，点敲钟","A 7! Tap Ring."):
    readyToRing?t("盘后才满，下一盘等 7","Full after this spin. Wait for 7."):
    original.omen===2?t("钟满了，另找有 7 的一盘","Charged. Find a slip with a 7."):
    t("先别拨，点另一张票看钟声","Save the notch. Check the other slips.");
  function apply(take:Encore,demo=false){
    if(demo)focus(notch(take));
    reveal(demo);
    select(take);
    unlockAudio();
    playSfx(!won&&success(take)?"upgrade":"hold");
  }
  function test(move:Action){
    const variation=choices.find(c=>c.tickets[index]?.action===move);
    if(variation)apply(variation);
  }


  return <section className="weld-lesson cex-stage" data-core={core} data-won={won} data-own-sound="">
    {children}
    {children?<div className="cex-scene"><b>{practice?t("前台练习票","House slips"):t("你的旧票","Your slips")}</b>
      {" "}{task(core,t)}</div>:<div className="cex-voice">
      <Portrait actor={actors[core]} expression={won?2:0} id="arrival" english={english}/>
      <div><b>{guest.name} · {title(t,core)}</b><span>{task(core,t)}{target?t("，同时点亮双灯"," Light both on that spin."):""}</span></div>
    </div>}
    <div className="cex-tabs" role="group" aria-label={t("选择一张小票","Select a slip")}>
      {pick.tickets.map((spin,i)=><button type="button" key={i} aria-pressed={index===i}
        data-spent={i===at} onClick={()=>{focus(i);unlockAudio();playSfx("ui")}}>
        #{spin.ordinal} <b>+{spin.payout}</b>
        <span>{actionName(spin.action,t)} · {meter(t, pick.tickets[i+1]?.before??pick.after)}</span>
      </button>)}
    </div>
    {ticket.lamp&&<GardenLights lamp={ticket.lamp} t={t} effects={ticket.effects}
      heading={"#"+ticket.ordinal+t(" · 试灯"," · Trial")}/>}
    <NotchBoard ticket={ticket} untouched={held.tickets[index]!} core={core} english={english} reduce={reduce} test={test}/>
    <div className="cex-pedal">
      <button type="button" disabled={at<0} onClick={()=>apply(held)}>{t("收回齿","Reset notch")}</button>
      {core==="chapel"&&<button type="button" disabled={!ring} aria-pressed={ticket.action==="chime"}
        onClick={()=>ring&&apply(ring)}>{t("敲钟","Ring")}</button>}
      <button type="button" className="cex-show" onClick={()=>apply(answer,true)}>{t("看她的解法","Show me")}</button>
    </div>

    <div className="cex-note" role="status" data-loss={won&&diff<0}>
      <b>{won?(shown?t("她的解法","Her take"):t("你做到了","Solved"))+" · #"+pick.tickets[at]!.ordinal+" · "+result:
        at<0?cue:already??(target&&solves(pick,held)?t("机芯触发了，再找能同亮的一盘","Core fired. Can you light both?"):
          core==="chapel"?t("收回齿，留给钟满又有 7 的一盘","Reset. Ring on a 7 with full charge."):
          t("换一盘拨，齿会跟过去","Try another slip to move the notch."))}</b>
      <span>#{ticket.ordinal} · {describeTake(ticket,t)}</span>
    </div>
    <div className="cex-totals">
      <div>{practice?t("练习原分","House score"):t("实收","Banked")}<b>{actual}</b></div>
      <div>{title(t,s.machine.core)} · {ringing?t("全留","Hold"):t("同手法","Same move")}<b>{comparison.total}</b></div>
      <div>{t("三盘试分","Trial total")}<b>{pick.total}</b></div>
    </div>
    <div className="cex-refit">
      <div>{art(core)}<span>{t("换上后","If fitted")} · {meter(t,proposed)}<small>{guest.tip}</small></span></div>
      <small>{t("换芯后可选：","Offers: ")}{suggested.map(p=>title(t,p)).join(" · ")}</small>
      {!!lost.length&&<small className="c-warn">{t("暂时停用：","Goes idle: ")}{lost.map(p=>title(t,p)).join(" · ")}</small>}
    </div>
    <div className="wl-controls">
      <button type="button" onClick={onBack}>{t("不换，回工房","Keep mine")}</button>
      {onFit&&<button type="button" className="cex-equip wl-swap" onClick={()=>onFit(core)}>
        {t("换上","Fit ")}{title(t,core)}
      </button>}
    </div>
  </section>;
}
