/** @jsxImportSource react */
import { answers, callBelow, unison } from "./keepsakes/echo";
import { PressPreview } from "./keepsakes/KeyAlbum";
import { BandProof } from "./keepsakes/BandStand";
import { symbolLabels } from "@/app/labels";
import { duoName } from "./duo/duo";
import { matchedRequest, roundRequest, type KeyCard, type Ticket } from "./campaign";
import { RoyalKeys, RoyalReceipt } from "./feedback/RoyalKeys";
import { FeePlan, RoyalNotchReceipt } from "./feedback/FeePlan";
import { PaintSelector,paintName,type Paint } from "./feedback/PaintSelector";
import { RivetSelector,rivetName,type RivetMode } from "./feedback/RivetSelector";
import { TwinLights } from "./feedback/MissionPlate";
import { gramophoneReadout } from "./feedback/mission";
import { pressing, pressingTier, recordName, type PressingTier } from "./feedback/pressing";
import { TrialTag, TrialRule, FittedReceipt, trialReceipt } from "./feedback/FirstFitting";
import { SwapSlots } from "./feedback/SwapSlots";
import { buildLink, LinkCue, roomLink } from "./feedback/build-links";
import { PartAlbum, PartInspection, PartStrip } from "./feedback/PartInspection";
import { spareRisk } from "./feedback/spare-risk";
import { reassignNotch, type AlternateFit } from "./feedback/alternate-fit";
import { playName } from "./feedback/match";
import { TuningBench } from "./TuningBench";
import { CoreRack,IdleParts } from "./feedback/Rebook";
import { Retest } from "./feedback/Retest";
import { firstPull } from "./lesson/encore-lines";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { art } from "./feedback/DeviceArt";
import type { Grid } from "@/core/types";
import { MatchSettings } from "./feedback/MatchBoard";
import { CityMap, NightPost } from "./keepsakes/NightPost";
import { routeName, windows } from "./feedback/panorama";
import { GardenSlip } from "./feedback/GardenLights";
import type { GardenReview } from "./feedback/garden-review";
import { arrow, vineClue, lights } from "./feedback/garden";
import { allowance, canExchange, canRing, capacity, cleared, CORES, deficit, lampActive, met, offers, pair, roomAt, ROOMS, total, twinSheet, type Command, type Stay, type Print } from "./campaign";
import { meter, mission, partWarning, rule, title, type T } from "./copy";
import { comparison, type Fitting, eventNote, orderNote, partStatus, practice, trialTip, winningLines } from "./feedback/ledger";
import type { Part } from "./types";
import "./feedback/ledger.css";
import "./feedback/request-slip.css";

export interface PanelProps { s:Stay; t:T; send:(c:Command)=>void; review?:GardenReview|undefined; onReplay?:(index:number)=>void; }

