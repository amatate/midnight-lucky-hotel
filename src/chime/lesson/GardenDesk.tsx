/** @jsxImportSource react */
import { useMemo, useRef, useState, useLayoutEffect } from "react";
import { CORES, pair, roomAt, type Stay } from "../campaign";
import { meter, partWarning, title, type T } from "../copy";
import { TaskSettings, type PanelProps } from "../Panels";
import type { Action, Machine } from "../types";
import { gridAt } from "../score";
import type { Carry } from "../feedback/carry";
import { art } from "../feedback/DeviceArt";
import { hook as partHook, needsPartner } from "../feedback/FirstFitting";
import { GardenLights } from "../feedback/GardenLights";
import { lights, vineClue } from "../feedback/garden";
import { playName } from "../feedback/match";
import { Portrait } from "../story/Portrait";
import { describeTake } from "./encore-lines";
import { gardenDare } from "./garden-dare";
import { NotchBoard } from "./NotchBoard";
import "./weld-challenge.css";
import "./garden-desk.css";

function line(machine:Machine,t:T,legacy:boolean) {
  switch(machine.core){
    case "kitchen":return t("铃音：绿线上连出樱桃或柠檬，我来加一勺！","Suzu: Cherries or lemons on green? One scoop coming up!");
    case "security":return t("赤音：拨出绿线。这一拨，我算一份料。","Akane: Nudge a win on green. I count the nudge as scrap.");
    case "repair":return t("莉卡：拨进一只孤铃，我给你焊颗百搭。","Rika: Nudge in a lone bell. I’ll weld a Wild.");
    case "chapel":return t("瑟蕾丝：","Celeste: ")+(machine.omen===2||legacy?vineClue(machine,t,legacy):
      t("钟没满时，留着齿收下绿线。蓄钟也能点亮机件灯。","Bell not full? Keep your notch on a green win. Charging lights the device lamp."));
  }
}

type PracticeProps={s:Stay;t:T;english:boolean;reduce:boolean;back:()=>void};
function PencilMatch({s,t,english,reduce,back}:PracticeProps) {
  const {machine,lamp,rules}=s;
  const {tickets,rival,answer,sample}=useMemo(()=>gardenDare(machine,lamp,rules),[machine,lamp,rules]);
  const [move,setMove]=useState<Action|null>(null);
  const [demo,setDemo]=useState(false);
  const raw=tickets[0]!;
  const choice=tickets.find(x=>x.action===move);
  const board=choice??{...raw,effects:[],lines:[],grid:gridAt(raw.before.reels,raw.stops)};
  const won=choice&&pair(choice);
  const event=choice&&lights(choice.effects).device;
  const cause=choice&&event&&(event.source===machine.core?describeTake(choice,t):title(t,event.source)+" +"+event.amount);
  const test=(action:Action)=>{setDemo(false);setMove(action)};
  const hint=won?demo?t("照着这手，再亲自试试？","Now try that move yourself."):
    t("……分归我。把你那盘圈起来吧。","…Points are mine. Circle yours, though."):
    !choice?t("我拿最高分。你能在同一盘点亮两盏灯吗？","I’ll take top score. Can you light both lamps in one spin?"):
    lights(choice.effects).line?t("绿线有了。还差机芯或配件动一下。","Green’s lit. Get a core or part to fire, too."):
    t("看绿色斜线。三颗一样才算，星能替。","Match three on the green diagonal. Stars are wild.");
  return <div className="weld-lesson gp-match">
    <small>{title(t,machine.core)} · {sample?t("原厂例盘 · 无配件","Stock · No parts")+" · "+meter(t,raw.before):t("试装练习票","Practice slip")}
      {raw.ordinal===3?t(" · 末盘"," · Last spin"):""} · {t("不花券，不入账","Free · Not banked")}</small>
    <div className="gp-player">
      <Portrait actor="akane" id="margin" english={english} expression={won?2:move===null?0:1}/>
      <div><b>{t("赤音","Akane")} · {playName(rival.action,t)}　{rival.payout}</b>
        <div role="status">{hint}{won&&<small className="gp-reason">{cause}</small>}</div></div>
    </div>
    <NotchBoard ticket={board} untouched={raw} core={machine.core} test={test} english={english} reduce={reduce} allDevices/>
    <div className="gp-hand">
      {tickets.filter(x=>typeof x.action!=="number").map(x=>
        <button key={x.action} aria-pressed={move===x.action} onClick={()=>test(x.action)}>{playName(x.action,t)}</button>)}
      <div aria-live="polite">
        <GardenLights lamp={lamp} effects={board.effects} t={t} heading={
          (won?"✓ ":"")+(demo?t("示范","Demo"):t("你","You"))+
          (choice?" · "+playName(choice.action,t)+" "+choice.payout:t(" · 选一手"," · Your move"))}/>
      </div>
    </div>
    <div className="wl-controls">
      <button type="button" onClick={()=>{
        if(won){setMove(null);setDemo(false);return;}
        setMove(answer.action);setDemo(true);
      }}>{won?t("再试一次","Try again"):t("看解法","Show me")}</button>
      <button type="button" className={won?"c-gold":""} onClick={back}>{t("返回选芯","Back to cores")} ›</button>
    </div>
  </div>;
}

