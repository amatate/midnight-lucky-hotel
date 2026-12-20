/** @jsxImportSource react */
import { useMemo, useState } from "react";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { roomAt, type Stay } from "../campaign";
import { title, translateFor } from "../copy";
import { result, playName, scoreName } from "../feedback/match";
import { rivalSlips } from "../feedback/rival";
import { Portrait } from "../story/Portrait";
import type { Action } from "../types";
import { NotchBoard } from "./NotchBoard";
import { describeTake } from "./encore-lines";
import { ceiling, practiceRounds, practiceSheet } from "./glass";
import "./weld-challenge.css";
import "./encore.css";
import "./glass.css";

type Props={stay?:Stay;english:boolean;reduce:boolean;back:()=>void};

export function GlassMatch({stay,english,reduce,back}:Props){
  const t=translateFor(english);
  const s=useMemo(()=>stay??practiceSheet(),[stay]);
  const rounds=useMemo(()=>practiceRounds(s),[s]);
  const her=useMemo(()=>rivalSlips(s),[s]);
  const [mode,setMode]=useState(s.contract);
  const [at,focus]=useState(0);
  const [choices,choose]=useState<number[]>([]);
  const half=Math.floor(at/3);
  const group=rounds[half];
  if(!group)return <button onClick={back}>{t("还没有完整的三盘 · 返回","Bank three slips first · Back")}</button>;
  const slips=rounds.flatMap(({takes,actual},i)=>(takes[choices[i]??-1]??actual).tickets);
  const ticket=slips[at]!;
  const edited=slips.some((x,i)=>x.action!==s.spins[i]!.action);
  const bet=roomAt(s).bet;
  const race=result(slips,her,mode,bet);
  const cap=ceiling(rounds,mode,bet);
  const trial=edited||mode!==s.contract;
  const yourTotal=slips.reduce((sum,x)=>sum+x.payout,0);
  const herTotal=her.reduce((sum,x)=>sum+x.payout,0);
  const voice=()=>{
    if(!stay){
      if(race.lead>0)return t("你还少拿了 10 分。三比二……啧，笔给我。这招我要记。","Ten fewer points. Three to two… Hand me the pencil. I’m writing that down.");
      if(!edited)return t("两张 175！你拿什么赢我？……等下，今天比哪栏？","Two 175s. Beat that! …Hang on. Which column are we scoring?");
      if(slips.every((x,i)=>x.action===her[i]!.action))
        return t("连用齿的地方都一样。换张票试试？","Same notch, same slip. Want to try another?");
      return t("这栏数的是几盘够 50。别光盯着那张大票。","Count slips worth 50 or more. That big prize only counts once.");
    }
    if(trial&&race.you===cap&&race.lead===0)return t("这一栏，咱俩都到顶了。圈另一栏比比？","Both at the ceiling here. Try the other column?");
    if(trial)return race.lead>0?t("别擦！这张草稿也得夹进本子里。","Don't erase that! I'm keeping the rough copy, too."):
      t("把齿挪走，后面的盘也会变。再试一手？","Move the notch and later spins can change too. Another go?");

if(s.spins.length<6)return t("先对前三张。挪一齿看看，谁的分会变？","First three. Move one notch. Whose score changes?");
    return race.lead>0?t("输了。你先别安慰我，笔给我。","I lost. Hold the pep talk. Pass the pencil."):
      race.lead<0?t("我赢啦！……可你那一栏我也想留。","I won! …But I’m keeping your column too."):
      t("一人拿一半？不行，撕了就对不上了。","Half a page each? No, we’d never line them up again.");
  };
  const same=group.takes[0]!;
  const index=at%3;
  const ring=group.takes.some(take=>take.tickets[index]?.action==="chime");
  function test(action:Action){
    const option=group!.takes.findIndex(take=>take.tickets[index]!.action===action);
    if(option===-1)return;
    const next=choices.slice();
    next[half]=option;
    choose(next);
    const mock=slips.slice();
    mock.splice(half*3,3,...group!.takes[option]!.tickets);
    unlockAudio();
    playSfx(race.lead<=0&&result(mock,her,mode,bet).lead>0?"upgrade":"hold");
  }
  const line=ticket.before.core;
  const comparison=t("你","You")+" "+race.you+"  :  "+race.she+" "+t("赤音","Akane");
  return <section className="weld-lesson cex-stage cm-paper" data-won={race.lead>0} data-own-sound="">
    <div className="cex-voice">
      <Portrait actor="akane" expression={race.lead>0?2:0} id="contest" english={english}/>
      <div><b>{t("赤音","Akane")} · {stay?t("隔窗赛","Across the glass"):t("练习 351","Exhibition 351")}</b>
        <span>{voice()}</span></div>
    </div>
    <div className="cm-clips" role="status">
      <span>{!stay?t("让三张都 ≥50","Score ≥50 on all three"):scoreName(mode,bet,t)}</span>
      <b>{comparison}</b>
      <small>{!stay||trial?t("试分","Trial"):t("实战","Real")}</small>
    </div>
    <div className="cm-ledger" role="group" aria-label={t("选一张票再拨齿","Pick a slip and nudge")}>
      {slips.map((x,i)=><button key={i} type="button" aria-pressed={i===at} onClick={()=>focus(i)}
        aria-label={"#"+(i+1)+t(" 你 "," You ")+playName(x.action,t)+" "+x.payout+t(" 赤音 "," Akane ")+playName(her[i]!.action,t)+" "+her[i]!.payout}>
        <b>#{i+1}</b>
        <span>{t("你","You")} {playName(x.action,t)} <strong>{x.payout}</strong></span>
        <span>{t("赤音","Akane")} {playName(her[i]!.action,t)} <strong>{her[i]!.payout}</strong></span>
      </button>)}
    </div>
    <div className="cm-hinge">#{at+1} · {title(t,line)}　{t("点票，再拨一列","Pick a slip, nudge a reel")}</div>
    <NotchBoard ticket={ticket} untouched={same.tickets[index]!} core={line} english={english} reduce={reduce} test={test}/>
    <div className="cex-pedal">
      <button type="button" disabled={!slips.slice(half*3,half*3+3).some(x=>x.action!=="keep")}
        onClick={()=>test("keep")}>{t("收回齿","Take back")}</button>
      {line==="chapel"&&<button type="button" disabled={!ring} aria-pressed={ticket.action==="chime"} onClick={()=>test("chime")}>{t("敲钟","Ring")}</button>}
      {stay&&<button type="button" disabled={!trial} onClick={()=>{choose([]);setMode(s.contract)}}>{t("恢复实战","Restore")}</button>}
      <button type="button" onClick={back}>{t("收起","Close book")}</button>
    </div>
    <div className="cex-note" aria-live="polite">
      <b>#{at+1} · {describeTake(ticket,t)}</b>
      <span>{t("合计 · 你 ","Total · You ")}{yourTotal}　{t("赤音 ","Akane ")}{herTotal}</span>
      <span>{stay?t("每组三张共用一齿，从当时的机台出发。只试不入账。","One notch per three. Each half starts at its original machine. Practice only."):
        t("三张共用一齿。换张票拨，齿也跟过去。不耗券。","One free notch for all three. Nudge another slip to move it.")}</span>
    </div>
    {stay&&<div className="cm-lens">
      <span>{cap===race.she?t("这一栏最多打平","A tie is the limit"):race.you===cap?t("这一栏已是最高","Your best possible"):
        cap>race.she&&race.lead<=0?t("这几张票能赢她","These slips can beat her"):t("还有提分空间","A higher score is possible")}</span>
      <button type="button" onClick={()=>setMode(mode==="burst"?"steady":"burst")}>
        {mode==="burst"?t("试比稳定","Try steady"):t("试比爆发","Try burst")}
      </button>
    </div>}
    <details className="cm-rules"><summary>{t("赤音怎么打？","How does Akane play?")}</summary>
      <p>{t("每组三盘，同起点、同停位，之后各打各的。赤音只看当前盘。前两盘，只有能从不足 150 冲到 150 或更多，她才用齿。最后一盘有得赚就用齿。",
        "Same machine at each half’s start, same stops. Akane sees only this spin. She nudges or rings only to cross from below 150 to 150 or more. On spin three, any gain will do.")}</p>
    </details>
  </section>;
}
