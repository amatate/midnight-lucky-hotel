/** @jsxImportSource react */
import { useState } from "react";
import { returnOffers, step, type Stay } from "../campaign";
import { partWarning, title, type T } from "../copy";
import type { PanelProps } from "../Panels";
import type { Part } from "../types";
import { art } from "./DeviceArt";
import { hook, needsPartner } from "./FirstFitting";
import { comparison } from "./ledger";
import "./return-tray.css";

export function ReturnStub({s,t,open}:{s:Stay;t:T;open:()=>void}){
  if(!returnOffers(s).length)return null;
  const old=s.machine.parts.at(-1)!;
  return <button className="cr-return" type="button" onClick={open} aria-haspopup="dialog">
    {art(old)}<span>{title(t,old)}{t(" · 三盘没触发"," · No hit in three")}</span>
    <b>{t("免费换件","Free swap")} ›</b>
  </button>;
}

// Compare the last paid round only. The action below opens Garden with that
// loadout; no part or replay is committed on the Standard side of the lift.
export function ReturnTray({s,t,send,close}:PanelProps&{close:()=>void}){
  const [picked,select]=useState<Part>();
  const tray=returnOffers(s);
  if(!tray.length)return null;
  const current=s.machine.parts.at(-1)!;
  const old=title(t,current);
  const active=picked&&tray.includes(picked)?picked:null;
  const past={...s,phase:"rest" as const,machine:s.spins[3]!.before};
  return <div className="cr-tray">
    <p>{t("澪：客人，"+old+"一次也没响？趁电梯还没到，免费换一件吧。旧件退回工房，房账照旧。",
      "Mio: The "+old+" never fired? I can trade it in before the lift comes. No charge. Your bill stays put.")}</p>
    <small>{t("只试已收的 #4–6，操作不变。不是花园房预报。","Replay #4–6 with your moves. Not a Garden forecast.")}</small>
    {tray.map(part=>{
      const garden=step(s,{type:"next",trade:part});
      const machine=garden.machine;
      const fit=comparison(past,machine,part);
      const late=fit?.rows.find(row=>row.delta&&row.to.ordinal!==fit.fired?.to.ordinal);
      const warning=partWarning(machine,part,t)||(needsPartner(machine,part)&&t("需另配能改图案的机件","Needs a symbol changer"));
      const note=!fit?t("无法重演","No replay"):!fit.fired?t("没触发","No trigger"):
        t("首次触发 #","First hit #")+fit.fired.to.ordinal;
      return <button type="button" key={part} className="cr-option" aria-pressed={active===part} onClick={()=>select(part)}>
        {art(part)}<b>{title(t,part)}</b><span>{note}</span>
        {fit?.fired&&<small className="cr-replay">{t("三盘合计 ","Total for three: ")}{fit.fromTotal} → {fit.toTotal}</small>}
        {fit?.fired&&late&&late.to.ordinal>fit.fired.to.ordinal&&<small>
          #{late.to.ordinal}{t(" 单盘 ",": ")}{late.from.payout} → {late.to.payout}
        </small>}
        <small>{t("花园房：","Garden: ")}{warning||hook(garden,t,part,machine)}</small>
      </button>;
    })}
    <button className="c-gold" type="button" disabled={!active} onClick={()=>active&&send({type:"next",trade:active})}>
      {active?t("换成","Trade for ")+title(t,active)+t(" · 上楼去花园房"," · To Garden"):t("先选一件","Pick a replacement")}
    </button>
    <button type="button" onClick={close}>{t("保留","Keep ")+old+t(" · 返回"," · Back")}</button>
  </div>;
}
