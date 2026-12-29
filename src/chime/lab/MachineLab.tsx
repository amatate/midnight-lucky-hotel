/** @jsxImportSource react */
import { receiptLine } from "../feedback/status";
import { scheduleReveal } from "../feedback/reveal";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PullLever } from "@/app/components/PullLever";
import { freshHotelSeed, openingDisplay } from "@/app/hotel-opening";
import type { ReelIndex } from "@/core/types";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { useDrumBudget } from "../feedback/motion-budget";
import { ChimeDrums, CHIME_STOPS } from "../ChimeDrums";
import { flightOf } from "../feedback/PinFlight";
import { Clockwork } from "../feedback/Clockwork";
import { usePrizeSound } from "../feedback/usePrizeSound";
import { Facts, icon } from "../Panels";
import { translateFor } from "../copy";
import { gridAt } from "../score";
import type { Action, Machine } from "../types";
import { LabBench } from "./LabBench";
import { RecipeShelf } from "./RecipeShelf";
import { canChime, checkpoint, cloneSetup, demonstrate, inspect, roll, settle, startTrial, TICKET, type Setup } from "./trial";
import "../chime.css";
import "./lab.css";

interface Props {lightweight?:boolean;showRecipes?:boolean;machine:Machine; english:boolean; reduce:boolean; onClose:()=>void}
type Page="stats"|"bench"|"recipes"|null;
const cols = [0,1,2] as const;