export const icon=(symbol:string)=><img alt="" draggable="false" src={import.meta.env.BASE_URL+"art/reels/"+symbol+"-v2.webp"}/>;
export function MiniGrid({grid}:{grid:Grid}){
  return <div className="c-mini">{grid.map((col,i)=><span key={i}>{col.map((sym,j)=><span key={j}>{icon(sym)}</span>)}</span>)}</div>;
}
function TakeMark({s,spin,t}:{s:Stay;spin:Print;t:T}){
  if(s.room!==4||s.recording===null)return null;
  const {recorded,reply}=gramophoneReadout(s);
  if(spin!==recorded&&spin!==reply)return null;
  return <span className="cl-medal" data-task={spin===reply} data-take={spin===recorded?"recorded":"reply"}>
    {spin===recorded?t("录音","Recorded"):t("首次追上","First match")}
  </span>;
}
function requestSummary(spin:Print|Ticket|undefined,t:T){
  if(!spin||!("request" in spin)||!spin.request)return;
  const {reel,symbol,part}=spin.request;
  const tile=symbolLabels(t("","en")==="en")[symbol];
  const column=t(["左列","中列","右列"][reel]!,["left","middle","right"][reel]!);
  const core=spin.before.core;
  const name=duoName(core,t);
  const item=title(t,part);
  const hit=matchedRequest(spin);
  const text=hit?t(column+"出了"+tile+"，"+name+"带来"+item,tile+" on the "+column+" reel · "+name+" offered "+item)
    :t(column+"没出"+tile+"，没接到"+item,"No "+tile+" on the "+column+" reel · Missed "+item);
  return {text,hit,core,part,ordinal:spin.ordinal};
}
export function Facts({t,spin,s}:{t:T;spin:Print;s?:Stay}){
  const request=requestSummary(spin,t);
  return <div className="c-facts cl-slip">
    <div className="cl-stamp"><MiniGrid grid={spin.grid}/><div>
      <b>#{spin.ordinal} · {spin.action==="keep"?t("原盘","Held"):spin.action==="chime"?t("敲钟","Rang"):t("拨第","Nudge ")+(spin.action+1)+t("轮","")}</b>
      {s&&<TakeMark s={s} spin={spin} t={t}/>}
      <strong>{spin.payout?"+"+spin.payout:t("奖金 0","No payout")}</strong>
      <span>{winningLines(t,spin)}</span>
    </div></div>
    {spin.effects.map(e=><div key={e.source} className="cl-row" data-paid={!!e.amount}>
      <span><b>{title(t,e.source)}</b> · {eventNote(t,spin,e)}</span>
      {!!e.amount&&<strong>+{e.amount}</strong>}
    </div>)}
    {request&&<small className="cq-slip" data-hit={request.hit}><b>{t("点单","Request")}</b> · {request.text}</small>}
  </div>;
}
export function Workshop({s,t,send,focusSlot}:PanelProps&{focusSlot?:number|undefined}) {
  const canChange=s.phase==="rest"||s.phase==="ready"&&s.spins.length===0;
  const [slot,setSlot]=useState(0);
  const [peek,setPeek]=useState<number>();
  const parts=s.machine.parts;
  const focus=focusSlot!==undefined&&Number.isInteger(focusSlot)&&parts[focusSlot]?focusSlot:peek;
  const link=buildLink(s.machine,s.rules,t,focus===undefined?undefined:parts[focus]);
  function partRow(p:Part,i:number){
    const controls=<>
      {canChange&&p==="lacquer"&&s.rules===10&&<PaintSelector mode={s.machine.paint??"coat"} t={t}
        choose={paint=>send({type:"paint",paint})}/>}
      {canChange&&p==="rivet"&&s.rules===10&&<RivetSelector mode={s.machine.rivetMode??"loose"} t={t}
        choose={rivetMode=>send({type:"rivetMode",rivetMode})}/>}
      {canChange&&p==="supper"&&<button onClick={()=>send({type:"meal"})}>{s.machine.meal==="fruit"?t("已选水果 · 切换","Fruit · Change"):t("已选其他 · 切换","Other · Change")}</button>}
      {canChange&&s.bench.length>0&&<button aria-pressed={slot===i} onClick={()=>setSlot(i)}>{t("换这件","Replace slot ")}{i+1}</button>}
    </>;
    if(i===focus)return <PartInspection key={p} s={s} t={t} part={p} index={i}>
      {link&&<LinkCue link={link} t={t}/>}{controls}
    </PartInspection>;
    const status=partStatus(t,s.machine,p,s),warning=partWarning(s.machine,p,t);
    return <div className="c-part" key={p}>{focus!==undefined&&art(p)}<div><b>{i+1} · {title(t,p)}</b>
      {status&&<strong className="cl-status">{status}</strong>}
      <p>{rule(t,p,s.rules,s.machine.paint,s.machine.rivetMode)}</p>
      {warning&&<strong className="c-warn">{warning}</strong>}
      {controls}
    </div></div>;
  }
  return <section className="c-tools">
    {focus!==undefined&&parts[focus]?partRow(parts[focus],focus):
      <>{!!parts.length&&<PartStrip parts={parts} t={t} inspect={setPeek}/>}
        <PartAlbum s={s} t={t} browse={focusSlot!==undefined&&focusSlot>=parts.length&&focusSlot<capacity(s)}/></>}
    <h3>{t("机芯","Core")} · {meter(t,s.machine)}</h3>
    {canChange?<div className="c-choices">{CORES.map(id=><button key={id} aria-pressed={s.machine.core===id} onClick={()=>send({type:"core",core:id})}>
      {art(id)}{title(t,id)}</button>)}</div>:<b>{title(t,s.machine.core)}</b>}
    <p>{rule(t,s.machine.core,s.rules,s.machine.paint,s.machine.rivetMode)}</p>
    {s.machine.core==="chapel"&&s.machine.omen===2&&<strong className="cl-status">
      {canRing(s)?t("这盘能敲钟 · +","Ring now · +")+roomAt(s).bet*4.5:
        s.gear?t("钟声已满 · 等 7 出现","Charged · watch for 7"):t("钟声已满 · 本回合已用齿","Charged · notch spent this round")}
    </strong>}
    {s.machine.core==="repair"&&s.machine.silver===2&&<strong className="cl-status">
      {t("焊满 · 再中铃线 +","Welds full · next bell line +")}{roomAt(s).bet*.8}
    </strong>}
    {canChange&&s.phase==="rest"&&<small>{t("换机芯也会换一组适配它的零件。原机芯的进度保留。","Switching cores changes the offers. Each core keeps its meter.")}</small>}
    {!canChange&&<small>{t("进房或休息时可以换机芯。","Change cores on arrival or during a break.")}</small>}
    {focus===undefined&&link?<LinkCue link={link} t={t}/>:!!parts.length&&<small>{t("机芯先动，配件按槽号发动。改图案后重验一次，再算谢幕灯和复调针。","Core first, then parts by slot. Recheck changed symbols once before Encore and Second voice.")}</small>}
    {orderNote(t,s.machine)&&<strong className="c-warn">{orderNote(t,s.machine)}</strong>}
    {parts.map((p,i)=>i===focus?null:partRow(p,i))}
    {canChange&&s.bench.length>0&&<><h3>{t("备件 · 装到槽位 ","Spare → slot ")}{slot+1}</h3>
      {s.machine.parts[slot]==="lacquer"&&s.machine.paint!=="dab"&&<small className="c-warn">{t("换下黄铜漆，只会停止涂铃。已涂的铃不会变回水果。","Removing Brass paint stops new coats. Existing bells stay on the reel.")}</small>}
      {s.bench.map((p,index)=>
      <button key={p} onClick={()=>send({type:"swap",index,slot})}>{title(t,p)}<small className="cl-spare">{rule(t,p,s.rules,s.machine.paint,s.machine.rivetMode)}</small></button>)}</>}
  </section>;
}
function VineFace({lamp}:{lamp:Stay["lamp"]}){
  const marked=lamp==="diagonal-up"?[2,4,6]:[0,4,8];
  return <div className="cg-drawing" aria-hidden="true">
    {[0,1,2,3,4,5,6,7,8].map(i=><i key={i} data-via={marked.includes(i)||undefined}/>)}
  </div>;
}
function TwinPin({s,t,send}:PanelProps){
  const {firstNatural,firstSpent,pin}=twinSheet(s);
  if(!firstNatural||!firstSpent)return <div className="c-mission">
    <TwinLights s={s} t={t}/>
    <p>{pin===null?t("还剩三盘。原盘赢一盘，拨列或敲钟赢另一盘。","Three spins. Win one untouched and one with a nudge or bell."):
      pin?t("原盘有分就收下，不拨也不敲钟。","Bank a win without nudging or ringing."):
      t("拨一列或敲钟得分。下半场只有一齿，先点一下试分。","Win with a nudge or bell. Only one notch left. Tap to preview.")}</p>
  </div>;
  return <div className="c-mission ct-pin">
    <b>{t("上半场留一颗 · 分数都保留","Pin one star · Keep both prizes")}</b>
    <div className="cl-stars" role="group" aria-label={t("选择保留的星","Pick a star to keep")}>
      {[firstNatural,firstSpent].map((spin,i)=>{
        const used=i===1;
        const chosen=pin===used;
        return <button key={spin.ordinal} data-kind={used?"spent":"natural"} aria-pressed={chosen}
          onClick={()=>{if(!chosen)send({type:"star",used})}}>
          <span>{chosen?"★":"☆"} #{spin.ordinal} · +{spin.payout}</span>
          <strong>{used?t("留用齿星","Keep notch star"):t("留自然星","Keep natural star")}</strong>
          <small>{used?t("下半：原盘赢","Then win untouched"):t("下半：拨或敲赢","Then nudge or ring")}</small>
        </button>;
      })}
    </div>
  </div>;
}
export function TaskSettings({s,t,send,review,onReplay,clue}:PanelProps&{clue?:string}){
  if(s.room===3)return <div className="c-mission"><MatchSettings s={s} t={t} send={send}/></div>;
  if(s.room===5&&s.phase==="rest"&&s.spins.length===3)return <TwinPin s={s} t={t} send={send}/>;
  const fresh=s.phase==="ready"&&!s.spins.length;
  const editable=fresh||s.phase==="rest";
  const r=s.room;
  const hasVine=lampActive(s);
  const matched=hasVine?s.spins.find(pair):undefined;
  const rest=s.phase==="rest";
  const compact=rest&&!!s.spins.length;
  const slip=rest&&review&&onReplay?<GardenSlip review={review} t={t} open={onReplay}/>:null;
  const alternative:Stay={...s,contract:s.contract==="burst"?"steady":"burst"};
  const take=pressing(s);
  return <div className="c-mission">
    {r!==1&&r!==2&&r!==6&&<b>{met(s)?"✓ ":"◇ "}{mission(t,s)}</b>}
    {r===6&&<FeePlan s={s} t={t}/>}
    {r===5&&<TwinLights s={s} t={t}/>}
    {r===2&&<CityMap s={s} t={t} guide={!rest||!s.spins.length}/>}
    {r!==1&&r!==2&&(!rest||!s.spins.length||r===4)&&<p>{[
      t("每三转能拨一次。收下一盘有奖金的结果，再攒齐房费。","One nudge per three spins. Bank a prize and cover the fee."),
      null,
      null,
      null,
      take?.reply?t("已追上，录音锁定。付清后能听到两盘合奏。","Matched and locked. Pay the fee to hear both spins together."):
      take?t("第 "+take.recorded.ordinal+" 盘录了 "+take.recorded.payout+" 分。追平或超过它，付清就能拿到"+recordName(take.tier,t)+"。",
        "You recorded "+take.recorded.payout+" on #"+take.recorded.ordinal+". Match or beat it and pay the fee for a "+recordName(take.tier,t).toLowerCase()+"."):
      t("前八盘收下 60 分以上就能录。之后再赢一盘，追平或超过录音分。","Bank 60+ by spin eight and tap Record. Match or beat that score on a later ticket."),
      t("一回合原盘得分，另一回合拨动或敲钟得分。首回合全空，下回合可用两张券补齐。","Spend a notch to win in one round and win untouched in the other. Blank start? Collect both in round two."),
      fresh?t("选两枚印章，开转锁定。两项都要完成。","Pick two seals before spinning. Earn both."):null
    ][r]}</p>}
    {r===4&&!take&&<small>{t("唱片看录音分：120 起银版，180 起金版。改录更好追，但可能降档。","Recording sets the edition: 120+ silver, 180+ gold. A lower target can cost a grade.")}</small>}
    {take?.status==="recorded"&&take.recorded.payout>roomAt(s).bet&&s.spins.length<roomAt(s).tickets-1&&
      <small>{t("最晚第八盘可改录，最低 60 分。","You can lower the target through spin eight. Minimum 60.")}</small>}
    {r===6&&<RoyalKeys s={s} t={t} send={send}/>}
    {slip}
    {hasVine&&(matched?
      !slip&&<span className="cg-earned">✓ {r===6?t("花园 ","Garden "):""}#{matched.ordinal} · {arrow(matched.lamp!)} + {title(t,lights(matched.effects).device!.source)}</span>:
      <div className="cg-dial" data-compact={compact||undefined}>
        {clue?<button type="button" className="gp-dial" onClick={()=>send({type:"flip"})}
          aria-label={t("开转前换方向","Turn before spinning")+" "+arrow(s.lamp)+" → "+(s.lamp==="diagonal-up"?"↘":"↗")}>
          <VineFace lamp={s.lamp}/>{t("转向","Turn")}
        </button>:<VineFace lamp={s.lamp}/>}
        {!compact&&<div>
          <b>{clue?t("绿线中奖＋机芯或配件同盘发动，零分也算。","Win on green as a device fires. Even +0 counts."):t("绿标连线，同盘触发机芯或配件","Win on green as a core or part fires")}</b>
          <p aria-live={clue?"polite":undefined}>{clue??vineClue(s.machine,t,s.rules===9)}</p>
        </div>}
        {editable&&!clue&&<button type="button" onClick={()=>send({type:"flip"})}>
          {rest?t("下回合转向","Turn for next round"):t("开转前换方向","Turn before spinning")}　{arrow(s.lamp)} → {s.lamp==="diagonal-up"?"↘":"↗"}
        </button>}
      </div>)}
    {r===6&&s.royal.includes(3)&&editable&&!s.changed&&<>
      {rest&&<small>{t("中场只能改一次，之前的成绩也算。","One switch at a break. Earlier wins count.")}</small>}
      <button onClick={()=>send({type:"contract"})}>{s.contract==="burst"?t("改为稳定三次","Switch to three steady wins"):t("改为单次爆发","Switch to one burst")}
        {rest&&<span className="cl-alternative">{met(alternative,3)?"✓ ":"◇ "}{mission(t,alternative,3)}</span>}</button>
    </>}
  </div>;
}
export function RecordKey({s,t,send}:PanelProps){
  if(s.room!==4)return null;
  const {candidate,recorded}=gramophoneReadout(s);
  if(!candidate)return null;
  const grade=(tier:PressingTier)=>tier==="gold"?t("金","Gold"):tier==="silver"?t("银","Silver"):t("黑胶","Vinyl");
  const tier=pressingTier(candidate.payout)!;
  const old=recorded&&pressingTier(recorded.payout);
  return <button className="c-record" onClick={()=>send({type:"record",index:s.spins.length-1})}>
    ● {recorded?t("改录","Replace"):t("录下这一盘","Record")} {candidate.payout}
    {" · "}{old&&old!==tier?grade(old)+"→":""}{grade(tier)}
  </button>;
}
export function BreakRoom(props:PanelProps&{children?:React.ReactNode;prior?:Stay|undefined;reduce?:boolean}){
  const {s,t,send,prior,reduce=false}=props;
  const [picked,setPicked]=useState<Part|null>(null);
  const [showMove,showTrial]=useState(false);
  const [draftPaint,setPaint]=useState<Paint|null>(null);
  const paint=draftPaint??(s.rules===10&&s.machine.core==="kitchen"?"dab":"coat");
  const choosingPaint=picked==="lacquer"&&s.rules===10;
  const [draftRivet,setRivet]=useState<RivetMode|null>(null);
  const rivetMode=draftRivet??(s.rules===10&&s.machine.core==="security"?"pin":"loose");
  const choosingRivet=picked==="rivet"&&s.rules===10;
  const [manualSlot,setSlot]=useState<number|null>(null);
  const [draftMeal,setDraftMeal]=useState<Stay["machine"]["meal"]|null>(null);
  const choosingMeal=picked==="supper"&&s.rules===10;
  const meal=draftMeal??s.machine.meal;
  const details=useRef<HTMLElement>(null);
  const fromRequest=useRef(false);
  function showRequestTrial(){
    details.current?.focus({preventScroll:true});
    details.current?.scrollIntoView?.({block:"start",behavior:"instant"});
  }
  useLayoutEffect(()=>{
    if(!picked||!details.current)return;
    if(fromRequest.current){
      fromRequest.current=false;
      showRequestTrial();
      return;
    }
    const box=details.current.getBoundingClientRect();
    const viewport=window.visualViewport?.height??window.innerHeight;
    if(box.bottom>viewport-12||box.top<0) details.current.scrollIntoView?.({block:box.height>viewport-24?"start":"nearest",behavior:"instant"});
  // Anchor a new part once. Don't scroll while the player compares slots or menus.
  },[picked,showMove]);
  const options=offers(s);
  const request=requestSummary(roundRequest(s),t);
  const extra=request?.hit&&request.core===s.machine.core&&options[3]===request.part?request.part:undefined;
  const opening=s.room===0&&s.spins.length===3;
  const full=s.machine.parts.length>=capacity(s);
  const bet=roomAt(s).bet;
  function trial(p:Part,index:number) {
    const proposed=[...s.machine.parts];
    proposed[full?index:proposed.length]=p;
    return {...s.machine,parts:proposed,meal:p==="supper"&&s.rules===10?meal:s.machine.meal,
      ...(p==="lacquer"&&s.rules===10?{paint}:{}),
      ...(p==="rivet"&&s.rules===10?{rivetMode}:{})};
  }
  function select(p:Part) {
    setPicked(p);
    showTrial(false);
  }
  const slots=useMemo(()=>full&&picked?s.machine.parts.map((part,i)=>{
    const m=trial(picked,i);
    const conflict=m.parts.some(id=>!!partWarning(m,id,t));
    return {part,conflict,fit:prior?undefined:comparison(s,m,picked)};
  }):[],[s,prior,picked,full,meal,paint,rivetMode]);
  // Keep an explicit choice across candidate changes. The default avoids
  // breaking a combo; never choose a slot by retrospective points.
  const slot=manualSlot??Math.max(0,slots.findIndex(row=>!row.conflict));
  const displaced=slots[slot]?.part;
  const risk=displaced&&spareRisk(s.machine,displaced,t);
  const proposed=picked?trial(picked,slot):null;
  const link=proposed&&picked?buildLink(proposed,s.rules,t,picked):undefined;
  const trialTags=opening||prior&&!full;
  const receipts=useMemo(()=>new Map(trialTags?options.map(p=>
    [p,trialReceipt(prior??s,trial(p,0),p,!!prior)] as const):[]),[s,prior,meal,paint,rivetMode]);
  const receipt=picked?receipts.get(picked):undefined;
  const alternate=receipt?.alternate;
  const trying=showMove&&alternate;
  const fit=picked&&proposed?trying?comparison(reassignNotch(s,trying.move),proposed,picked)
    :receipt?receipt.fit:full&&!prior?slots[slot]?.fit:comparison(prior??s,proposed,picked):undefined;
  const exampleStay=choosingPaint?{...s,machine:{...s.machine,paint}}:choosingRivet?{...s,machine:{...s.machine,rivetMode}}:s;
  const example=picked&&!prior&&!alternate&&!fit?.useful?practice(t,exampleStay,picked,meal):null;
  const nextMove=proposed&&picked&&!prior&&!partWarning(proposed,picked,t)&&
    (!fit?.fired||fit.fromTotal===fit.toTotal)&&!(choosingPaint&&paint==="dab"&&example)
    ?trialTip(t,s,proposed,picked):undefined;
  const moveName=(move:AlternateFit["move"])=>move?"#"+move.ordinal+" "+playName(move.action,t):t("三盘都不拨","Hold all");
  return <>
    {s.room!==0&&<TaskSettings {...props}/>}
    {props.children}
    {prior&&<div className="rb-choice">
      <CoreRack core={s.machine.core} t={t} pick={core=>send({type:"core",core})}/>
      <div className="rb-voice"><b>{meter(t,s.machine)}</b> · {firstPull(s.machine,t)}<IdleParts s={s} t={t}/></div>
    </div>}
    <RecordKey {...props}/>
    <div className="cl-try">{prior?<><b>{t("旧票 #1–3 · 全留","Old #1–3 · Hold all")}</b>
      <span>{t("点一件，试拨一齿","Pick a part to try a nudge")}</span></>:opening?<><b>{title(t,s.machine.core)} · {t("前三盘试算","First three")}</b>
      <span>{t("点一件试装 · 不改账","Tap to try · No change to bill")}</span></>:s.spins.length?
      t("先点一件，用刚才三盘试装","Tap to try a part on your last three spins"):
      t("改签 · 换件后重新进房","Rebooked · Refit before entering")}</div>
    {request&&<div className="cq-result" role="status" data-hit={request.hit}>
      {extra?<button type="button" className="cq-try" aria-label={t("试装","Try ")+title(t,extra)} onClick={()=>{
        if(picked===extra)return showRequestTrial();
        fromRequest.current=true;
        select(extra);
      }}>
        <b>#{request.ordinal} · {request.text}</b>
        <span>{t("免费 4 选 1 · 换机芯暂时收起第 4 项","Pick 1 of 4 for free. Other cores hide the fourth choice.")}</span>
        <strong>{t("试装","Try")} ›</strong>
      </button>:<>
        <b>#{request.ordinal} · {request.text}</b>
        {request.hit&&request.core!==s.machine.core&&<span>{t("换回"+title(t,request.core)+"，恢复第 4 项","Switch back to "+title(t,request.core)+" for the fourth choice.")}</span>}
      </>}
    </div>}
    <div className="c-offers" data-trial={trialTags||undefined}>{options.map(p=><button key={p} aria-pressed={picked===p} onClick={()=>select(p)}>
      {p===extra?<span className="cq-gift">{art(p)}<small>{t("点单","Request")}</small></span>:art(p)}
      {trialTags?<TrialTag onPaper={!!prior} s={prior??s} t={t} part={p} machine={trial(p,0)} receipt={receipts.get(p)}/>:<span><b>{title(t,p)}</b>
        {rule(t,p,s.rules,p==="lacquer"?paint:s.machine.paint,p==="rivet"&&s.rules===10?rivetMode:s.machine.rivetMode)}</span>}<i>›</i></button>)}</div>
    {picked&&options.includes(picked)&&<section ref={details} className="c-sample" tabIndex={picked===extra?-1:undefined}>
      {choosingPaint&&<>
        <small>{t("进房或中场可换涂法","Switch on arrival or at a break")}</small>
        <PaintSelector mode={paint} t={t} choose={p=>{setPaint(p);showTrial(false);}}/>
      </>}
      {choosingRivet&&<>
        <small>{t("进房或中场可换钉法","Switch on arrival or at a break")}</small>
        <RivetSelector mode={rivetMode} t={t} choose={mode=>{setRivet(mode);showTrial(false);}}/>
      </>}
      {(opening||prior||choosingPaint||choosingRivet)&&proposed&&<TrialRule s={s} t={t} part={picked} machine={proposed}/>}
      {full&&<SwapSlots s={s} rows={slots} t={t} pick={picked} slot={slot} choose={setSlot}/>}
      {risk&&<small className="c-warn">{risk}</small>}
      {full&&s.machine.parts[slot]==="lacquer"&&s.machine.paint!=="dab"&&<small className="c-warn">
        {t("已涂的铃不会复原。","Painted bells stay. ")}{partStatus(t,s.machine,"lacquer")}</small>}
      {proposed&&proposed.parts.map(id=>partWarning(proposed,id,t)&&
        <p key={id} className="c-warn">{title(t,id)} · {partWarning(proposed,id,t)}</p>)}
      {proposed&&orderNote(t,proposed)&&<p className="c-warn">{orderNote(t,proposed)}</p>}
      {choosingMeal?<><small>{t("餐车选餐 · 进房或休息时还能换","Choose a menu · Change on arrival or at a break")}</small>
        <div role="group" aria-label={t("餐车选餐","Night cart menu")} className="cl-stars">
          {(["fruit","other"] as const).map(option=><button type="button" key={option} aria-pressed={meal===option}
            onClick={()=>{setDraftMeal(option);showTrial(false);}}>
            {meal===option&&<span aria-hidden="true">✓ </span>}
            {option==="fruit"?t("水果","Fruit"):t("铃、7、百搭","Bell, 7 or Wild")}
          </button>)}
        </div></>:proposed&&!(choosingPaint&&paint==="dab")&&partStatus(t,proposed,picked)&&<small>{title(t,picked)} · {partStatus(t,proposed,picked)}</small>}
      {alternate&&<div className="cf-moves" role="group" aria-label={t("同三盘换手试装","Try another move on these slips")}>
        <button type="button" aria-pressed={!trying} onClick={()=>showTrial(false)}>
          {t("原手法","Original")}<b>{moveName(alternate.previous)}</b></button>
        <button type="button" aria-pressed={!!trying} onClick={()=>showTrial(true)}>
          {t("换手试装","Try instead")}<b>{moveName(alternate.move)}</b></button>
      </div>}
      {prior&&fit&&proposed?<Retest key={picked+":"+slot+":"+meal+":"+paint+":"+rivetMode+":"+s.lamp} round={prior} held={fit}
        part={picked} machine={proposed} t={t} reduce={reduce}/>:
        fit?.useful?<FitProof key={picked+":"+slot+":"+meal+":"+paint+":"+rivetMode+":"+!!trying} fit={fit} pick={picked} s={s} t={t} trying={!!trying}/>:
        <small>{!s.spins.length?t("改签后还没有可试的盘面。","No spins yet after rebooking."):
          !fit?t("换装后无法照原样敲钟，这三盘不能对照。","The bell can't ring the same way after this change. No fair comparison."):
          alternate?t("原手法没触发。试试「"+moveName(alternate.move)+"」，对比装前和装后。",
            "No trigger. Try “"+moveName(alternate.move)+"” to compare before and after."):
          t("这三盘没触发。","No hit on these slips.")}</small>}
      {example&&<div className="c-facts cl-slip" aria-live="polite">
        <div className="cl-stamp"><MiniGrid grid={example.to.grid}/><div>
          <b>{t("固定例盘 · 不入账","Practice · not banked")}</b>
          <strong>{example.from.payout} → {example.to.payout}</strong>
          <span>{example.caption}</span>
        </div></div>
      </div>}
      {link?<LinkCue link={nextMove&&link.corePair&&picked!=="echo"?{...link,tip:nextMove}:link} t={t} preview/>:
        nextMove&&<p className="cl-next"><b>{t("装好后","Try this")} · </b>{nextMove}</p>}
      <button className="c-gold" onClick={()=>send({type:"install",part:picked,slot,...(choosingMeal?{meal}:{}),
        ...(choosingPaint&&paint==="dab"?{paint}:{}),...(choosingRivet&&rivetMode==="pin"?{rivetMode}:{})})}>
        {t("装上并继续","Fit & continue")} · {title(t,picked)}{choosingPaint?" · "+paintName(paint,t):choosingRivet?" · "+rivetName(rivetMode,t):""}
        {displaced&&<small className="cs-confirm">{slot+1} · {title(t,displaced)}{t(" 收进备件"," moves to spares")}
          {s.bench.length===2&&t("，移除旧备件 ",". Drops oldest spare: ")}{s.bench.length===2&&title(t,s.bench[1]!)}</small>}
      </button>
    </section>}
    <TuningBench machine={s.machine} english={t("","en")==="en"} onApply={edit=>send({type:"tune",edit})}/>
    {canExchange(s)&&<button onClick={()=>{send({type:"exchange"});setPicked(null)}}>{t("换第三件 −",extra?"Redraw third choice −":"Redraw last choice −")}{bet} · {s.room===6&&s.rules===10?t("不能补款或换齿","No top-up or extra notch"):t("本房不再补款","Forfeit top-up")}
      {deficit(s)>0&&<small className="cl-spare">{t("还需得分 ","Still needed ")}{Math.max(0,deficit(s)-allowance(s))} → {deficit(s)}</small>}</button>}
    <button onClick={()=>send({type:"install",part:null})}>{t("保持原样，继续","Pass and continue")}</button>
  </>;
}

