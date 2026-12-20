/** @jsxImportSource react */
import { useState } from "react";
import { allowance, burst, deficit, met, roomAt, steady, type Command, type Stay, type Ticket } from "../campaign";
import { mission, type T } from "../copy";
import { Portrait } from "../story/Portrait";
import { result, scoreName } from "./match";
import { rivalSlips } from "./rival";
import "./match-board.css";

type Props = {s:Stay;t:T};
const eventName=(mode:Stay["contract"],t:T)=>mode==="burst"?t("爆发","Burst"):t("稳定","Steady");

export function MatchPlate({s,next,t}:{s:Stay;next:Stay;t:T}){
  const quiet=s===next, won=met(s), qualified=!won&&met(next);
  const b=roomAt(s).bet;
  const high=s.contract==="burst";
  const metric=high?burst:steady;
  const target=high?3*b:3;
  const ticks=(n:number)=>high?Math.min(3,Math.floor(n/b)):Math.min(3,n);
  const before=metric(s), after=metric(next);
  const status=won?"✓ ":qualified?t("待收 ","Bank "):"";
  const number=before+(before!==after?" → "+after:"");
  const text=status+(high?t("最高 ","Best "):"≥"+b+" · ")+number+(won?"":"/"+target);
  const tally=result(s.spins,rivalSlips(s),s.contract,b);
  const board=t("你 ","You ")+tally.you+"  :  "+tally.she+t(" 赤音"," Akane");
  const due=deficit(next);
  const fee=due?(quiet?t("差 ","Due "):t("收后差 ","After: −"))+due+
    (allowance(next)?t(" · 可补 "," · Top-up ")+Math.min(allowance(next),due):""):
    quiet?t("房费已够","Fee met"):t("收下够房费","Bank · fee met");
  return <span className="ct-plate cm-plate" data-complete={won||undefined} data-room="3"
    role="img" aria-label={eventName(s.contract,t)+" · "+text+" · "+fee+" · "+board}>
    <small aria-hidden="true">{text}</small>
    <span className="cm-scale" data-burst={high||undefined} aria-hidden="true">{[1,2,3].map(i=>
      <i key={i} data-state={ticks(before)>=i?"lit":ticks(after)>=i?"preview":"idle"}/>)}</span>
    <small className="cm-pocket" aria-hidden="true">{board}</small>
    <small aria-hidden="true">{fee}</small>
  </span>;
}

export function MatchSettings({s,t,send}:{send:(c:Command)=>void}&Props){
  const [warn,setWarn]=useState(false);
  const bet=roomAt(s).bet;
  const arrival=!s.spins.length;
  const atBreak=s.phase==="rest"&&!arrival;
  const canChange=s.phase==="ready"&&arrival || atBreak&&!s.changed;
  const other:Stay={...s,contract:s.contract==="burst"?"steady":"burst"};
  const dangerous=atBreak&&met(s)&&!met(other);
  const slips=rivalSlips(s);
  const change=()=>{setWarn(false);send({type:"contract"})};
  return <div className="cm-settings">
    {arrival&&s.phase==="rest"?<p>{t("先试装，回到机台点房名就能选题。","Refit first. Then tap the room name to pick the task.")}</p>:arrival&&<div className="cm-intro"><Portrait actor="akane" expression={0} id="contest" english={t("zh","en")==="en"}/>
      <span><b>{t("赤音 · 隔窗赛","Akane · Across the glass")}</b>
      {t("比最高分，还是比谁拿够 "+bet+" 的次数多？你挑。","Best spin or most wins of "+bet+"? Your call.")}</span>
    </div>}
    <div className="cm-contracts">{(["burst","steady"] as const).map(mode=>{
      const active=mode===s.contract;
      const completed=met(active?s:other);
      const {you,she}=result(s.spins,slips,mode,bet);
      const label=active?t("当前委托","Current task"):mode==="steady"?t("改为稳定三次","Switch to three steady wins"):t("改为单次爆发","Switch to one burst");
      return <button type="button" key={mode} aria-disabled={active||!canChange} aria-pressed={active}
        aria-label={label+" · "+eventName(mode,t)+" · "+mission(t,active?s:other)+(arrival?"":t(" · 你 "," · You ")+you+t(" 赤音 "," Akane ")+she)}
        onClick={()=>!active&&canChange&&(dangerous?setWarn(true):change())}>
        <b>{active?"◆ ":""}{eventName(mode,t)}{completed?" ✓":""}</b>
        <span>{mode==="burst"?t("一盘 ≥","One ≥")+3*bet:t("三盘各 ≥","Three ≥")+bet}</span>
        {!arrival&&<small>{t("你 ","You ")}{you} · {t("赤音 ","Akane ")}{she}</small>}
        {!active&&canChange?<strong>{atBreak&&completed?t("改选即达标","Switch · met"):t("改选","Switch")}</strong>:
          active?<strong>{completed?t("已完成","Met"):t("已选","Selected")}</strong>:null}
        <span className="cm-sr">{mission(t,active?s:other)}</span>
      </button>;
    })}</div>
    {warn&&dangerous&&<div className="cm-warning" role="alert">
      <span>{t("原委托已经完成。换掉它就得补另一项，不能换回。","Your current task is complete. Switch and you’ll have to meet the other one. No undo.")}</span>
      <button type="button" onClick={()=>setWarn(false)}>{t("保留原题","Keep task")}</button>
      <button type="button" onClick={change}>{t("仍要改题","Switch anyway")}</button>
    </div>}
    {arrival?<p>{t("只看你选的委托和房费，不必赢赤音。开转前随便换，中场能改一次，旧分也算。","Meet your chosen task and pay the fee. Beating Akane is optional. Pick freely before spinning, then switch once at halftime. Old scores count.")}</p>:
      atBreak?<p>{s.changed?t("已改题 · 前三盘也算，不能再换。","Switched · all spins count. No more changes."):
        t("中场只能改一次，前三盘也算。赢赤音不抵房费。","One switch. Earlier spins count. The match doesn’t pay the fee.")}</p>:null}
  </div>;
}

export function MatchLink({s,t,open,slips}:{open:()=>void;slips:readonly Ticket[]}&Props){
  const {you,she,lead}=result(s.spins,slips,s.contract,roomAt(s).bet);
  const end=s.spins.length===roomAt(s).tickets;
  const verdict=!lead?t("平手","Tie"):end?(lead>0?t("你赢了","You won"):t("赤音赢","Akane won")):
    lead>0?t("你领先","You lead"):t("赤音领先","Akane leads");
  return <button className="cm-link" type="button" onClick={open}>
    <span>{scoreName(s.contract,roomAt(s).bet,t)} · {verdict}
      {end&&<strong>{t("你 ","You ")}{you}　{t("赤音 ","Akane ")}{she}</strong>}
    </span>
    <span>{t("翻练习单","Match slips")} ›</span>
  </button>;
}
