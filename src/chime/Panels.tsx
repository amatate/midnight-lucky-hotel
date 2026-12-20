/** @jsxImportSource react */
import { answers, callBelow, unison } from "./keepsakes/echo";
import { PressPreview } from "./keepsakes/KeyAlbum";
import type { KeyCard } from "./campaign";
import { RoyalKeys } from "./feedback/RoyalKeys";
import { TwinLights } from "./feedback/MissionPlate";
import { gramophoneReadout } from "./feedback/mission";
import { TrialTag, TrialRule, FittedReceipt } from "./feedback/FirstFitting";
import { TuningBench } from "./TuningBench";
import { useLayoutEffect, useRef, useState } from "react";
import { art } from "./feedback/DeviceArt";
import type { Grid } from "@/core/types";
import { MatchSettings } from "./feedback/MatchBoard";
import { CityMap, NightPost } from "./keepsakes/NightPost";
import { routeName, windows } from "./feedback/panorama";
import { GardenSlip } from "./feedback/GardenLights";
import type { GardenReview } from "./feedback/garden-review";
import { arrow, vineClue, lights } from "./feedback/garden";
import { allowance, canExchange, canRing, capacity, cleared, CORES, deficit, lampActive, met, offers, pair, recordMet, roomAt, ROOMS, total, twinSheet, type Command, type Stay, type Print } from "./campaign";
import { meter, mission, partWarning, rule, title, type T } from "./copy";
import { comparison, type Fitting, eventNote, orderNote, partStatus, practice, trialTip, winningLines } from "./feedback/ledger";
import type { Part } from "./types";
import "./feedback/ledger.css";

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
export function Facts({t,spin,s}:{t:T;spin:Print;s?:Stay}){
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
  </div>;
}
export function Workshop({s,t,send}:PanelProps) {
  const canChange=s.phase==="rest"||s.phase==="ready"&&s.spins.length===0;
  const [slot,setSlot]=useState(0);
  return <section className="c-tools">
    <h3>{t("机芯","Core")} · {meter(t,s.machine)}</h3>
    {canChange?<div className="c-choices">{CORES.map(id=><button key={id} aria-pressed={s.machine.core===id} onClick={()=>send({type:"core",core:id})}>
      {art(id)}{title(t,id)}</button>)}</div>:<b>{title(t,s.machine.core)}</b>}
    <p>{rule(t,s.machine.core,s.rules)}</p>
    {s.machine.core==="chapel"&&s.machine.omen===2&&<strong className="cl-status">
      {canRing(s)?t("这盘能敲钟 · +","Ring now · +")+roomAt(s).bet*4.5:
        s.gear?t("钟声已满 · 等 7 出现","Charged · watch for 7"):t("钟声已满 · 本回合已用齿","Charged · notch spent this round")}
    </strong>}
    {s.machine.core==="repair"&&s.machine.silver===2&&<strong className="cl-status">
      {t("焊满 · 再中铃线 +","Welds full · next bell line +")}{roomAt(s).bet*.8}
    </strong>}
    {canChange&&s.phase==="rest"&&<small>{t("换机芯也会换一组适配它的零件。原机芯的进度保留。","Switching cores changes the offers. Each core keeps its meter.")}</small>}
    {!canChange&&<small>{t("进房或休息时可以换机芯。","Change cores on arrival or during a break.")}</small>}
    {!!s.machine.parts.length&&<small>{t("机芯先动，配件按槽号发动。改图案后重验一次，再算谢幕灯和复调针。","Core first, then parts by slot. Recheck changed symbols once before Encore and Second voice.")}</small>}
    {orderNote(t,s.machine)&&<strong className="c-warn">{orderNote(t,s.machine)}</strong>}
    {s.machine.parts.map((p,i)=><div className="c-part" key={p}>{art(p)}<div><b>{i+1} · {title(t,p)}</b>
      {partStatus(t,s.machine,p,s)&&<strong className="cl-status">{partStatus(t,s.machine,p,s)}</strong>}
      <p>{rule(t,p,s.rules)}</p>
      {partWarning(s.machine,p,t)&&<strong className="c-warn">{partWarning(s.machine,p,t)}</strong>}
      {canChange&&p==="supper"&&<button onClick={()=>send({type:"meal"})}>{s.machine.meal==="fruit"?t("已选水果 · 切换","Fruit · Change"):t("已选其他 · 切换","Other · Change")}</button>}
      {canChange&&s.bench.length>0&&<button aria-pressed={slot===i} onClick={()=>setSlot(i)}>{t("换这件","Replace slot ")}{i+1}</button>}
    </div></div>)}
    {canChange&&s.bench.length>0&&<><h3>{t("备件 · 装到槽位 ","Spare → slot ")}{slot+1}</h3>{s.bench.map((p,index)=>
      <button key={p} onClick={()=>send({type:"swap",index,slot})}>{title(t,p)}<small className="cl-spare">{rule(t,p,s.rules)}</small></button>)}</>}
  </section>;
}
function VineFace({lamp}:{lamp:Stay["lamp"]}){
  const marked=lamp==="diagonal-up"?[2,4,6]:[0,4,8];
  return <div className="cg-drawing" aria-hidden="true">
    {[0,1,2,3,4,5,6,7,8].map(i=><i key={i} data-via={marked.includes(i)||undefined}/>)}
  </div>;
}
export function TaskSettings({s,t,send,review,onReplay,clue}:PanelProps&{clue?:string}){
  if(s.room===3)return <div className="c-mission"><MatchSettings s={s} t={t} send={send}/></div>;
  const fresh=s.phase==="ready"&&!s.spins.length;
  const editable=fresh||s.phase==="rest";
  const r=s.room;
  const hasVine=lampActive(s);
  const matched=hasVine?s.spins.find(pair):undefined;
  const rest=s.phase==="rest";
  const compact=rest&&!!s.spins.length;
  const slip=rest&&review&&onReplay?<GardenSlip review={review} t={t} open={onReplay}/>:null;
  const alternative:Stay={...s,contract:s.contract==="burst"?"steady":"burst"};
  const starChoices=r===5&&rest?[true,false].filter(used=>s.spins.some(x=>x.payout&&(x.action!=="keep")===used)):[];
  return <div className="c-mission">
    {r!==1&&r!==2&&<b>{met(s)?"✓ ":"◇ "}{mission(t,s)}</b>}
    {r===5&&<TwinLights s={s} t={t}/>}
    {r===5&&rest&&s.spins.length>0&&<p>{s.firstStar===false?
      t("已留自然星。下回合拨一列或敲钟，得分才算。","Natural star kept. Score with a nudge or ring next round."):
      s.firstStar===true?t("已留用齿星。下回合要有一盘不拨也得分。","Notch star kept. Bank a prize untouched next round."):
      t("自然星靠原盘得分，用齿星靠拨动或敲钟得分。","Bank untouched for Natural; score with a nudge or ring for Notch.")}</p>}
    {starChoices.length===2&&<p>{t("两种星都有，留一颗。下回合赢另一种。","Both stars earned. Keep one and win the other next round.")}</p>}
    {r===5&&rest&&!starChoices.length&&s.spins.length>0&&<p>{t("下回合还可以把两颗星一起补齐。","You can still earn both stars next round.")}</p>}
    {r===2&&<CityMap s={s} t={t} guide={!rest||!s.spins.length}/>}
    {r!==1&&r!==2&&(!rest||!s.spins.length||r===4)&&<p>{[
      t("每三转能拨一次。收下一盘有奖金的结果，再攒齐房费。","One nudge per three spins. Bank a prize and cover the fee."),
      null,
      null,
      null,
      t("收下至少 60 的一盘，点「录下这一盘」。之后赢到同样多或更多。第九张券才录就晚了。","Bank 60 or more and press Record before ticket nine. Match or beat that score on a later ticket."),
      t("一回合原盘得分，另一回合拨动或敲钟得分。首回合全空，下回合可用两张券补齐。","Spend a notch to win in one round and win untouched in the other. Blank start? Collect both in round two."),
      t("选一组，开转后锁定。两项都要完成。","Pick a pair before spinning. Complete both tasks.")
    ][r]}</p>}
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
    {r===5&&rest&&!!s.spins.length&&<small>{t("用现有旅费补差后，还需 ","After using your bag, still need ")}{Math.max(0,deficit(s)-allowance(s))}{t(" 分"," points")}</small>}
    {starChoices.length>1&&<div className="cl-stars">{starChoices.map(used=>
      <button key={String(used)} aria-pressed={s.firstStar===used} onClick={()=>send({type:"star",used})}>{used?t("留用齿星","Keep nudge star"):t("留自然星","Keep natural star")}<small className="cl-spare">{used?t("下回合原盘赢","Next: win untouched"):t("下回合用齿赢","Next: win with notch")}</small></button>)}
    </div>}
  </div>;
}
export function RecordKey({s,t,send}:PanelProps){
  const index=s.spins.length-1;
  if(s.room!==4||recordMet(s)||(s.spins[index]?.payout??0)<roomAt(s).bet||s.recording===index)return null;
  return <button className="c-record" onClick={()=>send({type:"record",index})}>● {s.recording===null?t("录下这一盘","Record"):t("改录","Replace")} {s.spins[index]!.payout}</button>;
}
export function BreakRoom(props:PanelProps&{children?:React.ReactNode}){
  const {s,t,send}=props;
  const [picked,setPicked]=useState<Part|null>(null);
  const [slot,setSlot]=useState(0);
  const [draftMeal,setDraftMeal]=useState<Stay["machine"]["meal"]|null>(null);
  const choosingMeal=picked==="supper"&&s.rules===10;
  const meal=draftMeal??s.machine.meal;
  const details=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    if(!picked||!details.current)return;
    const box=details.current.getBoundingClientRect();
    const viewport=window.visualViewport?.height??window.innerHeight;
    if(box.bottom>viewport-12||box.top<0) details.current.scrollIntoView?.({block:box.height>viewport-24?"start":"nearest",behavior:"instant"});
  // Keep the two menu buttons under the same thumb while comparing receipts.
  },[picked,slot]);
  const options=offers(s);
  const opening=s.room===0&&s.spins.length===3;
  const full=s.machine.parts.length>=capacity(s);
  const bet=roomAt(s).bet;
  function trial(p:Part,index:number) {
    const proposed=[...s.machine.parts];
    proposed[full?index:proposed.length]=p;
    return {...s.machine,parts:proposed,meal:p==="supper"&&s.rules===10?meal:s.machine.meal};
  }
  function select(p:Part) {
    setPicked(p);
    if(!full)return;
    const safe=s.machine.parts.findIndex((_,i)=>{
      const m=trial(p,i);
      return m.parts.every(id=>!partWarning(m,id,t));
    });
    setSlot(safe<0?0:safe);
  }
  const proposed=picked?trial(picked,slot):null;
  const fit=picked&&proposed?comparison(s,proposed,picked):undefined;
  const example=picked&&!fit?.useful?practice(t,s,picked,meal):null;
  return <>
    {(s.room!==0||!s.spins.length)&&<TaskSettings {...props}/>}
    {props.children}
    <div className="cl-try">{opening?<><b>{title(t,s.machine.core)} · {t("前三盘试算","First three")}</b>
      <span>{t("点开试装 · 不改房账","Tap to try · not banked")}</span></>:s.spins.length?
      t("先点一件，用刚才三盘试装","Tap to try a part on your last three spins"):
      t("改签 · 换件后重新进房","Rebooked · Refit before entering")}</div>
    <RecordKey {...props}/>
    <div className="c-offers" data-trial={opening||undefined}>{options.map(p=><button key={p} aria-pressed={picked===p} onClick={()=>select(p)}>
      {art(p)}{opening?<TrialTag s={s} t={t} part={p} machine={trial(p,0)}/>:<span><b>{title(t,p)}</b>{rule(t,p,s.rules)}</span>}<i>›</i></button>)}</div>
    {picked&&options.includes(picked)&&<section ref={details} className="c-sample">
      {opening&&proposed&&<TrialRule s={s} t={t} part={picked} machine={proposed}/>}
      {full&&<div className="cl-replace">{t("替换","Replace")} {s.machine.parts.map((p,i)=><button type="button" key={p} aria-pressed={slot===i} onClick={()=>setSlot(i)}>{i+1} · {title(t,p)}</button>)}</div>}
      {full&&<small>{title(t,s.machine.parts[slot]!)}{t(" 收进备件"," moves to spares")}
        {s.bench.length===2&&t("，移除旧备件 ",". Drops oldest spare: ")}{s.bench.length===2&&title(t,s.bench[1]!)}</small>}
      {proposed&&proposed.parts.map(id=>partWarning(proposed,id,t)&&
        <p key={id} className="c-warn">{title(t,id)} · {partWarning(proposed,id,t)}</p>)}
      {proposed&&orderNote(t,proposed)&&<p className="c-warn">{orderNote(t,proposed)}</p>}
      {choosingMeal?<><small>{t("餐车选餐 · 进房或休息时还能换","Choose a menu · Change on arrival or at a break")}</small>
        <div role="group" aria-label={t("餐车选餐","Night cart menu")} className="cl-stars">
          {(["fruit","other"] as const).map(option=><button type="button" key={option} aria-pressed={meal===option}
            onClick={()=>setDraftMeal(option)}>
            {meal===option&&<span aria-hidden="true">✓ </span>}
            {option==="fruit"?t("水果","Fruit"):t("铃、7、百搭","Bell, 7 or Wild")}
          </button>)}
        </div></>:proposed&&partStatus(t,proposed,picked)&&<small>{title(t,picked)} · {partStatus(t,proposed,picked)}</small>}
      {fit?.useful?<FitProof key={picked+":"+slot+":"+meal} fit={fit} pick={picked} s={s} t={t}/>:
        <small>{!s.spins.length?t("改签后还没有可试的盘面。","No spins yet after rebooking."):
          !fit?t("换装后无法照原样敲钟，这三盘不能对照。","The bell can't ring the same way after this change. No fair comparison."):
          t("上三盘没有可对照的触发。","No matching example in the last three spins.")}</small>}
      {example&&<div className="c-facts cl-slip" aria-live="polite">
        <div className="cl-stamp"><MiniGrid grid={example.to.grid}/><div>
          <b>{t("固定例盘 · 不入账","Practice · not banked")}</b>
          <strong>{example.from.payout} → {example.to.payout}</strong>
          <span>{example.caption}</span>
        </div></div>
      </div>}
      {proposed&&!partWarning(proposed,picked,t)&&(!fit?.fired||fit.fromTotal===fit.toTotal)&&
        <p className="cl-next"><b>{t("装好后","Try this")} · </b>{trialTip(t,s,proposed,picked)}</p>}
      <button className="c-gold" onClick={()=>send({type:"install",part:picked,slot,...(choosingMeal?{meal}:{})})}>{t("装上并继续","Fit & continue")} · {title(t,picked)}</button>
    </section>}
    <TuningBench machine={s.machine} english={t("","en")==="en"} onApply={edit=>send({type:"tune",edit})}/>
    {canExchange(s)&&<button onClick={()=>{send({type:"exchange"});setPicked(null)}}>{t("换第三件 −","Redraw last choice −")}{bet} · {t("本房不再补款","Forfeit top-up")}</button>}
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

