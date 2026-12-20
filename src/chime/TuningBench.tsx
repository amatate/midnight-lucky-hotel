/** @jsxImportSource react */
import { useState } from "react";
import { symbolLabels } from "@/app/labels";
import { SymbolFace } from "@/app/components/SymbolFace";
import type { ReelIndex, ReelStrip, SymbolId } from "@/core/types";
import type { Machine } from "./types";
import { copyable, MAX_STOPS, MIN_STOPS, tune, type Tune } from "./tuning";
import "./tuning.css";

interface BenchProps {
  machine: Machine;
  english: boolean;
  onApply: (edit: Tune) => void;
  sandbox?: boolean;
}
const tools = {
  trim: ["修枝剪","Trim"], copy: ["复写纸","Copy"], swap: ["换序钳","Swap"], reset: ["退磁器","Reset"]
} as const;

const count = (strip:ReelStrip, sym:SymbolId) => strip.filter(s => s === sym).length;

export function TuningBench(props: BenchProps) {
  const { english, machine, sandbox } = props;
  const [open,setOpen] = useState(false);
  // Clear the selection on close or tape change so no stale edit is payable.
  return <details className="tune-bench" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>
      {english ? "Edit reel strips" : "改装轮带"}
      <small>{sandbox ? (english ? "Practice" : "试机") : (english ? "Instead of a part" : "代替本次强化")}</small>
    </summary>
    {open && <ToolTray key={machine.reels.map(strip=>strip.join()).join("|")} {...props} />}
  </details>;
}

function ToolTray({ machine, english, onApply, sandbox }: BenchProps) {
  const t = (zh:string,en:string) => english ? en : zh;
  const [reel,setReel] = useState<ReelIndex>(0);
  const [kind,setKind] = useState<Tune["kind"]>("trim");
  const [pick,setPick] = useState<number|null>(null);
  const [other,setOther] = useState<number|null>(null);
  const strip = machine.reels[reel];
  const edit: Tune | null = kind === "reset" ? { kind, reel }
    : pick === null ? null
    : kind === "swap" ? (other===null ? null : {kind,reel,index:pick,other})
    : {kind,reel,index:pick};
  const result = edit && tune(machine,edit);
  const after = result?.reels[reel];
  const labels=symbolLabels(english);
  const selected=pick===null ? null : strip[pick]!;
  const title=tools[kind][english?1:0];
  function clear() { setPick(null); setOther(null); }
  function select(i: number) {
    if (pick===i) clear();
    else if (kind==="swap" && pick!==null) setOther(i===other?null:i);
    else setPick(i);
  }
  function message() {
    if(kind==="reset") return after ?
      t("恢复这一轮最初的 12 格，移除这一列的所有改造。","Restore the original 12 stops. All edits on this reel will be lost.") :
      t("这轮还是出厂顺序，不用还原。","This strip is already original.");
    if(kind==="copy" && strip.length>=MAX_STOPS) return t("已满 16 格，不能再复制。","Already at 16 stops.");
    if(kind==="trim" && strip.length<=MIN_STOPS) return t("每轮至少保留 10 格。","Keep at least 10 stops.");
    if(kind==="swap") {
      if(pick===null || other===null) return t("选两格换位。数量不变，相邻图案会变。","Swap two positions. Same counts, new neighbors.");
      if(!after) return t("图案相同，请换一格。","Identical symbols. Choose another.");
      return `#${pick+1} ${labels[strip[pick]!]} ⇄ #${other+1} ${labels[strip[other]!]}`;
    }
    if(!selected || pick===null) return kind==="trim" ? t("点选要剪掉的一格。","Choose one stop to cut.") :
      t("选一颗水果、铃铛或 7，在它后面加一颗。","Add a fruit, bell or seven next to its original.");
    if(kind==="copy" && !copyable(selected)) return t("只可复制水果、铃铛或 7。","Only fruits, bells and sevens can be copied.");
    if(!after) return t("请换一格。","Choose another stop.");
    return `#${pick+1} ${labels[selected]} · ${t("占比","Share")} ${count(strip,selected)}/${strip.length} → ${count(after,selected)}/${after.length}`;
  }
  const lost=after ? count(strip,"wild")-count(after,"wild") : 0;
  return <div className="tune-tray">
    <div className="tune-tabs">{([0,1,2] as const).map(i=>
      <button key={i} type="button" aria-pressed={reel===i} onClick={()=>{setReel(i);clear();}}>
        {t(`第 ${i+1} 轮`,`Reel ${i+1}`)}
      </button>)}</div>
    <div className="tune-tabs">{(Object.keys(tools) as Tune["kind"][]).map(tool=>
      <button key={tool} type="button" aria-pressed={kind===tool} onClick={()=>{setKind(tool);clear();}}>
        {tools[tool][english?1:0]}
      </button>)}</div>
    <div className="tune-caption">{t("当前顺序","Current order")} · {strip.length}　↻</div>
    <div className="tune-stops">
      {strip.map((sym,i)=>{
        const label = `#${i+1} ${labels[sym]}`;
        const inner = <><small aria-hidden="true">{i+1}</small><SymbolFace symbol={sym} decorative /></>;
        return kind==="reset" ? <span key={i} role="img" aria-label={label}>{inner}</span> :
          <button type="button" key={i} aria-label={label} aria-pressed={i===pick||i===other}
            onClick={()=>select(i)}>{inner}</button>;
      })}
    </div>
    <div role="status" className="tune-effect">
      {message()}
      {lost>0 && <strong>{t(`将失去 ${lost} 颗百搭。`,`Lose ${lost} wild(s). `)}
        {machine.silver>0 && t("已用焊接次数不退。","Used welds are not refunded.")}</strong>}
    </div>
    {after && <div className="tune-after">
      <div className="tune-caption">{t("改装后","After")} · {after.length}</div>
      {after.map((sym,i)=><span key={i} role="img" aria-label={`#${i+1} ${labels[sym]}`}
        data-changed={strip[i]!==sym||undefined}><SymbolFace symbol={sym} decorative /></span>)}
    </div>}
    <button type="button" className="tune-apply" disabled={!after} onClick={() => {
      if (edit && after) onApply(edit);
    }}>
      {t("确认使用","Apply")} · {title}
      <small>{sandbox?t("只改这台试机","Practice machine only"):
        t("消耗本次强化，不占部件槽","Uses this upgrade, no part slot")}</small>
    </button>
  </div>;
}
