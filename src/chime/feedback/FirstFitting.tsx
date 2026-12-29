/** @jsxImportSource react */
import { useMemo } from "react";
import { roomAt, type Stay, type Ticket } from "../campaign";
import { partWarning, rule, title, type T } from "../copy";
import type { Machine, Part } from "../types";
import { firstFitProof } from "./first-fit";
import { alternateFit } from "./alternate-fit";
import { findTrigger,refitPart } from "./rebooking";
import { comparison, eventNote } from "./ledger";

const signed=(n:number)=>n===0?"±0":n>0?"+"+n:String(n);

// Echo listens only for new lines on the very same grid. Painting a
// future bell on the strip isn't enough. Repair supplies its own weld.
export function needsPartner(m:Machine,p:Part) {
  return p==="echo"&&m.core!=="repair"&&!m.parts.some(id=>
    id==="infection"||id==="hymn"||id==="lacquer"&&m.paint==="dab"||
    m.core==="security"&&(id==="watchmaker"||id==="rivet"&&m.rivetMode==="pin")||
    id==="pastry"&&(m.core==="kitchen"||m.core==="security"&&m.parts.includes("sugar")));
}

// Keep a single short action on each brass tag. The unabridged rule is
// printed on the reverse, next to the install button.
export function hook(s:Stay,t:T,id:Part,m:Machine):string {
  const b=roomAt(s).bet;
  switch(id){
    case "twins":return s.rules===9?t("樱桃连线，多攒一格果酱","Match cherries for extra jam"):t("樱桃连线别拨，多攒一格果酱","Keep a cherry line for extra jam");
    case "lacquer":return m.paint==="dab"?t("点漆 · 拨入水果补铃线，限本盘","Dab · Nudge fruit to finish a bell line"):
      t("厚涂 · 水果线中间那颗永久变铃","Coat · Middle fruit becomes a permanent bell");
    case "supper":return (m.meal==="fruit"?t("首条水果线","First fruit line"):t("首条铃、7 或百搭线","First bell, 7 or Wild line"))+" +"+6*b/10+
      (s.phase==="rest"&&s.rules===10?t("，可换餐"," · Menu"):"");
    case "curtain":return t("同盘两条线或更多，额外 +","Two or more lines in one spin: +")+6*b/10;
    case "warmth":return t("空盘不拨，下次基础连线 +","Bank a miss untouched. Next base line +")+4*b/10;
    case "pastry":return t("开罐后的下一盘，拨入水果变百搭","After opening: nudge fruit for a Wild");
    case "echo":return t("改图案多出新线，额外 +","Make a new line by changing symbols: +")+b;
    case "infection":return t("三颗真柠檬连线不拨，能永久传染","Keep three real lemons in line to spread for good");
    case "sugar":return t("回收三次，开糖罐 +","Salvage three times for +")+2*b;
    case "rivet":return m.rivetMode==="pin"?t("回钉 · 拨走顶格图案，填空白补线","Re-pin · Fill a gap with the outgoing top tile"):
      t("拨后没基础线，下盘同列空白多一份料","Miss on the base grid: extra scrap there next spin");
    case "watchmaker":return m.parts.includes("rivet")&&m.rivetMode!=="pin"?t("铆钉先占空白，回收时有剩才补铃","Rivet first. Salvage a spare blank for a bell"):t("回收时把一颗空白补成铃铛","Salvage to turn a blank into a bell");
    case "hymn":return t("中铃线，下盘第一颗 7 变百搭","Bell line: first 7 next spin becomes Wild");
  }
}

type OfferProps={s:Stay; t:T; part:Part; machine:Machine};
export function trialReceipt(s:Stay,machine:Machine,part:Part,onPaper:boolean) {
  const fit=comparison(s,machine,part);
  const alternate=!onPaper&&(!fit||fit.fromTotal>=fit.toTotal)&&!needsPartner(machine,part)
    ?alternateFit(s,machine,part):undefined;
  return {fit,alternate};
}
export function TrialTag({s,t,part,machine,onPaper=false,receipt}:OfferProps&{onPaper?:boolean;receipt?:ReturnType<typeof trialReceipt>|undefined}){
  const {fit,alternate}=receipt??trialReceipt(s,machine,part,onPaper);
  const missing=needsPartner(machine,part);
  const diff=fit?fit.toTotal-fit.fromTotal:0;
  const hit=fit?.fired;
  const offset=!diff&&fit?.rows.some(row=>row.delta);
  const original=missing?t("缺改图件","Needs a changer"):
    !fit?t("无法重演","No replay"):
    !hit?(onPaper&&findTrigger(s,machine,part)
      ?t("用齿可触发","Try a notch"):t("未触发","No trigger")):
    "#"+hit.to.ordinal+" "+t("触发","hit")+(diff?" · "+signed(diff):offset?t(" · 抵消"," · offset"):t(" · 同分"," · even"));
  const stamp=alternate?(diff?signed(diff):!fit?t("无法重演","No replay"):offset?t("抵消","Offset"):hit?t("同分","Even"):t("未触发","No hit"))+
    t(" · 换手试装"," · Try a move"):original;
  return <span className="cf-tag">
    <span><b>{title(t,part)}</b><small data-ink={missing||diff<0?"rust":diff>0?"jade":"plain"}>{stamp}</small></span>
    <span>{hook(s,t,part,machine)}</span>
  </span>;
}