function PrintCue({s,spin,bestReply,t}:{s:Stay;spin:Print;bestReply:Print|undefined;t:T}) {
  const below=callBelow(s);
  const next=ROOMS[s.room+1];
  if(!next&&!bestReply)return null;
  const match=answers(below,spin);
  const ring=below&&unison(below,spin);
  const target=bestReply&&below&&unison(below,bestReply);
  const suggest=bestReply&&!ring&&(!match||target);
  return <div className="ce-caption" aria-live="polite" aria-atomic="true">
    {below&&<div><b>#{spin.ordinal} {ring?t("♬ 同心铃","♬ Unison"):match?t("♪ 二重奏","♪ Duet"):t("独奏","Solo")}</b>
      {suggest&&t(" · 换 #"+bestReply.ordinal+" 听"+(target?"同心铃":"二重奏")," · Try #"+bestReply.ordinal+" for "+(target?"unison":"a duet"))}
    </div>}
    {next&&<div>{t(next.zh+"接拍：",next.en+" duet: ")}
      {spin.action==="keep"?t("用齿得分","score with a notch"):t("原盘得分","keep a winning roll")}</div>}
  </div>;
}

export function Bill({s,t,send,review,onReplay,active=true,previousTake,spareTake,selectedSong,children,english=t("zh","en")==="en"}:PanelProps&{
  children?:React.ReactNode;english?:boolean;active?:boolean;
  previousTake?:KeyCard|undefined;spareTake?:KeyCard|undefined;selectedSong?:readonly KeyCard[];
}) {
  const best=s.spins.reduce((n,x,i)=>x.payout>s.spins[n]!.payout?i:n,0);
  const hit=roomLink(s,t);
  const [index,setIndex]=useState(best);
  const below=callBelow(s);
  const reply=below&&(s.spins.find(x=>unison(below,x))??s.spins.find(x=>answers(below,x)));
  const taskIndex=s.room===1?s.spins.findIndex(pair):-1;
  const task=s.spins[taskIndex];
  const pins=s.room===5?twinSheet(s):null;
  const take=pressing(s);
  const device=task?.effects.find(e=>!["base","lamp","recheck"].includes(e.source));
  const ok=cleared(s);
  const short=Math.max(0,deficit(s)-allowance(s));
  return <>
    <div className="c-statement c-bill-totals">
      <p>{t("本房奖金","Room winnings")} <b>{total(s)}</b></p>
      <p>{t("房费","Room fee")} <b>−{roomAt(s).fee}</b></p>
      {!!deficit(s)&&<p>{t("旅费可补","Available top-up")} <b>{Math.min(allowance(s),deficit(s))}</b></p>}
      {s.room===6?<RoyalReceipt s={s} t={t}/>:task&&device?<p><span>{t("委托 · 第 ","Task · #")}{task.ordinal}{t(" 盘","")} {task.lamp==="diagonal-up"?"↗":"↘"} + {title(t,device.source)}</span><b>✓</b></p>
        :<p>{mission(t,s)} <b>{met(s)?"✓":"—"}</b></p>}
      {pins&&<TwinLights s={s} t={t}/>}
      {take?.status==="matched"&&<p><span>{recordName(take.tier,t)} · #{take.recorded.ordinal} → #{take.reply.ordinal}</span>
        <b>{t("付清后可听","Hear after payment")}</b></p>}
      <RoyalNotchReceipt s={s} t={t}/>
      {hit&&<p className="cb-hit"><span>#{hit.ordinal} · {t("同盘触发","Hit together")}</span><span>{hit.name}</span></p>}
      <p>{ok?t("交付后旅费","Bag after payment"):short?t("尚缺房费","Still short"):t("房费已够 · 委托未完成","Fee covered · task unfinished")}<b>{ok?s.bag+total(s)-roomAt(s).fee:short||""}</b></p>
    </div>
    {!ok&&children}
    {s.room===0&&<FittedReceipt s={s} t={t}/>}
    {!ok&&s.room===2&&<CityMap s={s} t={t}/>}
    {!ok&&review&&review.kind!=="actual"&&onReplay&&<GardenSlip review={review} t={t} open={onReplay}/>}
    {ok?<><div className="c-ticket-picker">{s.spins.map((x,i)=><button key={i} aria-pressed={i===index} onClick={()=>setIndex(i)} data-link={hit?.ordinal===x.ordinal||undefined} data-echo={answers(below,x)||undefined}>
        {below&&answers(below,x)&&<span className="ce-mark" data-unison={unison(below,x)}>
          {unison(below,x)?"♬":"♪"}</span>}#{i+1}<b>+{x.payout}</b>
        <TakeMark s={s} spin={x} t={t}/>
        {pins&&(x===pins.natural||x===pins.spent)&&<span className="cl-medal" data-task="true">
          {x===pins.natural?t("自然星","Natural"):t("用齿星","Notch")}
        </span>}
        {task&&(i===taskIndex||i===best)&&<span className="cl-medal" data-task={i===taskIndex}>
          {i===best&&i===taskIndex?t("委托·最高","Task · Best"):i===taskIndex?t("完成委托","Task"):t("最高奖","Best")}
        </span>}
      </button>)}</div>

      {selectedSong&&<BandProof t={t} song={selectedSong} room={s.room} tickets={s.spins} index={index} pick={setIndex}/>}
      {s.room===2&&<NightPost t={t} lit={windows(s.spins)} spin={s.spins[index]!} paid={false}/>}
      <PrintCue s={s} spin={s.spins[index]!} bestReply={reply} t={t}/>
      <PressPreview below={below} key={index} active={active} previous={previousTake} spare={spareTake} english={english}
        card={{room:s.room,spin:s.spins[index]!,total:total(s),topup:deficit(s)}}/>
      <button className="c-gold" onClick={()=>send({type:"pay",index})}>{t("交房费 · 烫印第 ","Pay & emboss #")}{index+1}{t(" 盘","")}</button>
      <Facts t={t} spin={s.spins[index]!} s={s}/>
    </>:<>
      {s.room===1&&s.retry===null&&s.entry.machine.core!==s.machine.core&&<p>{t("改签会换回","Rebooking restores ")}{title(t,s.entry.machine.core)}{t("，开转前还能换芯。",". You may switch again before spinning.")}</p>}
      {s.retry===null?<button className="c-gold" onClick={()=>send({type:"retry"})}>{t("改签 · 回到入房时换一件（仅一次）","Rebook & refit from check-in · once")}</button>:<p>{t("改签券已用完，已领房卡仍然保留。","No rebooking left. Your keys are safe.")}</p>}
      <button onClick={()=>send({type:"leave"})}>{t("结束入住","Check out")}</button>
      {below&&reply&&<>
        <div className="ce-caption">{t("接拍成功 · 可以试听，这次不印卡","Duet found · Listen without printing")}</div>
        <PressPreview active={active} below={below} previous={undefined} english={english}
          card={{room:s.room,spin:reply,total:total(s),topup:0}}/>
      </>}
    </>}
  </>;
}

function FitProof({fit,pick,s,t,trying}:{fit:Fitting;pick:Part;s:Stay;t:T;trying:boolean}){
  const {rows,fired,focus,fromTotal,toTotal}=fit;
  const [index,select]=useState(rows.indexOf(focus));
  const row=rows[index]!;
  const {from,to,event,gained,lost}=row;
  const diff=toTotal-fromTotal;
  const offset=s.room===0&&!diff&&rows.some(r=>r.delta>0);
  const before=windows(rows.map(r=>r.from)), after=windows(rows.map(r=>r.to));
  const change=(n:number)=>n>0?"+"+n:n<0?String(n):"±0";
  const label=title(t,pick);
  return <div className="c-facts cl-slip cp-proof">
    <div className="cp-gross" role="status"><span>{s.room===0?(trying?t("换手试算","New move"):t("原手法","Original moves")):t("三盘合计","Three spins")} · {title(t,s.machine.core)}</span>
      <strong data-less={diff<0||undefined}>{fromTotal} → {toTotal} ({change(diff)})</strong></div>
    {s.room===0&&<div className="cp-sum">{offset?t("有赚有亏，三盘相抵 · 实收仍是 ","Gains offset losses · Banked: "):
      t("装前 → 装后 · 实收仍是 ","Before → After · Banked: ")}{total(s)}</div>}
    {s.room===2&&<div className="cp-sum">{t("不同窗位 ","Windows ")}{before.length} → {after.length}
      {before.length<2&&after.length>=2?t(" · 够两窗"," · Two reached"):before.length>=2&&after.length<2?t(" · 不够两窗"," · Under two"):""}</div>}
    <div className="cp-tabs" role="group" aria-label={t("查看三盘变化","Compare slips")}>
      {rows.map((r,i)=><button key={i} type="button" aria-pressed={index===i}
        data-changed={r.delta!==0||undefined} onClick={()=>select(i)}>
        <b>#{r.from.ordinal}</b> {change(r.delta)}<span>{r.from.payout} → {r.to.payout}</span>
      </button>)}
    </div>
    <div aria-live="polite" className="cp-receipt">
      <div className="cl-stamp"><MiniGrid grid={to.grid}/><div>
        <b>#{to.ordinal} · {t("当前 → 试装","Now → Trial")}</b>
        <strong>{from.payout} → {to.payout}</strong>
        <span>{event?eventNote(t,to,event):fired&&fired.from.ordinal<from.ordinal?
          t("此前 #"+fired.from.ordinal+" 触发"+label,"Earlier: "+label+" on #"+fired.from.ordinal):
          t("这盘没触发新件","No new trigger")}</span>
        {!!gained.length&&<span>{t("新添 ","Added ")}{routeName(gained.map(w=>w.lineId),t)}</span>}
        {!!lost.length&&<span className="cp-lost">{t("失去 ","Lost ")}{routeName(lost.map(w=>w.lineId),t)}</span>}
        {!lost.length&&!gained.length&&<span>{routeName(windows([to]),t)||t("无连线","No line")}</span>}
      </div></div>
      {event&&!!event.amount&&<div className="cl-row"><b>{label}</b><strong>+{event.amount}</strong></div>}
      {row.changed.map(e=><div className="cl-row" key={"old-"+e.source}>
        <span>{title(t,e.source)} · {eventNote(t,from,e)}</span>
        <strong className="cp-lost">{e.amount?"−"+e.amount:t("失去","Lost")}</strong>
      </div>)}
      {row.extra.map(e=><div className="cl-row" key={"new-"+e.source}>
        <span>{title(t,e.source)} · {eventNote(t,to,e)}</span>
        {!!e.amount&&<strong>+{e.amount}</strong>}
      </div>)}
    </div>
    {(trying||s.room!==0)&&<small>{trying?t("同一拨法比部件，不预测下一盘。","Same move on both sides. Not a prediction."):
      t("两边都用当前机芯，照原手法连试三盘。不改房账。","Same moves, current core on both sides. Trial only.")}</small>}
  </div>;
}
