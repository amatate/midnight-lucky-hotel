/** @jsxImportSource react */
import {art} from "./DeviceArt";
import {meter, partWarning, title, type T} from "../copy";
import type {Effect, Machine} from "../types";
import {charge, dial, intention, signal, stamps, type BellState, type TartCue} from "./status";
import "./clockwork.css";
import "./cabinet-finish.css";
import "./deco-rack.css";

type Props = {
  machine:Machine;
  sockets?:number;
  preview?:Machine|undefined;
  before?:Machine|undefined;
  bell?:BellState;
  tart?:TartCue|null;
  hits:readonly Effect[];
  banking:boolean;
  disabled:boolean;
  t:T;
  onInspect:(slot?:number)=>void;
};

// The translucent lamp is only a projection. Filling the reservoir is a
// different event from cashing it in, even if both happen on the same ticket.
export function Clockwork({machine,preview,before,hits,t,disabled,banking,onInspect,tart,bell,sockets}:Props){
  const projected=preview??machine;
  const {core,parts}=machine;
  const ports=sockets===undefined?undefined:Math.min(4,Math.max(2,parts.length,Math.trunc(sockets)));
  const info=dial(t,machine,projected,hits,preview?machine.silver:before?.silver,
    bell&&{...bell,pending:!!preview});
  const label=title(t,core);
  const reading=info.message;
  const previewing=!!preview&&info.active;
  const current=meter(t,machine);
  // On settlement the machine is already the final one. Animate only lamps
  // that changed, never the ones carried over from the previous ticket.
  const prior=banking&&before&&before.core===core?charge(before):info.now;
  const coreLabel=[label,current,previewing?t("预览","Preview"):"",reading===current?"":reading].filter(Boolean).join(" · ");
  return <div className="c-devices clockwork" data-engine={core} data-sockets={ports}
    data-fitted={parts.length} data-banking={banking||undefined} data-forecast={!!preview||undefined}>
    <button className="c-core" disabled={disabled} aria-label={coreLabel} onClick={()=>onInspect()}
      data-lit={info.active||undefined} data-pay={info.bonus>0||undefined}>
      <span aria-hidden="true" className="cw-mount">{ports?<span className="cw-asset">{art(core)}</span>:<i className="cw-asset"/>}</span>
      <span className="cw-gauge">
        <b>{label} ›</b>
        <span className="cw-lights" aria-hidden="true">
          {Array.from({length:info.limit},(_,i)=><i key={i}
            data-switch={i<prior&&i>=info.now?"drain":i>=prior&&i<info.now?"fill":undefined}
            data-light={i<info.prev?i<info.now?"on":"spent":i<info.now?"incoming":"off"}/>)}
        </span>
        <small>{reading}</small>
      </span>
    </button>
    {!ports&&!parts.length&&<button className="c-set" onClick={()=>onInspect()} disabled={disabled}>
      <b>{t("改装台","Workshop")} ›</b><small>{intention(machine,t)}</small>
    </button>}
    {parts.map((id,slot)=>{
      const lit=hits.some(e=>e.source===id);
      const cue=id==="pastry"?tart:null;
      const note=cue?.warning??signal(projected,id,hits,t);
      const mode=id==="rivet"&&machine.rivetMode==="pin"?t("回钉","Re-pin"):null;
      return <button className="c-device" disabled={disabled} key={id} data-lit={lit||undefined} data-port={slot+1}
        data-warning={!!cue?.warning||note==="!"||undefined} aria-label={mode?title(t,id)+" · "+mode:title(t,id)} aria-description={cue?.text??partWarning(projected,id,t)??(note||undefined)}
        onClick={()=>onInspect(slot)}>
        {ports?<span className="dr-socket" aria-hidden="true">{art(id)}</span>:art(id)}
        {note&&<i>{note}</i>}
        <small>{mode??((ports??parts.length)>=3?t(...stamps[id]):title(t,id))}</small>
      </button>;
    })}
    {ports&&Array.from({length:ports-parts.length},(_,i)=>{
      const number=parts.length+i+1;
      return <button type="button" key={number} className="dr-empty" data-port={number}
        aria-label={t("空槽 "+number+" · 查看改装台配件册","Empty slot "+number+" · Inspect workshop catalog")}
        disabled={disabled} onClick={()=>onInspect(number-1)}>
        <span className="dr-socket" aria-hidden="true"/>
        <small>{!i?t("配件册 ›","Parts ›"):t("空槽 "+number,"Slot "+number)}</small>
      </button>;
    })}
  </div>;
}