export function Bill({s,t,send,review,onReplay,active=true,previousTake,children,english=t("zh","en")==="en"}:PanelProps&{children?:React.ReactNode;english?:boolean;active?:boolean;previousTake?:KeyCard|undefined}) {
  const best=s.spins.reduce((n,x,i)=>x.payout>s.spins[n]!.payout?i:n,0);
  const [index,setIndex]=useState(best);
  const below=callBelow(s);
  const reply=below&&(s.spins.find(x=>unison(below,x))??s.spins.find(x=>answers(below,x)));
  const taskIndex=s.room===1?s.spins.findIndex(pair):-1;
  const task=s.spins[taskIndex];
  const pins=s.room===5?twinSheet(s):null;
  const device=task?.effects.find(e=>!["base","lamp","recheck"].includes(e.source));
  const ok=cleared(s);
  const short=Math.max(0,deficit(s)-allowance(s));
  return <>
    <div className="c-statement c-bill-totals">
      <p>{t("本房奖金","Room winnings")} <b>{total(s)}</b></p>
      <p>{t("房费","Room fee")} <b>−{roomAt(s).fee}</b></p>
      {!!deficit(s)&&<p>{t("旅费可补","Available top-up")} <b>{Math.min(allowance(s),deficit(s))}</b></p>}
      {task&&device?<p><span>{t("委托 · 第 ","Task · #")}{task.ordinal}{t(" 盘","")} {task.lamp==="diagonal-up"?"↗":"↘"} + {title(t,device.source)}</span><b>✓</b></p>
        :<p>{mission(t,s)} <b>{met(s)?"✓":"—"}</b></p>}
      {s.room===6&&!met(s)&&s.royal.filter(id=>!met(s,id)).map(id=><p key={id}>
        <span>{t("还差","Need ")}{t(ROOMS[id]!.zh,ROOMS[id]!.en)}</span><span>{mission(t,s,id)}</span>
      </p>)}
      {pins&&<TwinLights s={s} t={t}/>}
      <p>{ok?t("交付后旅费","Bag after payment"):short?t("尚缺房费","Still short"):t("房费已够 · 委托未完成","Fee covered · task unfinished")}<b>{ok?s.bag+total(s)-roomAt(s).fee:short||""}</b></p>
    </div>
    {!ok&&children}
    {s.room===0&&<FittedReceipt s={s} t={t}/>}
    {!ok&&s.room===2&&<CityMap s={s} t={t}/>}
    {!ok&&review&&review.kind!=="actual"&&onReplay&&<GardenSlip review={review} t={t} open={onReplay}/>}
    {ok?<><div className="c-ticket-picker">{s.spins.map((x,i)=><button key={i} aria-pressed={i===index} onClick={()=>setIndex(i)} data-echo={answers(below,x)||undefined}>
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

      {s.room===2&&<NightPost t={t} lit={windows(s.spins)} spin={s.spins[index]!} paid={false}/>}
      <PrintCue s={s} spin={s.spins[index]!} bestReply={reply} t={t}/>
      <PressPreview below={below} key={index} active={active} previous={previousTake} english={english}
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

function FitProof({fit,pick,s,t}:{fit:Fitting;pick:Part;s:Stay;t:T}){
  const {rows,fired,focus,fromTotal,toTotal}=fit;
  const [index,select]=useState(rows.indexOf(focus));
  const row=rows[index]!;
  const {from,to,event,gained,lost}=row;
  const diff=toTotal-fromTotal;
  const before=windows(rows.map(r=>r.from)), after=windows(rows.map(r=>r.to));
  const change=(n:number)=>n>0?"+"+n:n<0?String(n):"±0";
  const label=title(t,pick);
  return <div className="c-facts cl-slip cp-proof">
    <div className="cp-gross"><span>{s.room===0?t("三盘试算","Trial total"):t("三盘合计","Three spins")} · {title(t,s.machine.core)}</span>
      <strong data-less={diff<0||undefined}>{fromTotal} → {toTotal} ({change(diff)})</strong></div>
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
    <small>{t("两边都用当前机芯，照原手法连试三盘。不改房账。","Same moves, current core on both sides. Trial only.")}</small>
  </div>;
}
