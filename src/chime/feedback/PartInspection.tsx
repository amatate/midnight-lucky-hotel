/** @jsxImportSource react */
import { useId, useState, type ReactNode } from "react";
import type { Stay } from "../campaign";
import { partWarning, rule, title, type T } from "../copy";
import { PARTS, type Part } from "../types";
import { art } from "./DeviceArt";
import { needsPartner } from "./FirstFitting";
import { eventNote, partStatus } from "./ledger";
import { stamps } from "./status";
import "./part-inspection.css";

export function PartStrip({parts,t,inspect}:{parts:readonly Part[];t:T;inspect:(i:number)=>void}) {
  return <div className="ci-strip" role="group" aria-label={t("查看已装配件","Inspect fitted parts")}>
    {parts.map((part,i)=><button key={part} type="button" onClick={()=>inspect(i)}
      aria-label={t("查看第 "+(i+1)+" 槽","Inspect slot "+(i+1))+" · "+title(t,part)}>
      <span>{i+1}</span>{art(part)}{title(t,part)}
    </button>)}
  </div>;
}

// Browsing has no command port. A preview is neither a fitted part nor a
// discovery: even its last-hit receipt only appears for installed pieces.
export function PartAlbum({s,t,browse=false}:{s:Stay;t:T;browse?:boolean}){
  const [open,setOpen]=useState(browse||!s.machine.parts.length);
  const [selected,select]=useState<Part>();
  const parts=s.machine.parts;
  const slot=selected===undefined?-1:parts.indexOf(selected);
  const id=useId();
  const label=t("配件册","Part album");
  return <section className="ci-album" aria-label={label}>
    <button type="button" aria-expanded={open} aria-controls={id} className="ci-toggle" onClick={()=>setOpen(!open)}>
      <b>{label}</b>
      <span>{PARTS.length} {t("件 · "," parts · ")}{open?t("收起","Close"):t("展开","Browse")}</span>
    </button>
    <div id={id} hidden={!open}>
      {open&&<>
        <div className="ci-grid" role="group" aria-label={t("点配件查看效果","Choose a part to see its effect")}>
          {PARTS.map(part=>{
            const fitted=parts.includes(part);
            return <button type="button" key={part} aria-pressed={selected===part}
              onClick={()=>select(part)} aria-controls={id+"-read"}
              aria-label={title(t,part)+(fitted?t(" · 已装"," · Fitted"):t(" · 仅预览"," · Preview only"))}>
              {art(part)}{t(...stamps[part])}
              {fitted&&<span aria-hidden="true">✓</span>}
            </button>;
          })}
        </div>
        <div className="ci-read" id={id+"-read"} aria-live="polite" aria-atomic="true">
          {!selected?<small>{t("点图看效果 · ✓ 已装","Tap for details · ✓ Fitted")}</small>
            :slot>=0?<PartInspection s={s} t={t} index={slot} part={selected}/>
            :<article className="ci-preview" aria-label={title(t,selected)}>
              <b>{title(t,selected)}</b>
              <small>{t("未装 · 仅预览","Not fitted · Preview only")}</small>
              <p>{rule(t,selected,s.rules)}</p>
              {s.rules===10&&selected==="lacquer"&&<p>{t("点漆：","Dab: ")}{rule(t,selected,10,"dab")}</p>}
              {s.rules===10&&selected==="rivet"&&<p>{rule(t,selected,10,"coat","pin")}</p>}
            </article>}
        </div>
      </>}
    </div>
  </section>;
}

type Props={s:Stay;t:T;part:Part;index:number;children?:ReactNode};

export function PartInspection({s,t,part,index,children}:Props){
  const m=s.machine;
  const warning=partWarning(m,part,t)||(needsPartner(m,part)&&t("还缺能改图案的配件","Needs a symbol changer"));
  const status=part==="lacquer"&&m.paint==="dab"&&m.used.includes(part)
    ?t("点漆 · 本回合已用","Dab · used this round")
    :partStatus(t,m,part,s);
  // Only settled tickets from this attempt. A part can move between slots;
  // identify it by its effect, never by position or by the total on a slip.
  const last=s.spins.findLast(ticket=>ticket.effects.some(e=>e.source===part));
  const effect=last?.effects.find(e=>e.source===part);
  return <article className="c-part ci-plate" aria-label={title(t,part)}>
    <div className="ci-face">
      {art(part)}
      <div>
        <small>{t("配件槽 ","Slot ")}0{index+1}</small>
        <h3>{title(t,part)}</h3>
        {warning&&<strong className="c-warn">{warning}</strong>}
        {(status||!warning)&&<strong className="cl-status">{status||t("等待触发","Awaiting trigger")}</strong>}
      </div>
    </div>
    <p>{rule(t,part,s.rules,m.paint,m.rivetMode)}</p>
    <div className="ci-slip">
      {last&&effect?<><b>{t("本房最近触发","Last hit here")} #{last.ordinal}</b>
        <strong>{effect.amount?t("本件 +","Part +")+effect.amount:t("无直接加分","No direct points")}</strong>
        <span>{eventNote(t,last,effect)}</span></>:t("本房还没触发过","Not triggered in this room yet")}
    </div>
    {children}
  </article>;
}
