/** @jsxImportSource react */
import { useCallback, useEffect, useRef, useState } from "react";
import { symbolLabels } from "@/app/labels";
import { unlockAudio } from "@/presentation/audio";
import { useAudioSettings } from "@/presentation/audio-settings";
import { CORES, ROOMS } from "../campaign";
import { meter, partWarning, title, translateFor, type T } from "../copy";
import { art } from "../feedback/DeviceArt";
import { playName } from "../feedback/match";
import { albumDuration, playPartnerAlbum } from "../feedback/partner-cue";
import type { Session } from "../journal";
import { describeTake } from "../lesson/encore-lines";
import { gridAt } from "../score";
import { Portrait } from "../story/Portrait";
import type { Core } from "../types";
import { duoActors, duoName, duoState, duoTask, type Stamp } from "./duo";
import { FifthSignature } from "./FifthSignature";
import "./duo.css";

function line(core:Core,done:boolean,t:T) {
  switch(core) {
    case "kitchen":return done
      ? t("这勺不加糖。你尝，果子自己就很甜。","No sugar in this spoonful. Taste it. Sweet enough, isn’t it?")
      : t("手先离开齿轮。果子熟透了，自己会落。","Hands off the gears. Ripe fruit falls all by itself.");
    case "security":return done
      ? t("看清啦？我记下了。下次比赛可不让你。","Got it in my notebook. No going easy on you next match.")
      : t("空白算一份，拨齿也算一份。还嫌这盘空？","One scrap per blank. One for a nudge. Still think that spin’s empty?");
    case "repair":return done
      ? t("焊好了！别摸。……说的是扳手，烫！","Done! Don’t touch that. The wrench, I mean. Hot!")
      : t("拨一列看底下，能带进铃铛就叫我！","Preview a reel. If a bell comes in at the bottom, call me!");
    case "chapel":return done
      ? t("就是这一拍。我唱高音，你把钟敲进来了。","Right on cue. I took the high note and you brought in the bell.")
      : t("没连线也算一拍。钟蓄满了，留一齿给 7。","A miss winds the bell. When it’s full, save a notch for a 7.");
  }
}

function Playbill({stamp,english}:{stamp:Stamp;english:boolean}) {
  const t=translateFor(english);
  const [original,show]=useState(false);
  const {ticket,room}=stamp;
  const info=ROOMS[room]!;
  const {before,stops,action,ordinal,payout}=ticket;
  const grid=original?gridAt(before.reels,stops):ticket.grid;
  const marked=original?undefined:ticket.effects.find(e=>e.source===before.core)?.cells;
  const symbols=symbolLabels(english);
  const reels=grid.map(col=>col.map(symbol=>symbols[symbol]).join(", ")).join(" / ");
  return <section className="duo-stub" aria-label={t("合拍票根","Duet ticket")}>
    <div className="duo-imprint" role="img" aria-label={(original?t("原盘：","Original reels: "):t("结算盘：","Final reels: "))+reels}>
      {grid.map((col,x)=>col.map((symbol,y)=>
        <span key={x*3+y} style={{gridRow:y+1,gridColumn:x+1}} data-hit={marked?.some(([a,b])=>x===a&&y===b)}>
          <img alt="" draggable={false} src={import.meta.env.BASE_URL+"art/reels/"+symbol+"-v2.webp"}/>
        </span>))}
    </div>
    <div className="duo-slip">
      <b>{t(info.zh,info.en)} · {t("第 "+ordinal+" 盘","Spin "+ordinal)}</b>
      <span>{playName(action,t)} · {t("本盘共 ","Total ")}{payout}</span>
      <span>{describeTake(ticket,t)}</span>
    </div>
    <button type="button" className="duo-flip" onClick={()=>show(!original)}>
      <span>{original?t("原盘","Original"):t("结算盘","Final")}</span>
      {original?t("看结算盘","See final grid"):t("看原盘","See original grid")} ↻
    </button>
  </section>;
}

function Listen({core,order,t}:{core:Core;order:Core[];t:T}) {
  const [playing,setPlaying]=useState<{all:boolean;index:number}|null>(null);
  const [failed,setFailed]=useState(false);
  const cleanup=useRef<(()=>void)|undefined>(undefined);
  const {muted,sfx}=useAudioSettings();
  const quiet=muted||sfx===0;
  const stop=useCallback(()=>{
    cleanup.current?.();
    cleanup.current=undefined;
    setPlaying(null);
  },[]);

  useEffect(()=>{
    if(quiet)stop();
    const hide=()=>{if(document.hidden)stop();};
    window.addEventListener("blur",stop);
    window.addEventListener("pagehide",stop);
    document.addEventListener("visibilitychange",hide);
    return ()=>{
      window.removeEventListener("blur",stop);
      window.removeEventListener("pagehide",stop);
      document.removeEventListener("visibilitychange",hide);
      cleanup.current?.();
      cleanup.current=undefined;
    };
  },[quiet,stop]);

  function toggle(all:boolean) {
    stop();
    if(playing?.all===all||quiet||document.hidden)return;
    if(!unlockAudio()){setFailed(true);return;}
    setFailed(false);
    const sequence=all?order:[core];
    setPlaying({all,index:0});
    let silence:(()=>void)|undefined;
    // Give Safari a tick to resume its context after the tap. The entire
    // piece is one buffer; timers only label the current voice and stop it.
    let timer=window.setTimeout(()=>{
      if(document.hidden){stop();return;}
      silence=playPartnerAlbum(sequence);
      const start=performance.now();
      function tick() {
        const elapsed=performance.now()-start;
        if(elapsed>=albumDuration(sequence.length)){stop();return;}
        const index=Math.floor(elapsed/albumDuration(1));
        setPlaying({all,index});
        timer=window.setTimeout(tick,Math.ceil(albumDuration(index+1)-elapsed));
      }
      tick();
    },32);
    cleanup.current=()=>{window.clearTimeout(timer);silence?.();};
  }

  return <div className="duo-player" data-own-sound="">
    <button type="button" disabled={quiet} onClick={()=>toggle(false)}>
      {playing?.all===false?t("停止","Stop"):t("重听 · ","Replay · ")+duoName(core,t)}
    </button>
    {order.length===CORES.length&&<button type="button" disabled={quiet} onClick={()=>toggle(true)}>
      {playing?.all?t("停止 · ","Stop · ")+duoName(order[playing.index]!,t):t("听四重奏","Play quartet")}
    </button>}
    {(quiet||failed)&&<span>{quiet?t("音效已关闭","Sound effects are off"):t("音频不可用","Audio unavailable")}</span>}
  </div>;
}

