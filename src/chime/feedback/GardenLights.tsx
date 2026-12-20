/** @jsxImportSource react */
import { pair, type Stay } from "../campaign";
import type { T } from "../copy";
import type { Effect, Lamp } from "../types";
import { arrow, deviceName, lights } from "./garden";
import "./garden.css";

export function GardenLights({effects,lamp,t,heading,banked=false}:{
  effects:readonly Effect[];lamp:Lamp;t:T;heading:string;banked?:boolean;
}){
  const {line,device,both}=lights(effects);
  const state=(on:boolean)=>on?t("亮","on"):t("灭","off");
  const first=arrow(lamp)+" "+t("斜线","Vine");
  const second=deviceName(t,device);
  return <span className="cg-lights" data-pair={both||undefined} data-banked={banked||undefined}
    role="img" aria-label={[heading,first+" "+state(line),second+" "+state(!!device)].join(" · ")}>
    <small aria-hidden="true">{heading}</small>
    <span className="cg-wire" aria-hidden="true">
      <span data-on={line||undefined}><i/>{first}</span>
      <span data-on={!!device||undefined}><i/>{second}</span>
    </span>
  </span>;
}

export function GardenPlate({s,next,t}:{s:Stay;next:Stay;t:T}) {
  const done=s.spins.find(pair);
  // A half-lit ticket cannot be carried over, even while the payout from
  // the previous spin counts up. Only a collected pair latches both lights.
  const pending=!done&&s.pending&&next.spins.length===s.spins.length+1?next.spins.at(-1):undefined;
  const label=done?t("✓ 同亮 · #","✓ Paired · #")+done.ordinal:
    pending&&pair(pending)?t("双灯齐 · 待收","Both lit · Bank"):
    pending?t("本盘 · 要同亮","This spin · Light both"):t("同一盘点亮","Light both in one spin");
  return <span className="ct-plate" data-room="1" data-complete={!!done||undefined}>
    <GardenLights effects={done?.effects??pending?.effects??[]} lamp={done?.lamp??s.lamp}
      heading={label} banked={!!done} t={t}/>
  </span>;
}

export function GardenSlip({review,t,open}:{
  review:import("./garden-review").GardenReview;t:T;open:(index:number)=>void;
}){
  const {ticket,kind}=review;
  const line=kind==="actual"?t("双灯齐","Both lit")+" · "+arrow(ticket.lamp!)+" + "+deviceName(t,lights(ticket.effects).device):
    kind==="flip"?t("如果先转斜枝灯？","What if you turned the vine first?"):
    kind==="same"?t("这盘能点亮两盏","Both were possible"):
    t("这盘只能亮一盏","Why only one light?");
  return <button className="cg-slip" type="button" onClick={()=>open(ticket.ordinal-1)}>
    <b>#{ticket.ordinal}</b>{" "}<span>{line}</span>{" "}<strong>{t("重演","Replay")} ›</strong>
  </button>;
}
