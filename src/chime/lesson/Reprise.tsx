/** @jsxImportSource react */
import { useMemo, useState } from "react";
import { CORES, canRing, roomAt, type Ticket, type Stay } from "../campaign";
import { meter, title, translateFor } from "../copy";
import type { Core, Action } from "../types";
import { score } from "../score";
import { ChimeDrums } from "../ChimeDrums";
import { flightOf } from "../feedback/PinFlight";
import { GardenLights } from "../feedback/GardenLights";
import { arrow, lights } from "../feedback/garden";
import { reviewTicket } from "../feedback/garden-review";
import { receiptLine } from "../feedback/status";
import { inscription } from "../keepsakes/inscription";
import "./weld-challenge.css";
import "./clock-challenge.css";

// The comparison borrows a single ticket, including the actual meters, notch,
// temporary flags and equipment *before* settlement. No counterfactual future.
export function replayTicket(s:Stay,ticket:Ticket,core:Core,move:Action,lamp=ticket.lamp) {
  const machine={...ticket.before,core};
  const ring=canRing({...s,machine,pending:ticket.stops,gear:ticket.gear});
  const action=!ticket.gear||move==="chime"&&!ring?"keep":move;
  const result=score(machine,ticket.stops,action,roomAt(s).bet,ticket.ordinal%3===0,lamp,ticket.gear,s.rules);
  return {machine,ring,action,result};
}

export function Reprise({s,ticket,english,reduce,onClose,onTry}:{
  s:Stay; ticket:Ticket; english:boolean; reduce:boolean; onClose:()=>void; onTry:((core:Core)=>void)|undefined
}){
  const t=translateFor(english);
  const [core,swap]=useState(ticket.before.core);
  const [move,tryMove]=useState<Action>(ticket.action);
  const [lamp,turn]=useState(ticket.lamp);
  const review=useMemo(()=>ticket.lamp?reviewTicket(s,ticket):undefined,[s,ticket]);
  const {machine,ring,action,result}=replayTicket(s,ticket,core,move,lamp);
  const changed=core!==ticket.before.core;
  const turned=lamp!==ticket.lamp;
  const {both,line,device}=lights(result.effects);
  const answer=review&&(review.kind==="same"||review.kind==="flip")?review.answer:undefined;
  const original=()=>{swap(ticket.before.core);tryMove(ticket.action);turn(ticket.lamp)};
  const comment=()=>{
    if(changed)return t("试装机芯 · 不改原票","Different core · trial only");
    if(both&&turned)return t("双灯齐 · 须提前转灯","Both lit · turn before drawing");
    if(both)return review?.kind==="actual"&&ticket.action===action
      ?t("这就是你收下的双灯","Both lit on your real slip"):t("原方向，两盏都亮了","Both lit in the original direction");
    if(review?.kind==="single")return t("原配置最多亮一盏，没漏掉解法","One light possible. You missed nothing.");
    if(turned)return t("假设开转前换方向","As if turned before the spin");
    if(review?.kind==="flip")return t("原方向无解，试着转灯","Try turning the vine first");
    if(line)return t("只中斜线，还缺机件","Vine only · need a device");
    if(device)return t("机件亮了，还缺绿标连线","Device only · need the marked line");
    return t("两盏都没亮","Neither light is on");
  };
  const delta=result.payout-ticket.payout;
  const note=inscription({room:s.room,spin:{...result,action,ordinal:ticket.ordinal},total:result.payout,topup:0},t);
  return <section className="weld-lesson clock-lesson ck-reprise" data-garden={!!lamp||undefined} data-success={lamp&&both||undefined}>
    <div className="cc-cores" role="group" aria-label={t("试装机芯","Try a core")}>
      {CORES.map(c=><button key={c} type="button" aria-pressed={c===core} onClick={()=>swap(c)}>
        {c==="kitchen"?t("厨房","Kitchen"):title(t,c)}
      </button>)}
    </div>
    <div className="wl-intro">
      <div><small>#{ticket.ordinal} · {title(t,ticket.before.core)} +{ticket.payout}　{t("只试这一盘","One spin only")}</small>
        <b>{meter(t,machine)}{meter(t,result.machine)!==meter(t,machine)?" → "+meter(t,result.machine):""}</b>
      </div>
      <output aria-live="polite">{result.payout} <small>{delta>0?"+":""}{delta||"±0"}</small></output>
    </div>
    {lamp&&<div className="cg-remix">
      <GardenLights lamp={lamp} t={t} heading={turned?t("假如提前转灯","If turned first"):t("原票方向","Original direction")} effects={result.effects}/>
      <button type="button" aria-pressed={turned} onClick={()=>turn(lamp==="diagonal-up"?"diagonal-down":"diagonal-up")}>
        {turned?t("还原方向","Undo turn"):t("试转灯","Try turning")} <span>{arrow(lamp)} → {lamp==="diagonal-up"?"↘":"↗"}</span>
      </button>
    </div>}
    <div className="wl-board">
      <ChimeDrums flight={flightOf({...result,action})} lightweight vine={lamp} grid={result.grid} strips={machine.reels} spinning={false} reducedMotion={reduce}
        english={english} highlighted={result.lines} preview={typeof action==="number"?action:null}
        marked={result.effects.filter(e=>e.source!=="base"&&e.source!=="lamp"&&e.source!=="recheck").flatMap(e=>e.cells??[])}
        spinId={ticket.ordinal} onColumn={ticket.gear?tryMove:undefined} onSwipe={ticket.gear?tryMove:undefined}/>
    </div>

    {ticket.gear?<div className="wl-nudges">
      {([0,1,2] as const).map(i=><button key={i} type="button" aria-pressed={i===action} onClick={()=>tryMove(i)}>
        ↑ {[t("拨左","Left"),t("拨中","Middle"),t("拨右","Right")][i]}</button>)}
    </div>:<small>{t("这盘开转前，齿已经用完了。","No notch left at this spin.")}</small>}
    <div className="wl-controls" data-ring={ring||undefined}>
      {ticket.gear&&<button type="button" aria-pressed={action==="keep"} onClick={()=>tryMove("keep")}>{t("原盘","Hold")}</button>}
      {ring&&<button type="button" aria-pressed={action==="chime"} onClick={()=>tryMove("chime")}>{t("敲钟","Ring")}</button>}
      <button type="button" onClick={original}>{t("还原当时","Original")}</button>
    </div>
    <div className="cc-note" role="status">
      <b>{lamp?comment():note.heading}</b>
      <span>{receiptLine(result.effects,t,machine.paint,result.grid)}</span>
    </div>
    <div className="wl-controls">
      <button type="button" onClick={onClose}>{t("返回","Back")}</button>
      {answer&&!onTry&&<button type="button" className="wl-swap" onClick={()=>{
        swap(ticket.before.core);turn(answer.lamp);tryMove(answer.action);
      }}>{review?.kind==="flip"?t("看转向示例","Show a turn"):t("看当时的解法","Show solution")}</button>}
      {onTry&&<button type="button" className="wl-swap" onClick={()=>onTry(core)}>{t("下次试这枚","Try next stay")}</button>}
    </div>
  </section>;
}
