/** @jsxImportSource react */
import { useState } from "react";
import { CORES } from "../campaign";
import { meter, rule, title, type T } from "../copy";
import { art } from "../feedback/DeviceArt";
import { PARTS, type Machine, type Part } from "../types";
import { TuningBench } from "../TuningBench";
import { PaintSelector } from "../feedback/PaintSelector";
import { RivetSelector, type RivetMode } from "../feedback/RivetSelector";
import { tune } from "../tuning";

import { partWarning as tip } from "../copy";

export function LabBench({initial,initialSlot,english,t,apply}:{initial:Machine;initialSlot:number;english:boolean;t:T;apply:(m:Machine)=>void}) {
  const [machine,setMachine]=useState(initial);
  const [slot,setSlot]=useState(initialSlot);
  const {core,parts}=machine;
  const [picked,setPicked]=useState<Part>(parts[slot]??"infection");
  const [draftRivet,setRivet]=useState<RivetMode|null>(null);
  const rivetMode=draftRivet??(core==="security"?"pin":"loose");
  const choosingRivet=picked==="rivet"&&!parts.includes("rivet");
  const selected=parts[slot];
  function install(part:Part) {
    const order=[...parts];
    if(order.includes(part))return;
    order[slot]=part;
    const next={...machine,parts:order};
    if(part==="rivet"){
      if(rivetMode==="pin")next.rivetMode=rivetMode;
      else delete next.rivetMode;
    }
    setMachine(next);
    setSlot(Math.min(order.length,3));
  }
  function move(by:number) {
    if (!selected) return;
    const dest=slot+by, order=[...parts];
    if (dest<0 || dest>=order.length) return;
    order[slot]=order[dest]!;
    order[dest]=selected;
    setMachine({...machine,parts:order});
    setSlot(dest);
  }
  return <>
    <div className="lab-row lab-cores">{CORES.map(id=>
      <button key={id} aria-pressed={core===id} onClick={()=>setMachine({...machine,core:id})}>
        {art(id)}{title(t,id)}
      </button>)}</div>
    <p><b>{meter(t,machine)}</b>　{rule(t,core,10,machine.paint,machine.rivetMode)}</p>
    <h3>{t("从左往右触发","Fires left to right")}</h3>
    <div className="lab-row lab-parts">{[0,1,2,3].map(i=>{
      const p=parts[i];
      return <button key={i} aria-pressed={slot===i} disabled={i>parts.length}
        onClick={()=>{setSlot(i); if (p) setPicked(p);}}>
        {p?art(p):<span>＋</span>}{p?title(t,p):t("槽位 ","Slot ")+(i+1)}
      </button>;
    })}</div>
    {selected&&<>
      <div className="lab-row">
        <button disabled={!slot} onClick={()=>move(-1)}>{t("← 提前","← Earlier")}</button>
        <button disabled={slot>=parts.length-1} onClick={()=>move(1)}>{t("推后 →","Later →")}</button>
        <button onClick={()=>setMachine({...machine,parts:parts.filter(id=>id!==selected)})}>{t("卸下","Remove")}</button>
      </div>
      <p>{rule(t,selected,10,machine.paint,machine.rivetMode)}</p>
    </>}
    {parts.flatMap(p=>{const note=tip(machine,p,t);
      return note?[<strong className="lab-warn" key={p}>{title(t,p)} · {note}</strong>]:[];
    })}
    {parts.includes("infection")&&<p>{machine.rooted?
      t("本台已扎根，后续只在当转传染。","This machine has rooted. Further spreads last one spin."):
      t("整场试机只能永久扎根一次。","One permanent root per trial.")}</p>}
    {parts.includes("lacquer")&&<PaintSelector mode={machine.paint??"coat"} choose={paint=>setMachine({...machine,paint})} t={t}/>}
    {parts.includes("rivet")&&<RivetSelector mode={machine.rivetMode??"loose"} choose={rivetMode=>setMachine({...machine,rivetMode})} t={t}/>}
    {parts.includes("supper")&&<button onClick={()=>setMachine({...machine,meal:machine.meal==="fruit"?"other":"fruit"})}>
      {t("夜班餐车 · ","Night cart · ")}{machine.meal==="fruit"?t("水果","Fruit"):t("非水果","Non-fruit")} ↔</button>}
    <details className="lab-stock" open={!initial.parts.length}>
      <summary>{t("配件箱 · 可装 ","Parts crate · ")}{4-parts.length}{t(" 件"," free slots")}</summary>
      <div className="lab-mosaic">{PARTS.map(id=>
        <button key={id} aria-pressed={picked===id} onClick={()=>setPicked(id)}>
          {art(id)}{title(t,id)}{parts.includes(id)?" ✓":""}
        </button>)}</div>
      {choosingRivet&&<RivetSelector mode={rivetMode} t={t} choose={setRivet}/>}
      <p>{rule(t,picked,10,machine.paint,choosingRivet?rivetMode:machine.rivetMode)}</p>
      <strong className="lab-warn">{tip(machine,picked,t)}</strong>
      <button className="lab-fit" disabled={parts.includes(picked)} onClick={()=>install(picked)}>
        {parts.includes(picked)?t("已经装上","Installed"):selected?
          t("替换 ","Replace ")+title(t,selected):t("装入槽位 ","Fit slot ")+(slot+1)}
      </button>
    </details>
    <TuningBench machine={machine} english={english} sandbox onApply={edit=>{
      const result = tune(machine,edit);
      if (result) setMachine(result);
    }}/>
    <p>{t("应用后保留蓄力，从新回合重新统计。只改试机副本。","Applying keeps meters and starts a fresh round and sample. Practice only.")}</p>
    <button className="c-gold lab-finish" disabled={machine===initial}
      onClick={()=>apply({...machine,used:[]})}>{t("装好 · 回机台","Fit & return")}</button>
  </>;
}
