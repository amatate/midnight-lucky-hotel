/** @jsxImportSource react */
import {useEffect,useState} from "react";
import type {Ticket} from "../campaign";
import {title,type T} from "../copy";
import type {Machine,Source} from "../types";
import {charge,stamps} from "./status";
import {counterAt,type Beat} from "./cash-beats";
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

export function CashRail({ticket,machine,beats,t}:{ticket:Ticket;machine:Machine;beats:readonly Beat[];t:T}){
  const prev=charge(ticket.before),now=charge(machine);
  const stored=now>prev;
  const resource={kitchen:t("果酱","Jam"),security:t("废料","Scrap"),repair:t("焊点","Weld"),chapel:t("钟声","Chime")}[machine.core];
  const extra=stored&&beats.length<3;
  return <div className="c-keys cr-tape">
    {beats.map(({entries,from,to,at},i)=>
      <span key={i} style={{animationDelay:at+"ms"}}>
        {entries.length>1?t("另 "+entries.length+" 项",entries.length+" more"):stamp(entries[0]!.source,t)}
        <b>+{to-from}</b>
      </span>)}
    {extra&&<span data-stored="true">{resource}<b>{prev} → {now}</b></span>}
    {!beats.length&&!extra&&<span data-empty="true">{t("本盘未得分","No points")}</span>}
  </div>;
}
