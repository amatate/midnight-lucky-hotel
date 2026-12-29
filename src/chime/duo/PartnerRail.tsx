/** @jsxImportSource react */
import { CORES, type Stay, type Ticket } from "../campaign";
import { translateFor, type T } from "../copy";
import { Portrait } from "../story/Portrait";
import type { Action, Core } from "../types";
import { duoActors, duoName, duoTask, type duoState } from "./duo";
import "./partners.css";

type Progress = ReturnType<typeof duoState>;

export function finalSignature(stay:Stay,duo:Progress){
  const stamp=duo.stamps[stay.machine.core];
  if(stay.phase==="bill"&&stamp?.room===stay.room&&stay.spins.slice(-3).includes(stamp.ticket))return stamp.ticket;
}

function specialty(core:Core,t:T) {
  switch(core) {
    case "kitchen":return t("攒果酱","Fruit");
    case "security":return t("收废料","Scrap");
    case "repair":return t("焊百搭","Weld");
    case "chapel":return t("蓄钟声","Chime");
  }
}

// The glass is still a display board. These are the scoring rules,
// not a banked reward or an optional signature condition.
export function openerPerk(core:Core,bet:number,t:T){
  switch(core){
    case "kitchen":return t("水果连线攒果酱，满 3 格 +","Fruit wins fill jam. At 3: +")+2*bet;
    case "security":return t("空白、拨齿各 1 份料，凑 2 份 +","Blank + nudge = 2 scraps: +")+6*bet/10;
    case "repair":return t("铃连线，焊一颗永久百搭","Bell line: weld a lasting Wild");
    case "chapel":return t("空盘蓄钟，满 2 格见 7 敲钟 +","Miss to charge. At 2, ring on 7: +")+45*bet/10;
  }
}

interface Props {
  stay:Stay; duo:Progress; english:boolean; open:()=>void;
  pick?:((core:Core)=>void)|undefined;
  busy?:boolean; ticket?:Ticket|undefined; actions?:Action[]; warning?:string|undefined;
}

export function PartnerRail({stay,duo,english,open,pick,busy,ticket,actions=[],warning}:Props) {
  const t=translateFor(english);
  const core=stay.machine.core;
  const {count,stamps}=duo;
  const name=duoName(core,t);
  const ready=ticket && actions.includes(ticket.action);
  const offered=!!pick && stay.room===0 && stay.phase==="ready";
  const now=duo.latest && duo.latest.ticket.before.core===core;
  const hasStamp=!!stamps[core];
  const signed=finalSignature(stay,duo);
  // The receipt exists before the last reel finishes paying. Keep the
  // brass marquee in place until the cabinet has actually left the screen.
  if(signed&&!busy){
    const n=signed.ordinal;
    return <button type="button" className="cr-bill" onClick={open} aria-haspopup="dialog">
      <Portrait actor={duoActors[core]} id="arrival" expression={core==="security"||core==="chapel"?2:1} english={english}/>
      <span>{name}{t("在第 "+n+" 盘签了名"," signed #"+n)}</span>
      <b>{count===4?t("听合奏","Quartet"):t("合拍册","Playbill")} {count}/4 ›</b>
    </button>;
  }
  const text=warning ?? (ready ? t("收下这盘，我就签名！","Bank this spin for my signature!")
    : actions.includes("keep") ? t("复原再收下，我就签名。","Undo the nudge and bank for my signature.")
    : actions.includes("chime") ? typeof ticket?.action==="number"
      ? t("先复原，再点敲钟试这一拍。","Cancel the nudge, then tap Ring.")
      : t("点敲钟，试试这一拍！","Tap Ring to hear my cue!")
    : actions.length ? t("试拨有 ♪ 的那一列。","Try a reel marked ♪.")
    : count===4 ? t("四人齐了，听听合奏！","All four! Hear the quartet.")
    : now && !pick ? t("签好啦！点这儿看票根。","Signed! Tap to see the ticket.")
    : hasStamp ? pick ? t("已签名 · 还差 "+(4-count)+" 人就能听合奏","Signed · "+(4-count)+" more for the quartet") : t("已签名 · 查看票根","Signed · See ticket")
    : t("选做 · ","Optional · ")+duoTask(core,t));

  const pose=hasStamp && (core==="security"||core==="chapel") ? 2 : ready||hasStamp ? 1 : 0;
  const switchLabel=pick?t("换搭档","Switch partner"):null;
  const label=[t("合拍册","Playbill")+" "+count+"/4",name,switchLabel,text].filter(Boolean).join(" · ");
  if(stay.room>0 && (stay.phase==="choose"||stay.phase==="ready"||busy)) {
    return <button className="cr-tour" onClick={open} disabled={busy} aria-label={label} aria-haspopup="dialog"
      data-fit={!!pick||undefined}
      data-risk={!!warning||undefined} data-ready={ready||undefined} data-signed={hasStamp||undefined}>
      <Portrait actor={duoActors[core]} id="arrival" expression={pose} english={english}/>
      <span>{switchLabel?t("换搭档","Switch"):warning?"! "+count+"/4":ready?t("签名","Sign"):hasStamp?"✓ "+count+"/4":"♪ "+count+"/4"}</span>
    </button>;
  }
  return <div className="cr-partners" data-offer={offered||undefined} data-fit={!!pick||undefined}
    data-risk={!!warning||undefined} data-ready={ready||undefined} data-stamped={hasStamp||undefined}>
    {offered&&<div className="cr-roster" role="group" aria-label={t("选择今晚的搭档","Choose tonight’s partner")}>
      {CORES.map(id=><button type="button" key={id} data-cast={id} aria-pressed={id===core}
        aria-label={t("邀请","Invite ")+duoName(id,t)+" · "+specialty(id,t)}
          onClick={()=>{if(id!==core)pick(id);}}>
        <Portrait actor={duoActors[id]} id="arrival" expression={core===id?1:0} english={english}/>
        <b>{duoName(id,t)}</b><small>{specialty(id,t)}</small>
      </button>)}
    </div>}
    <button type="button" className="cr-signatures" disabled={busy} onClick={open} aria-haspopup="dialog"
      aria-label={label}>
      <span className="cr-cameo" key={core}><Portrait actor={duoActors[core]} id="arrival" expression={pose} english={english}/></span>
      <span className="cr-message" aria-live="polite">
        <b>{hasStamp?"✓ ":""}{name}{switchLabel&&<span className="cr-switch">{stay.room===0&&stay.phase==="rest"?t("换搭档","Switch"):switchLabel} ›</span>}</b>
        <span>{text}</span>
      </span>
      <span className="cr-signed"><small>{t("合拍册","Playbill")}</small><strong>{count}/4 ›</strong></span>
    </button>
  </div>;
}
