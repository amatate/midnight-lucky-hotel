/** @jsxImportSource react */
import {useState} from "react";
import {playSfx,unlockAudio} from "@/presentation/audio";
import {cleared,CORES,deficit,met,roomAt,total} from "../campaign";
import {meter,mission,title,translateFor,type T} from "../copy";
import {playName} from "../feedback/match";
import {Portrait} from "../story/Portrait";
import type {Action,Core} from "../types";
import {bestOf,gap,moves,type Carbon,type Trial} from "./carbon";
import {describeTake,invite} from "./encore-lines";
import {NotchBoard} from "./NotchBoard";
import "./carbon.css";

const at=(pick:Trial)=>moves(pick).findIndex(a=>a!=="keep");
const focusAt=(pick:Trial)=>Math.max(0,at(pick));
const actors={kitchen:"suzu",security:"akane",repair:"rika",chapel:"celeste"} as const;

function verdict({best,original}:Carbon,t:T){
  if(!cleared(best.stay))return t("按这份配件单，换芯挪齿也没法过。","Even switching cores can’t clear it with this order.");
  if(best.core!==original.core)return t("原机挪齿还不够，换芯试试？","Moving the notch isn’t enough. Try another core?");
  return at(best)<0?t("这回，留着齿会怎样？","What if you never spent the notch?"):
    t("同一台机器，换一手就够了。","One different move on the same machine.");
}

export function CarbonStub({review,t,open}:{review:Carbon;t:T;open:()=>void}){
  return <button type="button" className="carbon-stub" onClick={open}>
    <span><b>{t("澪的复写纸 · 末三盘","Mio’s desk · Last three")}</b>{verdict(review,t)}</span>
    <strong>{t("试一手","Try it")} ›</strong>
  </button>;
}

function clue(answer:Trial,t:T){
  const index=at(answer);
  const core=title(t,answer.core);
  if(index<0)return core+t("：三盘都留，试试？",": Try holding all three.");
  const slip=answer.stay.spins.slice(-3)[index]!;
  const slipNo="#"+slip.ordinal;
  return core+" · "+slipNo+" · "+(slip.action==="chime"?t("留齿等 7","Save the notch for 7"):
    t("看看哪一列能从下面补进来。","Which symbol could slide in from below?"));
}

function voice(pick:Trial,original:Trial,index:number,t:T){
  const s=pick.stay;
  const slips=s.spins.slice(-3);
  const i=at(pick);
  if(pick===original)return t("客人，借您一支铅笔。只挪一齿，我来算后面几盘。","Here’s a pencil. Move one notch; I’ll redo the rest.");
  if(i>=0&&pick.core===original.core){
    const later=slips.find((x,j)=>j>i&&x.action===original.stay.spins[x.ordinal-1]!.action&&
      x.payout!==original.stay.spins[x.ordinal-1]!.payout);
    if(later&&later===slips[index]){
      const vat=later.effects.find(e=>(e.source==="kitchen"||e.source==="twins")&&e.amount>0);
      const real=original.stay.spins[later.ordinal-1]!;
      if(vat&&later.action==="keep"&&later.before.fruit>real.before.fruit&&!real.effects.some(e=>e.source===vat.source&&e.amount>0))return t("多亏前面那勺，这盘不拨也开桶了。","That extra scoop opened the vat on a hold.");
      return t("看，没再用一齿，这张票也跟着变了。","Same move here. A different score, all from one notch.");
    }
    if(later)return t("动的是 #","You changed #")+slips[i]!.ordinal+t("，连 #",", and #")+later.ordinal+
      t(" 也变了。点那张看看。"," changed too. Take a look.");
  }
  if(cleared(s))return ({
    kitchen:t("这一页够付啦。盖子上的果酱，归我。","Enough on paper. I claim the jam on the lid."),
    security:t("看吧，空白也值钱。给你留张收条。","Even blanks have value. Here’s your receipt."),
    repair:t("这份工单，不用再返工了。","No more repairs on this work order."),
    chapel:t("这一遍够了。休止符也算一拍。","That’s enough. A rest counts as a beat, too.")
  })[pick.core];
  return invite(pick.core,t).tip;
}

type Props={
  review:Carbon;english:boolean;reduce:boolean;
  close:()=>void;rebook:boolean;proceed:((core:Core)=>void)|undefined;
};

