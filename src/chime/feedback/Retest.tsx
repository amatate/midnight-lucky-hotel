/** @jsxImportSource react */
import { useState } from "react";
import { playSfx,unlockAudio } from "@/presentation/audio";
import type { Stay } from "../campaign";
import { title,type T } from "../copy";
import type { Action,Machine,Part } from "../types";
import { NotchBoard } from "../lesson/NotchBoard";
import { describeTake } from "../lesson/encore-lines";
import { playName } from "./match";
import { eventNote,type Fitting } from "./ledger";
import { bellAccess,fittingOnPaper,type Move } from "./rebooking";

type Props={round:Stay;machine:Machine;part:Part;held:Fitting;t:T;reduce:boolean};

// Only the local comparison changes. The parent remounts the desk whenever
// the proposed setup changes, so a previous ring cannot migrate to a new kit.
export function Retest({round,machine,part,held,t,reduce}:Props){
  const [index,select]=useState(held.rows.indexOf(held.focus));
  const [move,place]=useState<Move>(null);
  const fit=move?fittingOnPaper(round,machine,part,move)??held:held;
  const {rows,fromTotal,toTotal}=fit;
  const ring=bellAccess(round,machine,index);
  const {from,to,event}=rows[index]!;
  const diff=toTotal-fromTotal;
  const used=rows.find(r=>r.to.action!=="keep");
  const name=title(t,part);
  const hit=rows.find(r=>r.event);
  function tryMove(action:Action){
    const next=action==="keep"||action===to.action?null:{index,action};
    const changed=next?fittingOnPaper(round,machine,part,next):held;
    if(!changed)return;
    place(next);
    unlockAudio();playSfx(!fit.fired&&changed.fired?"upgrade":"hold");
  }
  return <section className="weld-lesson rb-test" aria-label={t("改签旧票试装","Refit on old slips")}>
    <div className="rb-tally" role="status">
      <span>{t("旧票 · 装前 → 装后","Old slips · Before → After")}</span>
      <b data-loss={diff<0||undefined}>{fromTotal} → {toTotal} ({diff>0?"+":""}{diff})</b>
    </div>
    <div className="rb-tabs" role="group" aria-label={t("选一张旧票","Pick an old slip")}>
      {rows.map((row,i)=><button type="button" key={i} onClick={()=>select(i)} aria-pressed={i===index}
        data-hit={!!row.event||undefined}>
        #{i+1} · {playName(row.to.action,t)}<span>{row.from.payout===row.to.payout?
          row.to.payout:row.from.payout+" → "+row.to.payout}</span>
      </button>)}
    </div>
    <NotchBoard ticket={to} untouched={held.rows[index]!.to} core={machine.core}
      english={t("","en")==="en"} reduce={reduce} test={tryMove} allDevices/>
    <div className="rb-move">
      <span>{used?"#"+used.to.ordinal+" "+playName(used.to.action,t)+t(" · 可挪齿"," · Move it"):
        t("共用一齿，试拨一列","Try one nudge on any slip")}</span>
      {machine.core==="chapel"&&<button type="button" disabled={ring!=="both"} aria-pressed={to.action==="chime"}
        onClick={()=>tryMove("chime")}>{t("敲钟","Ring")}</button>}
      <button type="button" disabled={!used} onClick={()=>tryMove("keep")}>{t("全留","Hold all")}</button>
    </div>
    <div className="rb-explain" aria-live="polite">
      {ring==="before"&&<span className="rb-alert">{t("装后敲不了钟，不能同手对照。","Can’t ring after fitting. No fair comparison.")}</span>}
      {ring==="after"&&<span className="rb-alert">{t("装后才能敲钟，不能同手对照。","Only rings after fitting. No fair comparison.")}</span>}
      <div>#{to.ordinal} · {describeTake(to,t)}</div>
      <b>{name}</b> · {event?eventNote(t,to,event)+(event.amount?" +"+event.amount:""):
        hit?t("第 "+hit.to.ordinal+" 盘触发，点那张看看","Fired on #"+hit.to.ordinal+". Tap that slip."):
        t("这三盘没触发","No trigger on these slips")}
      {from.payout!==to.payout&&!event&&hit&&hit.to.ordinal<to.ordinal&&
        <span> · {t("后续分数变了","Later payout changed")}</span>}
    </div>
    <small>{t("两边用同一手。只装配件，不带走试分。","Same moves both ways. Only the part carries over.")}</small>
  </section>;
}
