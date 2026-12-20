/** @jsxImportSource react */
import {art} from "./DeviceArt";
import {meter, partWarning, title, type T} from "../copy";
import type {Effect, Machine} from "../types";
import {dial, intention, signal, stamps, type TartCue} from "./status";
import "./clockwork.css";

type Props = {
  machine:Machine;
  preview?:Machine|undefined;
  before?:Machine|undefined;
  tart?:TartCue|null;
  hits:readonly Effect[];
  banking:boolean;
  disabled:boolean;
  t:T;
  onInspect:(slot?:number)=>void;
};

// The translucent lamp is only a projection. Filling the reservoir is a
// different event from cashing it in, even if both happen on the same ticket.
export function Clockwork({machine,preview,before,hits,t,disabled,banking,onInspect,tart}:Props){
  const projected=preview??machine;
  const {core,parts}=machine;
  const info=dial(t,machine,projected,hits,preview?machine.silver:before?.silver);
  const label=title(t,core);
  const reading=info.message;
  const previewing=!!preview&&info.active;
  const current=meter(t,machine);
  const coreLabel=[label,current,previewing?t("预览","Preview"):"",reading===current?"":reading].filter(Boolean).join(" · ");
  return <div className="c-devices clockwork" data-engine={core}
    data-fitted={parts.length} data-banking={banking||undefined} data-forecast={!!preview||undefined}>
    <button className="c-core" disabled={disabled} aria-label={coreLabel} onClick={()=>onInspect()}
      data-lit={info.active||undefined} data-pay={info.bonus>0||undefined}>
      <span aria-hidden="true" className="cw-mount"><i className="cw-asset"/></span>
      <span className="cw-gauge">
        <b>{label} ›</b>
        <span className="cw-lights" aria-hidden="true">
          {Array.from({length:info.limit},(_,i)=><i key={i}
            data-light={i<info.prev?i<info.now?"on":"spent":i<info.now?"incoming":"off"}/>)}
        </span>
        <small>{reading}</small>
      </span>
    </button>
    {!parts.length&&<button className="c-set" onClick={()=>onInspect()} disabled={disabled}>
      <b>{t("改装台","Workshop")} ›</b><small>{intention(machine,t)}</small>
    </button>}
    {parts.map((id,slot)=>{
      const lit=hits.some(e=>e.source===id);
      const cue=id==="pastry"?tart:null;
      const note=cue?.warning??signal(projected,id,hits,t);
      return <button className="c-device" disabled={disabled} key={id} data-lit={lit||undefined}
        data-warning={!!cue?.warning||note==="!"||undefined} aria-label={title(t,id)} aria-description={cue?.text??partWarning(projected,id,t)??(note||undefined)}
        onClick={()=>onInspect(slot)}>
        {art(id)}
        {note&&<i>{note}</i>}
        <small>{parts.length>=3?t(...stamps[id]):title(t,id)}</small>
      </button>;
    })}
  </div>;
}
