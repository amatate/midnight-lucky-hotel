/** @jsxImportSource react */
import { useLayoutEffect, useRef, useState } from "react";
import { SymbolFace } from "@/app/components/SymbolFace";
import { SYMBOL_LABELS } from "@/app/labels";
import { BASE_REELS } from "@/content/base-machine";
import type { ReelIndex, StopSet } from "@/core/types";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { ChimeDrums } from "../ChimeDrums";
import { ROOMS } from "../campaign";
import { title, translateFor, type T } from "../copy";
import { winningLines } from "../feedback/ledger";
import { gridAt, score } from "../score";
import { Portrait } from "../story/Portrait";
import { newMachine, type Settlement } from "../types";

// Independent tickets on the original strips. The bottom symbol shown for
// each nudge is public information; neither a guest seed nor RNG is needed.
const boards: readonly StopSet[] = [[3,2,9], [2,2,9], [1,3,9]];
const columns = [0,1,2] as const;
const cores = ["security","repair"] as const;
type Core = typeof cores[number];
type Move = ReelIndex | "keep";
type Answers = Record<Core,Move | null>;
const empty: Answers = { security:null, repair:null };

function settle(stops:StopSet, core:Core, move:Move) {
  const m = newMachine(core, BASE_REELS);
  m.parts = core==="security" ? ["watchmaker","curtain"] : ["curtain"];
  return score(m, stops, move, ROOMS[0].bet, false, null, true, 10);
}
const lit = (spin:Settlement) => spin.effects.some(e => e.source==="curtain");
function note(t:T, core:Core, spin:Settlement) {
  if (core==="security") return spin.effects.some(e => e.source==="watchmaker")
    ? t("两份料回收，修表匠把空白补成了铃。","Two scraps! Watchmaker patched a blank with a bell.")
    : t("料不够两份，修表匠没动手。","No salvage. Watchmaker needs two scraps.");
  if (spin.machine.silver) return t("铃线焊出永久百搭，原来的线也算。","A bell line welded a lasting Wild. The original line still counts.");
  return spin.effects.some(e => e.source==="repair")
    ? t("没连出铃线，新拨入的铃只在这盘变百搭。","No bell line. The incoming bell is Wild for this spin only.")
    : t("既没连出铃线，也没拨进新铃。","No bell line or incoming bell to weld.");
}

interface Props { english:boolean; reduce:boolean; onBack:()=>void }