interface Props {
  session:Session; english:boolean; close:()=>void; onCore?:((core:Core)=>void)|undefined;
}

export function DuoPage({session,english,close,onCore}:Props) {
  const t=translateFor(english);
  const {stay}=session;
  const {machine}=stay;
  const {stamps,count}=duoState(session);
  // Browsing a signed slip is a preview. Only the gold button changes the machine.
  const [core,pick]=useState(machine.core);
  const stamp=stamps[core];
  const expression=core==="chapel"||core==="security"?(stamp?2:0):(stamp?0:1);
  const fitted=machine.core===core;
  const canFit=onCore && !fitted && (stay.phase==="rest" || (stay.phase==="ready"&&!stay.spins.length));
  const proposed={...machine,core};
  const idle=canFit?machine.parts.filter(p=>!partWarning(machine,p,t)&&partWarning(proposed,p,t)):[];
  const done=count===CORES.length;
  const [reading,read]=useState(false);
  const programme=useRef<HTMLButtonElement>(null);
  const showing=done&&reading;
  const order=Object.values(stamps).sort((a,b)=>a.room-b.room||a.ticket.ordinal-b.ticket.ordinal)
    .map(hit=>hit.ticket.before.core);
  return <section className="duo-book" data-core={core}>
    {showing?<FifthSignature order={order} english={english} back={()=>{
      read(false);
      window.requestAnimationFrame(()=>programme.current?.focus());
    }}/>:<>
    <div className="duo-progress">
      <span>{t("当前搭档：","Playing: ")}{duoName(machine.core,t)}</span>
      <b><small>{done?t("合奏","Quartet"):t("签名","Signed")}</small> {count} / {CORES.length}</b>
    </div>
    <div className="duo-cast" role="group" aria-label={t("查看搭档","Choose a partner to view")}>
      {CORES.map(id=><button type="button" key={id} aria-pressed={core===id} onClick={()=>pick(id)}
        aria-current={machine.core===id?true:undefined}
        aria-label={[duoName(id,t),title(t,id),stamps[id]?t("已签名","Signed"):t("未签名","Unsigned")].join(" · ")}>
        {art(id)}{stamps[id]&&<i aria-hidden="true">✓</i>}
        <span>{duoName(id,t)}</span>
      </button>)}
    </div>
    {idle.length>0&&<div className="duo-idle">
      {t("换芯后暂停：","Will pause: ")}{idle.map(id=>title(t,id)).join(t("、",", "))}
    </div>}
    {canFit&&<button type="button" className="c-gold" onClick={()=>{onCore(core);close();}}>
      {t("换上"+title(t,core)+"机芯","Fit "+title(t,core)+" core")}
    </button>}
    <div className="duo-scene" aria-live="polite">
      <div className="duo-host" key={core}>
        <Portrait actor={duoActors[core]} id="margin" expression={expression} english={english}/>
        <div><b>{duoName(core,t)} · {title(t,core)}</b>{line(core,!!stamp,t)}</div>
      </div>
      <div className="duo-task">
        <span>{stamp?t("已签名","Signed"):meter(t,proposed)} · {fitted?t("已装机","Fitted"):t("仅预览","Preview only")}</span>
        <strong>{duoTask(core,t)}</strong>
      </div>
      {stamp&&<Playbill key={"ticket-"+core} stamp={stamp} english={english}/>}
    </div>
    </>}
    {stamp&&<Listen key={core} core={core} order={order} t={t}/>}
    {!showing&&<>
    {done&&<button className="duo-coda" type="button" ref={programme} onClick={()=>read(true)}>
      {t("谢幕后 · 第五个签名","After the show · The Fifth Signature")} ›
    </button>}
    {!canFit&&<button type="button" className="c-gold" onClick={close}>{t("返回","Back")}</button>}
    {!done&&<div className="duo-note">
      {t("进房或休息时可换芯。每人只签第一张合拍票，集齐四人听四重奏。",
        "Switch cores on entry or at a break. Each partner signs one ticket. Get all four to hear the quartet.")}
    </div>}
    <div className="duo-note">{t("签名只留这一晚，不抵房费。改签时，本房签名也会撤回。","Signatures last one stay and don’t pay rent. Rebooking erases this room’s signatures.")}</div>
    </>}
  </section>;
}