export function TrialRule({s,t,part,machine}:OfferProps){
  return <div className="cf-rule"><b>{title(t,part)}</b> · {rule(t,part,s.rules,machine.paint,machine.rivetMode)}
    {needsPartner(machine,part)&&<strong>{t("单装不会触发。搭配维修间、柠檬菌或礼拜铃，让图案在这盘变一次。",
      "This setup cannot trigger it yet. Use Repair or pair it with Lemon zest or Chapel bell.")}</strong>}
  </div>;
}

// This comparison is intentionally not linked to the embossing selection:
// opening a receipt must never swap the guest's key.
export function FittedReceipt({s,t}:{s:Stay;t:T}){
  const proof=useMemo(()=>firstFitProof(s),[s]);
  if(!proof)return null;
  const {summary:{part,without,actual,fired,changed},baseline,slips}=proof;
  const delta=actual-without;
  const origin=slips[0]!.before;
  const note=!fired.length?t("后三盘没触发","No trigger on #4–6"):
    "#"+fired[0]+t(" 触发"," fired")+(changed.length?
      " · "+changed.map(i=>"#"+i).join("/") +t(" 分数变了"," changed"):t(" · 分数没变"," · same score"));
  return <details className="cf-bill">
    <summary>
      <span><b>{title(t,part)}</b><small>{note}</small></span>
      <span><strong data-less={delta<0||undefined}>{t("后三盘 ","#4–6 ")}{signed(delta)}</strong> <i aria-hidden="true">›</i></span>
    </summary>
    <div>
      <b>{t("同样的停点和操作 · 不装 → 实收","Same stops and moves · Without → Actual")}</b>
      {slips.map((slip,i)=>{
        const event=slip.effects.find(e=>e.source===part);
        const was=baseline[i]!.payout;
        return <div className="cf-line" key={slip.ordinal}>
          <span>#{slip.ordinal} {event?eventNote(t,slip,event):
            was!==slip.payout?delayed(slip,baseline[i]!,t):t("没有触发","No trigger")}</span>
          <b>{was} → {slip.payout}</b>
        </div>;
      })}
      <div className="cf-line"><span>{t("三盘合计 · 已计入房账","Total · already banked")}</span><b>{without} → {actual}</b></div>
      {!fired.length&&<TrialRule s={s} t={t} part={part} machine={origin}/>}
    </div>
  </details>;
}

function delayed(slip:Ticket,prior:Ticket,t:T) {
  const opened=(x:Ticket)=>x.effects.some(e=>e.source==="kitchen"&&e.amount);
  const vat=opened(slip)&&!opened(prior);
  return vat?t("果酱开罐","Vat opened"):t("此前的改动","Earlier change");
}

/** Short field note, derived only from the settled loadout and the
 * currently visible ticket. It never compares other columns. */
export function fittingCue(s:Stay,next:Stay,t:T) {
  const opening=s.spins.length<3;
  let part:Part|undefined;
  if(opening)part=refitPart(s);
  else{
    if(s.room!==0||s.spins.length>=6)return null;
    const old=s.spins[2]!.before.parts;
    if(s.machine.parts.length!==old.length+1||old.some((id,i)=>s.machine.parts[i]!==id))return null;
    part=s.machine.parts[old.length];
  }
  if(!part)return null;
  if(s.phase==="ready"&&s.spins.length%3===0)return partWarning(s.machine,part,t)||
    (needsPartner(s.machine,part)?t("复调针还缺能改图的搭档","Second voice needs a changer"):hook(s,t,part,s.machine));
  if(s.phase!=="choose"||s===next)return null;
  const slip=next.spins.at(-1)!;
  const event=slip.effects.find(e=>e.source===part);
  if(!event)return null;
  return title(t,part)+" · "+(event.amount?"+"+event.amount:eventNote(t,slip,event));
}
