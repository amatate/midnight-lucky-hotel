/** @jsxImportSource react */
import { cityView, lanes, routeName } from "./panorama";
import { allowance, burst, deficit, lineCount, roomAt, steady, total, met, twinSheet, type Stay, type Task, type Ticket } from "../campaign";
import type { T } from "../copy";
import { gramophoneReadout } from "./mission";
import "./mission.css";
import { arrow } from "./garden";
import { MatchPlate } from "./MatchBoard";
import { GardenPlate } from "./GardenLights";
import { feePlan } from "./FeePlan";

type State="lit"|"preview"|"idle";
const light=(on:boolean,lit:boolean):State=>on?"lit":lit?"preview":"idle";

export function TwinLights({s,next=s,t}:{s:Stay;next?:Stay;t:T}) {
  const now=twinSheet(s), after=twinSheet(next);
  return <span className="ct-pair">
    {(["natural","spent"] as const).map((kind,i)=>{
      const banked=now[kind];
      const other=kind==="natural"?after.firstNatural:after.firstSpent;
      const status=light(!!banked,!!after[kind]);
      // Both can have qualified before the break but only one is pinned.
      const alternate=!banked&&!after[kind]&&!!other&&next.spins.length<=3;
      const label=i===0?t("自然","Natural"):t("用齿","Notch");
      return <span key={kind} data-star={kind} data-state={alternate?"option":status}>
        <i aria-hidden="true">{alternate?"◇":status==="idle"?"☆":"★"}</i>{label}
        <small>{banked?"#"+banked.ordinal:alternate?t("可选","Pick"):status==="preview"?t("待收","Bank"):""}</small>
      </span>;
    })}
  </span>;
}

function OldKey({s,next,r,t}:{s:Stay;next:Stay;r:Task;t:T}){
  const ready=met(s,r);
  const label=r===1?t("双灯","Vine"):r===2?t("双窗","Lines"):s.contract==="burst"?t("爆发","Burst"):t("稳定","Steady");
  const goal=r===1?arrow(s.lamp)+" "+label:r===2?t("窗 ","Lines ")+lineCount(next)+"/2":
    s.contract==="burst"?t("单盘 ","Best ")+burst(next)+"/"+(3*roomAt(s).bet):t("稳 ","Wins ")+steady(next)+"/3";
  const earned=met(next,r);
  const improved=r===1?earned:r===2?lineCount(next)>lineCount(s):s.contract==="burst"?burst(next)>burst(s):steady(next)>steady(s);
  return <span className="ct-tooth" data-state={light(ready,improved)}>
    {ready?"✓ "+label:earned?t("待收 ","Bank ")+label:goal}
  </span>;
}

function Signal({s,next,t}:{s:Stay;next:Stay;t:T}){
  if(s.room===5)return <TwinLights s={s} next={next} t={t}/>;
  // Once both seals are banked they no longer compete with the rent for
  // space. Use the same allowance as the bill, without spending the bag.
  if(s.room===6&&met(s)){
    const {limit,left,required}=feePlan(next);
    const pending=next!==s;
    const short=limit?t("补后差 ","After top-up −"):t("还差 ","Short ");
    const enough=deficit(next)?t("可补齐","Can top up"):t("房费够了","Fee met");
    return <small className="ct-rent">{pending?t("收下：","Bank: "):""}
      {required?short+required:enough}{left&&required?" · "+t("余 "+left+" 盘",left+" left"):""}</small>;
  }
  if(s.room===6)return <span className="ct-keys">{s.royal.map(r=><OldKey key={r} s={s} next={next} r={r} t={t}/>)}</span>;
  return null;
}

function Gramophone({s,next,t}:{s:Stay;next:Stay;t:T}){
  const {recorded,reply,target,candidate,preview,tooLate,deadline}=gramophoneReadout(s,next);
  const approaching=preview&&preview.payout>=target?preview:undefined;
  const stamp=(spin:Ticket)=>"#"+spin.ordinal+" · "+spin.payout;
  const read=(spin:Ticket)=>t("第 "+spin.ordinal+" 盘 "+spin.payout+" 分","spin "+spin.ordinal+", "+spin.payout+" points");
  const recordGoal=t("单盘录音 ≥","Record ≥")+target;
  const matchGoal=t("再赢 ≥","Match ≥")+target;
  const reading=():[string,string,string]=>{
    if(recorded){
      const a=t("录音 ","Rec ")+stamp(recorded);
      const summary=t("已录下","Recorded ")+read(recorded);
      if(reply)return [a,t("✓ 追上 ","✓ Hit ")+stamp(reply),
        summary+t("。已追上：",". Matched by ")+read(reply)];
      const goal=summary+t("。之后单盘至少要 "+target+" 分。",". Match or beat "+target+" in one later spin.");
      if(approaching)return [a,t("待收 ","Bank ")+stamp(approaching),
        goal+t("待收下确认："," Preview, bank to match: ")+read(approaching)];
      if(candidate)return [a,matchGoal,
        goal+t("也可改录"," Or replace it with ")+read(candidate)];
      return [a,matchGoal,goal+(preview?t("预览："," Preview: ")+read(preview):"")];
    }
    if(tooLate)return [t("未录音","No recording"),t("错过录音时机","Too late"),t(
      "还没录音。最后一盘不能录音。","No recording. You cannot record the final spin.")];
    if(candidate)return [t("可录 ","Ready ")+stamp(candidate),
      candidate.ordinal===deadline?t("最后录音机会","Last chance"):t("若录，追 ≥","Then ≥")+candidate.payout,
      t("尚未录音。可录下","Not recorded yet. You can record ")+read(candidate)+
      t("，之后至少追到 "+candidate.payout+" 分。"," and match or beat "+candidate.payout+" later.")+
      (candidate.ordinal===deadline?t("这是最后一次录音机会。"," Last chance to record."):"")];
    if(approaching)return [recordGoal,t("待收 ","Bank ")+stamp(approaching),
      t("预览：","Preview: ")+read(approaching)+t("。收下后可以录音，尚未录下。",". Bank first, then record. Not recorded yet.")];
    return [recordGoal,t("最迟第 "+deadline+" 盘","By spin #"+deadline),
      t("最迟在第 "+deadline+" 盘录下至少 "+target+" 分。之后再追平或超过。",
        "Record at least "+target+" points by spin "+deadline+". Then match or beat it.")];
  };
  const [first,second,description]=reading();
  const ratio=reply?1:Math.min(1,(preview?.payout??candidate?.payout??0)/target);
  return <span className="ct-plate ct-gramophone" data-room="4" data-complete={!!reply||undefined}
    role="img" aria-label={description}>
    <span aria-hidden="true" className="ct-needle" data-state={light(!!reply,!!approaching)}>
      <i style={{transform:"rotate("+(7+ratio*29)+"deg)"}}/>
    </span>
    <span className="ct-takes" aria-hidden="true">
      <span>{first}</span>
      <span data-state={light(!!reply,!!approaching)}>{second}</span>
    </span>
  </span>;
}