export function MachineLab({lightweight=false,showRecipes=false,machine,english,reduce,onClose}:Props) {
  const t=translateFor(english);
  const [original]=useState(()=>cloneSetup({...machine,used:[]},freshHotelSeed()));
  const [s,set]=useState(()=>startTrial(original));
  const current=useRef(s);
  const [auto,automatic]=useState(false);
  const [page,open]=useState<Page>(showRecipes?"recipes":null);
  const [initialSlot,selectSlot]=useState(0);
  const [motion,move]=useState<"spin"|"award"|null>(null);
  const [choice,pick]=useState<Action>("keep");
  const prizeSound=usePrizeSound();
  const rolling=motion==="spin";
  const budget=useDrumBudget(rolling,reduce||lightweight);
  const busy=!!motion||auto;
  const canEdit=!busy&&!s.pending;
  const canChoose=!busy&&!!s.pending&&s.gear;
  const active=auto&&!rolling?demonstrate(s):choice;
  const shown=inspect(s,active)??s.recent[0];
  const previous=inspect(s,"keep");
  const payout=shown?.payout??0;
  const actual=rolling&&s.pending?gridAt(s.machine.reels,s.pending):shown?.grid??
    openingDisplay({initialSeed:s.seed,reels:s.machine.reels});
  const summary=shown?receiptLine(shown.effects,t,s.machine.paint,shown.grid):null;
  const mean=s.spins?(s.gross/(s.spins*TICKET)).toFixed(2)+"×":"—";
  const hits=s.spins?(s.hits*100/s.spins).toFixed(1)+"%":"—";

  const advance=useCallback((action:Action|null)=>{
    if(document.hidden||current.current!==s||motion||page)return;
    const next=action===null?roll(s):settle(s,action);
    if(next===s)return;
    current.current=next;set(next);pick("keep");move(action===null?"spin":"award");
    if(action===null){playSfx("spin");return;}
    prizeSound(next.recent[0]!,s.machine.core,TICKET);
  },[s,motion,page,prizeSound]);
  useEffect(()=>{
    if(!motion)return;
    return scheduleReveal(reduce?90:rolling?CHIME_STOPS[2]+45:400,rolling&&!reduce,()=>move(null));
  },[motion,rolling,reduce]);
  useEffect(()=>{
    if(motion||page)return;
    if(s.pending&&!s.gear){advance("keep");return;}
    if(!auto)return;
    const id=window.setTimeout(()=>advance(s.pending?active:null),s.pending?580:350);
    return ()=>window.clearTimeout(id);
  },[motion,page,s.pending,s.gear,active,advance,auto]);
  useEffect(()=>{
    const pause=()=>automatic(false);
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=="Escape")return;
      if(page)open(null);else if(auto)pause();else onClose();
    };
    document.addEventListener("visibilitychange",pause);
    window.addEventListener("blur",pause);
    window.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("visibilitychange",pause);
      window.removeEventListener("blur",pause);
      window.removeEventListener("keydown",escape);
    };
  },[auto,page,onClose]);
  const frame=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{frame.current?.scrollIntoView?.({block:"start"});},[page]);
  function restart(setup:Setup) {
    const next=startTrial(setup);
    current.current=next;set(next);pick("keep");open(null);playSfx("upgrade");
  }
  function workshop(slot=0){
    selectSlot(slot);open("bench");
  }
  function column(i:ReelIndex) {
    if(!canChoose)return;
    if(choice===i)advance(i);
    else{playSfx("lever");pick(i);}
  }
  function pull() {
    if(busy||page)return;
    unlockAudio();advance(s.pending?choice:null);
  }
  const label=auto?t("演示中","Demo"):!s.pending?t("拉动一转","Pull to spin"):
    choice==="chime"?t("敲钟","Ring bell"):choice!=="keep"?t("确认拨动","Nudge reel"):t("收下这一盘","Keep result");
  const status=rolling?t("转动中","Spinning"):s.pending?active==="keep"?t("原盘","Held"):t("预览","Preview"):
    shown?t("上次得分","Last score"):t("展示盘","Display");
  const heading=page==="bench"?t("改装台","Workshop"):page==="recipes"?t("配方册","Recipes"):
    page==="stats"?t("试机记录","Results"):t("自由试机室","Machine lab");
  const back=t("返回","Back");
  return <div className="chime lab" data-core={s.machine.core} data-reduce={reduce||undefined} ref={frame}>
    <div className={"c-frame"+(!page?" c-live":"")}>
      <div className="c-nav">
        <button onClick={()=>page?open(null):onClose()}>‹ {back}</button>
        <button disabled={busy||!!page} onClick={()=>open("stats")}><b>{heading}</b>
          <small>{t("不限次数 · 不计入房账","Unlimited · No room credit")}</small></button>
        <button disabled={!canEdit} onClick={()=>page==="recipes"?workshop():page==="bench"?open(null):open("recipes")}>
          {page==="recipes"?t("改装","Edit"):page==="bench"?t("放弃","Discard"):t("配方","Recipes")}</button>
      </div>
      {page?<section key={page} className="c-page lab-panel">
        {page==="bench"&&<LabBench initial={s.machine} initialSlot={initialSlot} english={english} t={t} apply={m=>restart(cloneSetup(m,s.seed))}/>}
        {page==="recipes"&&!s.pending&&<RecipeShelf setup={checkpoint(s)} t={t} apply={restart}/>}
        {page==="stats"&&<>
          <h3>{s.spins}{t(" 转 · 平均 "," spins · Average ")}{mean}</h3>
          <p>{t("每转按 10 分计算。得分大于零就算命中。只统计这一轮试机，不能预测下次结果。",
            "Each spin is worth 10 points. Any payout counts as a hit. This sample does not predict future results.")}</p>
          <dl className="lab-stats">
            {[[t("总得分","Points"),s.gross],[t("最高单转","Best spin"),s.best],[t("命中","Hits"),s.hits+" · "+hits],
              [t("用齿","Notches used"),s.nudges],[t("起始种子","Start seed"),s.start.seed]].map(([name,value])=>
              <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
          </dl>
          <p>{t("演示只看这一盘，选当前得分最高的操作。同分会留齿。每三转补一齿。",
            "Demo picks the highest visible score, holding on ties. One notch per three spins.")}</p>
          {canEdit?<><div className="lab-row">
            <button onClick={()=>restart(s.start)}>{t("同种子重跑","Replay seed")}</button>
            <button onClick={()=>restart({...s.start,seed:freshHotelSeed(s.start.seed)})}>{t("换种子重跑","New seed")}</button>
          </div>
          <button onClick={()=>restart(original)}>{t("还原带进来的机台","Restore original machine")}</button></>:
            <p>{t("先结算这一盘，再改装或重新开始。","Settle this spin to edit or restart.")}</p>}
          {!!s.recent.length&&<h3>{t("最近 ","Last ")}{s.recent.length}{t(" 转"," spins")}</h3>}
          {s.recent.map(spin=><Facts key={spin.ordinal} t={t} spin={spin}/>)}
        </>}
      </section>:<div className="c-cabinet">
        <div className="c-crown"><i/> {t("试机 · 每转 10 分","LAB · 10 PTS")} <i/></div>
        <button className="c-bill" disabled={busy} onClick={()=>open("stats")}>
          <span><small>{t("已转 · 本回合","Spins · Round")}</small>
            <b>{s.spins} <em>· {s.index+1}/3</em></b></span>
          <span><small>{t("平均得分 · 命中率","Mean · Hit rate")}</small>
            <b>{mean} <em>{hits}</em></b></span>
        </button>
        <button className="c-score" disabled={busy} onClick={()=>open("stats")}>
          <span>{status}</span><strong aria-live={auto?"off":"polite"}>{rolling||!shown?"—":<>
            {active!=="keep"&&<em>{previous?.payout} → </em>}{payout}
          </>}</strong><span>{t("记录","Results")} ›</span>
        </button>
        <div className="c-window">
          <ChimeDrums flight={flightOf(rolling?undefined:s.pending&&shown?{...shown,action:active}:s.recent[0])} lightweight={lightweight||budget.lightweight} grid={actual} strips={s.machine.reels} spinning={rolling} reducedMotion={reduce}
            highlighted={rolling?[]:shown?.lines??[]} preview={typeof active==="number"?active:null}
            spinId={s.spins+Number(!!s.pending)} english={english}
            marked={rolling?[]:shown?.effects.filter(e=>e.source!=="base").flatMap(e=>e.cells??[])??[]}
            onColumn={canChoose?column:undefined} onSwipe={canChoose?i=>advance(i):undefined}/>
        </div>
        <div className="c-keys">{cols.map(i=>{
          const strip=s.machine.reels[i];
          const next=s.pending?strip[(s.pending[i]+3)%strip.length]:null;
          return <button key={i} aria-pressed={active===i} disabled={!canChoose} onClick={()=>column(i)}>
            {canChoose&&next&&icon(next)}{active===i?t("确认","Apply"):canChoose?["↑ L","↑ M","↑ R"][i]:["Ⅰ","Ⅱ","Ⅲ"][i]}
          </button>;
        })}</div>
        <Clockwork machine={s.machine} before={s.recent[0]?.before} preview={!rolling&&s.pending&&shown&&"machine" in shown?shown.machine:undefined}
          hits={rolling?[]:shown?.effects??[]} banking={motion==="award"} disabled={!canEdit} t={t} onInspect={workshop}/>
        <div className="c-strip">
          {choice!=="keep"&&!auto?<button onClick={()=>pick("keep")}>× {t("复原","Cancel")}</button>:
            canChoose&&canChime(s)?<button onClick={()=>pick("chime")}>{t("敲钟","Ring")} +45</button>:
            <b>{s.gear?t("余一齿","1 notch"):t("齿已用","Spent")}</b>}
          <span>{rolling?t("等最后一声…","Listen…"):choice!=="keep"||motion==="award"||auto&&shown?
            summary||t("未中奖","No win"):canChoose?t("点列预览 · 上推拨动","Tap to preview · swipe up"):
            t("点机芯改装 · 三转一齿","Tap core to edit · 1 notch / 3 spins")}</span>
          <button className="lab-auto" aria-pressed={auto} disabled={!auto&&!canEdit} onClick={()=>{
            if(!auto){unlockAudio();pick("keep");} automatic(!auto);
          }}>{auto?t("停止","Stop"):t("演示","Demo")}</button>
        </div>
        <PullLever english={english} disabled={busy} onPull={pull} reducedMotion={reduce} buttonLabel={busy?status:label}
          statusLabel={status} costLabel={t("免费试转","Free practice")}/>
      </div>}
    </div>
  </div>;
}