export function AkaneChallenge({english,reduce,onBack}:Props) {
  const t=translateFor(english);
  const [index,setIndex]=useState(0);
  const [core,setCore]=useState<Core>("security");
  const [answers,setAnswers]=useState(empty);
  const [proof,setProof]=useState<Record<Core,Settlement>|null>(null);
  const [first,setFirst]=useState<number[]>([]);
  const heading=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{heading.current?.focus();},[index]);
  const stops=boards[index]!;
  const choice=answers[core];
  const shown=proof?.[core];
  const other=core==="repair"?"security":"repair";
  const last=index===boards.length-1;
  const ready=answers.security!==null && answers.repair!==null;
  const solved=!!proof && cores.every(id=>lit(proof[id]));
  const label=(move:Move|null)=>move===null?"—":move==="keep"?t("不拨","Keep"):
    [t("拨左","Left"),t("拨中","Middle"),t("拨右","Right")][move]!;

  function choose(move:Move) {
    if(proof)return;
    unlockAudio();playSfx("hold");
    setAnswers({...answers,[core]:move});
    if(answers[other]===null)setCore(other);
  }
  function reveal() {
    const {security,repair}=answers;
    if(proof||security===null||repair===null)return;
    const both={security:settle(stops,"security",security),repair:settle(stops,"repair",repair)};
    const count=Number(lit(both.security))+Number(lit(both.repair));
    if(first.length===index)setFirst([...first,count]);
    unlockAudio();playSfx(count===2?"upgrade":"hold");
    setCore(!lit(both.repair)?"repair":"security");
    setProof(both);
  }
  function reset(next:number) {
    setAnswers(empty);setCore("security");setProof(null);setIndex(next);
    if(next===0&&index!==0)setFirst([]);
  }

  return <section className="weld-lesson clock-lesson ac-duel" data-engine={core} data-success={solved||undefined}>
    <div className="ac-head" ref={heading} tabIndex={-1}>
      <Portrait actor="akane" expression={solved?2:proof?1:0} id="rival" english={english}/>
      <div>
        <small>{t("赤音出题","Akane’s challenge")} · {index+1}/{boards.length} · {t("不耗券","Free play")}</small>
        <b>{solved?t("两盏谢幕灯！这页算你赢。","Both lit! This round is yours."):
          t("同一盘，两台机各连两线点亮谢幕灯。","Same board. Light Encore twice: two lines on each machine.")}</b>
      </div>
    </div>
    <div className="ac-tabs" role="group" aria-label={t("两台机的选择","Your two moves")}>
      {cores.map(id=><button key={id} type="button" aria-pressed={id===core} onClick={()=>setCore(id)}>
        {title(t,id)} · {label(answers[id])}
        {proof && <small>{lit(proof[id])?t("✓ 谢幕灯","✓ Encore"):t("未亮","Unlit")} · +{proof[id].payout}</small>}
      </button>)}
    </div>
    <div className="cc-gauge" aria-live="polite">
      <i className="cw-asset" aria-hidden="true"/>
      <div><b>{title(t,core)}{core==="security"?" + "+title(t,"watchmaker"):""}</b>
        {shown?note(t,core,shown):core==="security"?
          t("拨齿和空白各给一份料。凑两份，修表匠把空白补成铃。","A nudge and a blank give one scrap each. At two, patch a blank with a bell."):
          t("铃线焊一颗永久百搭。没铃线，拨进来的铃临时变百搭。","A bell line welds one Wild. Without a line, the incoming bell turns Wild for one spin.")}</div>
    </div>
    <div className="wl-board" data-own-sound>
      <ChimeDrums lightweight grid={shown?.grid??gridAt(BASE_REELS,stops)} strips={BASE_REELS} spinning={false}
        reducedMotion={reduce} highlighted={shown?.lines??[]} preview={shown&&typeof choice==="number"?choice:null}
        marked={shown?.effects.find(e=>e.source===(core==="security"?"watchmaker":"repair"))?.cells??[]}
        english={english} spinId={index} onColumn={proof?undefined:choose} onSwipe={proof?undefined:choose}/>
    </div>
    {shown?<div className="cc-note" role="status">
      <b>{winningLines(t,{...shown,ordinal:1,action:choice!})}</b>
      <span>{shown.effects.filter(e=>e.amount).map(e=>title(t,e.source)+" "+e.amount).join(" + ")||t("没得分","No payout")} = {shown.payout}</span>
      <small>{t("点机名对照","Tap a machine to compare")} · {t("首答","First try")} {first.reduce((a,b)=>a+b,0)}/{first.length*2}</small>
    </div>:<>
      <div className="wl-nudges" data-own-sound>
        {columns.map(i=>{
          const strip=BASE_REELS[i],symbol=strip[(stops[i]+3)%strip.length]!;
          return <button key={i} type="button" aria-pressed={choice===i}
            aria-description={t("拨入"+SYMBOL_LABELS[symbol],"Bring in "+symbol)} onClick={()=>choose(i)}>
            <SymbolFace symbol={symbol} decorative/>↑ {label(i)}
          </button>;
        })}
        <button type="button" aria-pressed={choice==="keep"} onClick={()=>choose("keep")}>{label("keep")}</button>
      </div>
      <small className="ac-caption" role="status">{ready?t("点机名可改答案，揭晓后看两台机的结果。","Tap a machine to revise, then reveal both."):
        title(t,core)+t(" · 箭头旁是拨入底格的图案。"," to play. Arrows show what comes in below.")}</small>
    </>}
    <div className="wl-controls">
      <button type="button" onClick={onBack}>{t("回到练习","Practice")}</button>
      {proof?<><button type="button" onClick={()=>reset(index)}>{t("重试","Retry")}</button>
        <button type="button" className="wl-swap" onClick={()=>reset(last?0:index+1)}>
          {last?t("再比一轮","Play again"):t("下一盘","Next")}</button></>:
        <button type="button" className="wl-swap" data-own-sound disabled={!ready} onClick={reveal}>{t("揭晓","Reveal")}</button>}
    </div>
  </section>;
}
