/** @jsxImportSource react */
import {useEffect,useRef,useState} from "react";
import type {Ticket} from "../campaign";
import {title,type T} from "../copy";
import type {Machine,Source} from "../types";
import {charge,recheckName,stamps} from "./status";
import {counterAt,type Beat} from "./cash-beats";
import {receiptDevices} from "./prize-tiers";
import "./cash-rail.css";

function stamp(source:Source,t:T){
  switch(source){
    case "kitchen":return t("开桶","Jam");
    case "security":return t("回收","Scrap");
    case "chapel":return t("敲钟","Ring");
    case "repair":return t("工钱","Wages");
    case "recheck":return t("重验","Recheck");
    case "base":case "lamp":return title(t,source);
    default:return t(...stamps[source]);
  }
}

export function Tally({ticket,beats,reduce}:{ticket:Ticket;beats:readonly Beat[];reduce:boolean}){
  const [count,setCount]=useState(()=>counterAt(beats,0));
  const amount=ticket.payout;
  useEffect(()=>{
    if(reduce||counterAt(beats,0)===amount)return;
    const start=performance.now();
    let id=requestAnimationFrame(function tick(now){
      const next=counterAt(beats,now-start);
      setCount(next);
      if(next<amount&&!document.hidden)id=requestAnimationFrame(tick);
    });
    return ()=>cancelAnimationFrame(id);
  },[reduce,beats,amount]);
  // Announce the bank once, not every frame.
  if(!amount)return <>0</>;
  return <span className="cr-count" role="img" aria-label={"+"+amount}>+{reduce?amount:count}</span>;
}

// Light the *physical* sockets in receipt order (not slot order). Keep the
// static data-lit state as the fallback, including on low-end devices.
function useLamps(ticket:Ticket,quiet:boolean){
  const rail=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const rack=rail.current?.closest(".chime:not([data-reduce],[data-light]) .c-cabinet[data-deco]")
      ?.querySelector(".clockwork[data-banking]");
    if(!rack||quiet||document.hidden||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
    const sequence=receiptDevices(ticket);
    if(!ticket.payout||sequence.length<2)return;
    const lamps:Animation[]=[];
    sequence.forEach((device,i)=>{
      const slot=ticket.before.parts.findIndex(id=>id===device);
      const selector=device===ticket.before.core?".c-core .cw-mount":'[data-port="'+(slot+1)+'"] .dr-socket';
      const light=rack.querySelector(selector);
      if(!light?.animate)return;
      lamps.push(light.animate([
        {boxShadow:"0 0 0 0 transparent"},
        {boxShadow:"0 0 0 2px #fff7d0,0 0 13px 3px #ffbf54c4",offset:.25},
        {boxShadow:"0 0 0 0 transparent"}
      ],{delay:i*Math.min(145,340/(sequence.length-1)),duration:225,easing:"ease-out"}));
    });
    const stop=()=>lamps.forEach(a=>a.cancel());
    document.addEventListener("visibilitychange",stop);
    window.addEventListener("pagehide",stop);
    return ()=>{stop();document.removeEventListener("visibilitychange",stop);window.removeEventListener("pagehide",stop)};
  },[ticket,quiet]);
  return rail;
}

export function CashRail({ticket,machine,beats,t,quiet=false}:{ticket:Ticket;machine:Machine;beats:readonly Beat[];t:T;quiet?:boolean}){
  const ref=useLamps(ticket,quiet);
  const links=ticket.payout?receiptDevices(ticket).length:0;
  const prev=charge(ticket.before),now=charge(machine);
  const stored=now>prev;
  const resource={kitchen:t("果酱","Jam"),security:t("废料","Scrap"),repair:t("焊点","Weld"),chapel:t("钟声","Chime")}[machine.core];
  const extra=stored&&beats.length<3;
  return <>
  <div className="c-keys cr-tape" ref={ref} data-quiet={quiet||undefined}>
    {beats.map(({entries,from,to,at},i)=>
      <span key={i} style={{animationDelay:at+"ms"}}>
        {entries.length>1?t("另 "+entries.length+" 项",entries.length+" more"):entries[0]!.source==="recheck"
          ?recheckName(ticket.effects,t,ticket.before.paint,ticket.grid):stamp(entries[0]!.source,t)}
        <b>+{to-from}</b>
      </span>)}
    {extra&&<span data-stored="true">{resource}<b>{prev} → {now}</b></span>}
    {!beats.length&&!extra&&<span data-empty="true">{t("本盘未得分","No points")}</span>}
  </div>
  {links>=2&&!quiet&&<span className="cr-links">{t(links+" 件连锁",links+" linked")}</span>}
  </>;
}
