/** @jsxImportSource react */
import { useLayoutEffect, useRef, useState } from "react";
import { ROOMS, type Stay, type Ticket } from "../campaign";
import { score } from "../score";
import { title, type T } from "../copy";
import { ChimeDrums } from "../ChimeDrums";
import { routeName } from "./panorama";
import { playName } from "./match";
import { compareWeld, onWeldLine, type Seam } from "./weld";
import "./weld.css";

const signed=(n:number)=>n>0?"+"+n:String(n);
type Props={s:Stay;ticket:Ticket;marks:Seam[];t:T;pending?:boolean};

function origin(mark:Seam,t:T) {
  if(mark.from){
    const room=ROOMS[mark.from.room]!;
    return t(room.zh,room.en)+" #"+mark.from.ordinal+t(" 焊的星"," weld");
  }
  return mark.kind==="fixed"?t("铃线 · 焊入轮带","Bell line · Lasting Wild"):t("拨入铃 · 只焊这盘","Bell nudged in · One spin");
}

export function WeldSlip({s,t,ticket,marks,pending=false}:Props){
  const [index,select]=useState(0);
  const seam=marks[index]??marks[0];
  if(!seam)return null;
  const {alt,net,rows}=compareWeld(s,ticket,seam);
  const kept=typeof ticket.action==="number"?score(ticket.before,ticket.stops,"keep",ROOMS[s.room]!.bet,
    ticket.ordinal%3===0,ticket.lamp,ticket.gear,s.rules):null;
  const [x,y]=seam.cell;
  const english=t("","en")==="en";
  const changes=rows.map(r=>title(t,r.source)+" "+signed(r.delta)).join(" · ");
  const paths=ticket.lines.filter(l=>l.cells[x][1]===y).map(l=>l.lineId);
  const baseline=seam.from?t("无旧星","No old star"):t("不焊","No weld");
  const selected=seam.from&&alt.grid[x][y]==="wild"?
    t("换回铃后，这一手又把它焊上了。","Back to a bell, then welded again on this move."):
    seam.from?t("旧星换回铃，焊点不退。","Replace this old star with a bell. Weld quota stays spent."):
    t("只撤这一焊。","Skip only this weld.");
  return <section className="ws-slip">
    <header><b>{t("莉卡的工单","Rika’s work order")} · #{ticket.ordinal}</b>
      <span>{playName(ticket.action,t)} · {pending?t("预览未收","Not banked"):t("已收","Banked")}</span></header>
    {marks.length>1&&<div className="ws-choose">
      {marks.map((mark,i)=><button type="button" key={i} onClick={()=>select(i)}
        aria-pressed={mark===seam}>{origin(mark,t)}</button>)}
    </div>}
    <div className="ws-name"><b>{origin(seam,t)}</b>
      <span>{onWeldLine(ticket,seam)?routeName(paths,t):t("没搭上线","Not on a line")}</span></div>
    {kept&&<div className="ws-baseline"><span>{t("原盘","Hold")} <em>{kept.payout}</em></span><b>→</b>
      <span>{t(playName(ticket.action,t)+"·","")}{baseline} <em>{alt.payout}</em></span><b>→</b><span>{t("有焊星","Welded")} <em>{ticket.payout}</em></span></div>}
    <div className="ws-panels">
      {[alt,ticket].map((slip,i)=><div key={i}>
        <div className="ws-frame">
          <ChimeDrums grid={slip.grid} english={english} highlighted={slip.lines} marked={[seam.cell]}
            lightweight spinning={false} reducedMotion preview={null} spinId={ticket.ordinal}/>
        </div>
        {!kept&&<span>{i?t("有焊星","Welded"):baseline}<b> {slip.payout}</b></span>}
      </div>)}
    </div>
    <div role="status" className="ws-net" data-sign={Math.sign(net)}>
      <b>{net?t("焊星净差 ","Weld delta ")+signed(net):t("本盘同分","Same score")}</b>
      {changes&&<span>{changes}</span>}
    </div>
    <small>{selected}{t("同盘试算，不改账。"," This spin only. No ledger change.")}</small>
  </section>;
}

export function WeldFootnote(props:Props){
  const [open,expand]=useState(false);
  const fold=useRef<HTMLDetailsElement>(null);
  useLayoutEffect(()=>{
    if(open)fold.current?.scrollIntoView?.({block:"nearest",behavior:"instant"});
  },[open]);
  if(!props.marks.length)return null;
  return <details ref={fold} className="ws-fold" onToggle={e=>expand(e.currentTarget.open)}>
    <summary>{props.t("看焊星差额","Compare welds")} · #{props.ticket.ordinal}</summary>
    {open&&<WeldSlip {...props}/>}
  </details>;
}
