/** @jsxImportSource react */
import type { Cut } from "../journal";
import type { T } from "../copy";
import { paidPressing, recordName } from "../feedback/pressing";
import { usePressingMusic } from "../feedback/pressingMusic";
import "./record-side.css";

// This is the last paid performance, not a sample of the selected print.
export function RecordSide({cut,active,t,stopKey}:{cut:Cut;active:boolean;t:T;stopKey:()=>void}){
  const side=paidPressing(cut);
  const {playing,answering,quiet,toggle}=usePressingMusic(cut,side?.tier??"plain",active);
  if(side?.status!=="paid")return null;
  const {recorded,reply,tier}=side;
  return <button type="button" data-pressing-toggle="" data-own-sound="" className="ck-side"
    data-tier={tier} aria-pressed={playing} disabled={!active||quiet} onClick={()=>{stopKey();toggle();}}>
    <i aria-hidden="true"/>
    <span>
      <strong>{t("最近一张 · ","Latest · ")}{recordName(tier,t)}</strong>
      <span className="ck-takes-score">
        <b data-lit={playing&&!answering}>#{recorded.ordinal} · {recorded.payout}</b>
        {" → "}
        <b data-lit={playing&&answering}>#{reply.ordinal} · {reply.payout}</b>
      </span>
    </span>
    <span>{quiet?t("静音","Muted"):playing?t("■ 停止","■ Stop"):t("▶ 试听","▶ Hear")}</span>
  </button>;
}