// Reserved for the fee panel. The committed balance always stays on the left.
// Dashed lights project the selected action; no part of a hidden roll is passed in.
export function MissionPlate({s,next=s,t}:{s:Stay;next?:Stay;t:T}){
  if(s.room===0)return <FirstPlate s={s} next={next} t={t}/>;
  if(s.room===3)return <MatchPlate s={s} next={next} t={t}/>;
  if(s.room===2)return <WindowPlate s={s} next={next} t={t}/>;
  if(s.room===1)return <GardenPlate s={s} next={next} t={t}/>;
  if(s.room===4)return <Gramophone s={s} next={next} t={t}/>;
  const done=met(s);
  const count=(state:Stay)=>state.room===5?twinSheet(state).count:state.royal.filter(id=>met(state,id)).length;
  const earned=count(s),after=count(next);
  const label=s.room===5?t("双星","Twin Star"):t("皇家双印","Royal seals");
  return <span className="ct-plate" data-room={s.room} data-complete={done||undefined}>
    <small>{done?"✓ ":""}{label} {earned}/2{after>earned?" → "+after+"/2":""}</small>
    <Signal s={s} next={next} t={t}/>

  </span>;
}

function WindowPlate({s,next,t}:{s:Stay;next:Stay;t:T}){
  const {lit,fresh,count}=cityView(s,next);
  const progress=lit.length+(fresh.length?" → "+count:"");
  const due=deficit(next), topUp=Math.min(due,allowance(next));
  const bill=due?(s===next?t("差 ","Due "):t("收后差 ","After: −"))+due+
    (topUp?t(" · 可补 "," · Top-up ")+topUp:""):
    s===next?t("房费已够","Fee met"):t("收下够房费","Bank · fee met");
  const heading=lit.length>=2?t("✓ 夜邮 ","✓ Post ")+progress+"/5":
    t("委托两窗 · ","Light two · ")+progress;
  const label=heading+" · "+t("已亮 ","Lit ")+(routeName(lit,t)||t("无","none"))+
    (fresh.length?t(" · 待收 "," · Pending ")+routeName(fresh,t):"");
  return <span className="ct-plate cp-plate" data-room="2" data-complete={lit.length>=2||undefined}
    role="img" aria-label={label+" · "+bill}>
    <small aria-hidden="true">{heading}</small>
    <small className="cp-gap" aria-hidden="true">{bill}</small>
    <span className="ct-sky" aria-hidden="true">{lanes.map(id=>
      <i key={id} data-state={light(lit.includes(id),fresh.includes(id))} data-window={id}>
        <svg viewBox="0 0 24 21"><path d={({top:"M3 4h18",middle:"M3 10.5h18",bottom:"M3 17h18","diagonal-up":"M3 18L21 3","diagonal-down":"M3 3L21 18"})[id]}/></svg>
      </i>)}</span>
  </span>;
}

// One strip of three coupons, not a second win condition. The current
// ticket stays unpunched until collection, including during the reel throw.
function FirstPlate({s,next,t}:{s:Stay;next:Stay;t:T}) {
  const preview=next!==s;
  const due=deficit(next);
  const after=total(next);
  const use=s.machine.core==="chapel"?t("拨或敲共 1 次","1 nudge or ring"):t("3 盘可拨 1 次","1 nudge per 3");
  const money=preview?t("收后 "+after,"Bank → "+after):
    s.gear?use:t("本回合已用齿","Notch used");
  const fee=due?t("差 "+due,"Need "+due):t("房费已够","Fee met");
  const punched=s.phase==="rest"||s.phase==="bill"?3:s.spins.length%3;
  const first=s.spins.length-punched+1;
  const beforeBreak=first===1;
  const caption=beforeBreak?t("工房","Fit"):t("房账","Bill");
  return <span className="ct-plate ct-stubs" data-room="0" data-complete={!due||undefined}>
    <small>{money} · {fee}</small>
    <span className="ct-coupons" aria-label={t("本回合已收 "+punched+" 盘，三盘后去"+caption,
      punched+" of 3 spins banked. Then: "+caption)} role="img">
      {[0,1,2].map(i=><i key={i} data-stub={i<punched?"used":i===punched?"current":"next"}>
        {i<punched?"✓":first+i}
      </i>)}<span>› {caption}</span>
    </span>
  </span>;
}