type DeskProps=PanelProps&{english:boolean;reduce:boolean;inherited:Carry|undefined;onGo:()=>void;children:React.ReactNode};
export function GardenDesk({s,t,send,english,reduce,inherited,onGo,children}:DeskProps){
  const [core,pick]=useState(s.machine.core);
  const [practice,play]=useState(false);
  const head=useRef<HTMLDivElement>(null);
  const machine={...s.machine,core};
  const trial={...s,machine};
  const room=roomAt(s);
  const changed=core!==s.machine.core;
  // The dial is the real room setting. Only the core is a try-on; closing
  // the guide discards it. Never dispatch from the practice board.
  useLayoutEffect(()=>{
    if(!practice)return;
    head.current?.focus({preventScroll:true});
    head.current?.scrollIntoView?.({block:"nearest"});
  },[practice]);
  return <div className="gp-desk c-tools" ref={head} tabIndex={-1}>
    {practice?<PencilMatch s={trial} t={t} english={english} reduce={reduce} back={()=>play(false)}/>:<>
      <header><b>{english?room.en:room.zh} · {room.tickets}{t(" 张券"," tickets")} · {t("房费 ","Fee ")}{room.fee}</b>
        <small>{meter(t,machine)}</small></header>
      <TaskSettings s={trial} t={t} send={send} clue={line(machine,t,s.rules===9)}/>
      <div className="gp-picker">
        <small>{t("试装机芯 · 当前装着","Try a core · Fitted:")} {title(t,s.machine.core)}</small>
        <div>{CORES.map(id=><button key={id} type="button" aria-pressed={id===core} onClick={()=>pick(id)}>
          {art(id)}{title(t,id)}
        </button>)}</div>
      </div>
      {machine.parts.map(id=>{
        const warning=partWarning(machine,id,t)??(needsPartner(machine,id)?t("缺少能改本盘图案的搭档","Needs a part that changes this grid"):null);
        return warning||id===inherited?.part?<p key={id} className="gp-part" data-warning={!!warning||undefined}>
          {art(id)}<span><b>{title(t,id)}</b>{id===inherited?.part?t(" · 标准房还没响过"," · Silent downstairs"):""}<br/>
          {warning??partHook(trial,t,id,machine)}</span></p>:null;
      })}
      <button className="gp-invite" onClick={()=>play(true)}>
        <Portrait actor="akane" id="margin" english={english} expression={0}/>
        <span>{t("赤音的铅笔赛","Akane’s pencil match")}<small>{t("试一盘双灯 · 不花券","Try both lamps · Free")}</small></span>
        <span>›</span>
      </button>
      <button className="c-gold" onClick={()=>{
        if(changed)send({type:"core",core});
        onGo();
      }}>{changed?t("装上","Fit ")+title(t,core)+t(" · 回到机台"," · Return"):t("回到机台","To the machine")} ›</button>
      {children}
    </>}
  </div>;
}