export function CarbonDesk({review,english,reduce,close,rebook,proceed}:Props){
  const t=translateFor(english);
  const {original,choices,best}=review;
  const [pick,setPick]=useState(original);
  const [index,focus]=useState(focusAt(original));
  const [hint,tip]=useState(false);
  const [confirm,ask]=useState(false);
  const {core,stay:s,skipped}=pick;
  const list=choices.filter(c=>c.core===core);
  const held=list[0]!;
  const ring=list.find(c=>moves(c)[index]==="chime");
  const local=bestOf(list,core);
  const answer=cleared(local.stay)?local:best;
  const won=cleared(s),changed=pick!==original;
  const slips=s.spins.slice(-3);
  const ticket=slips[index]!;
  const missing=gap(s);
  const paidFromBag=deficit(s)-missing;
  const guest=invite(core,t);
  const fee=roomAt(s).fee;
  function apply(next:Trial,i=index){
    setPick(next);focus(i);tip(false);
    unlockAudio();playSfx(!won&&cleared(next.stay)?"upgrade":"hold");
  }
  function test(move:Action){
    const next=list.find(c=>moves(c)[index]===move);
    if(next)apply(next===pick?held:next);
  }
  function change(c:Core){
    if(c===core)return;
    const alternatives=choices.filter(x=>x.core===c);
    const i=at(pick);
    // Preserve the guest's placement for comparison, unless it was a bell
    // press on a different engine. The tab labels show the actual new move.
    const same=i>=0?alternatives.find(x=>moves(x)[i]===moves(pick)[i]):undefined;
    apply(same??alternatives[0]!);
  }
  const demoPossible=cleared(answer.stay);
  if(confirm&&proceed)return <section className="carbon-check">
    <h3>{t("改签 · ","Rebook with ")}{title(t,core)}</h3>
    <p>{t("用掉本次入住唯一的改签。退回入房时的旅费和配件，换上这枚机芯，再免费改装一次。","This uses your only rebooking. Your bag and parts reset to room entry. Fit this core and make one free modification.")}</p>
    <p>{t("这间房重新发券。刚才的试分和手法不会带过去。","New tickets for this room. Trial scores and moves won’t carry over.")}</p>
    <button onClick={()=>ask(false)}>{t("回去接着试","Back to practice")}</button>
    <button className="c-gold" onClick={()=>proceed(core)}>{t("确认改签","Confirm rebooking")}</button>
  </section>;

  return <section className="weld-lesson clock-lesson cex-stage carbon" data-core={core} data-won={won}>
    <div className="cex-voice">
      <Portrait actor={changed?actors[core]:"mio"} expression={won?2:0} id="arrival" english={english}/>
      <div><b>{hint?t("提示","Hint"):changed?guest.name:t("澪","Mio")}</b>
        {hint?clue(answer,t):pick===best&&!won?t("这一手也没法过。原单放好，咱们不硬算。","Still short on this slip. Let’s put the pencil down."):voice(pick,original,index,t)}
      </div>
    </div>
    <div className="cc-cores" role="group" aria-label={t("末轮工房换芯","Final workshop core")}>
      {CORES.map(c=><button key={c} aria-pressed={core===c} onClick={()=>change(c)}>
        {c==="kitchen"?t("厨房","Kitchen"):title(t,c)}
      </button>)}
    </div>
    {skipped&&<small className="cb-skip">{t("换芯后无货，跳过：","Not offered on this core. Skipped: ")}{title(t,skipped)}</small>}
    <div className="cex-tabs" role="group" aria-label={t("选盘挪齿","Choose a spin")}>
      {slips.map((x,i)=>{
        const prev=original.stay.spins[x.ordinal-1]!;
        const move=playName(x.action,t);
        const after=meter(t,slips[i+1]?.before??s.machine);
        const label=t("第 "+x.ordinal+" 盘，"+move+"，实收 "+prev.payout+" 分，试算 "+x.payout+" 分",
          "Spin "+x.ordinal+", "+move+", banked "+prev.payout+", trial "+x.payout);
        return <button key={x.ordinal} aria-label={label} aria-description={after} aria-pressed={i===index} data-spent={x.action!=="keep"}
          onClick={()=>focus(i)}>#{x.ordinal} · {move}
          <span>{prev.payout!==x.payout&&<del>{prev.payout} → </del>}<b>{x.payout}</b></span>
          <small>{after}</small>
        </button>;
      })}
    </div>
    <NotchBoard ticket={ticket} untouched={held.stay.spins[ticket.ordinal-1]!} core={core} english={english}
      reduce={reduce} test={test} allDevices/>
    <div className="cex-pedal">
      <button disabled={at(pick)<0} onClick={()=>apply(held)}>{t("全留","Hold all")}</button>
      {core==="chapel"&&<button disabled={!ring} aria-pressed={ticket.action==="chime"} onClick={()=>test("chime")}>{t("敲钟","Ring")}</button>}
      <button disabled={!changed&&!hint} onClick={()=>apply(original,focusAt(original))}>{t("还原","Restore")}</button>
      <button className="cex-show" onClick={()=>hint||!demoPossible?apply(answer,focusAt(answer)):tip(true)}>
        {hint?t("看示例","Show me"):demoPossible?t("提示","Hint"):t("看对照","Compare")}
      </button>
    </div>
    <div className="cb-verdict" role="status">
      <span>{t("实账 ","Actual ")}{total(original.stay)}</span>
      <b>{t("试算 ","Trial ")}{total(s)} / {fee}</b>
      <strong>{won?t("✓ 能付清","✓ Payable"):missing?t("差 ","Short ")+missing:t("委托未完","Task open")}</strong>
      {s.room>0&&<small>
        {paidFromBag>0&&t("旅费补 ","Bag +")+paidFromBag+" · "}
        {met(s)?"✓ ":"◇ "}{mission(t,s)}
        {s.recording!==original.stay.recording&&t(" · 录音有变"," · Take changed")}
      </small>}
    </div>
    <div className="cb-detail">#{ticket.ordinal} · {describeTake(ticket,t)}
      {core==="chapel"&&ticket.action!=="chime"&&ring&&t(" · 可敲钟"," · Ring ready")}
    </div>
    <div className="wl-controls">
      <button onClick={close}>{t("合上复写纸","Back")}</button>
      {proceed&&<button className="wl-swap" onClick={()=>rebook?ask(true):proceed(core)}>
        {rebook?t("改签选这枚","Rebook"):t("下次试这枚","Next stay")} ›
      </button>}
    </div>
  </section>;
}
