/** @jsxImportSource react */
import {useState} from "react";

import {playSfx,unlockAudio} from "@/presentation/audio";
import {ChimeDrums} from "../ChimeDrums";
import {allowance,cleared,deficit,met,preview,roomAt,step,total} from "../campaign";
import {translateFor} from "../copy";
import {TwinLights} from "../feedback/MissionPlate";
import {receiptLine} from "../feedback/status";
import {twinReplay} from "./twinReplay";
import "./twins.css";

const options=["keep",0,1,2] as const;
type Move=typeof options[number];

function LastTicket({english,reduce,onClose,seed,swap}:{
  english:boolean;reduce:boolean;onClose:()=>void;seed:838|412;swap:()=>void;
}){
  const t=translateFor(english);
  const [s]=useState(()=>twinReplay(seed));
  const [action,pick]=useState<Move|null>(null);
  const [tried,mark]=useState<Partial<Record<Move,number>>>({});
  if(!s)return <p>{t("这张存根暂时无法重放。","Ticket unavailable.")}</p>;
  const held=preview(s,"keep");
  const choose=(move:Move)=>{
    const ticket=preview(s,move);
    unlockAudio();
    playSfx(move==="keep"?"ui":"hold");
    mark(old=>({...old,[move]:ticket.payout}));
    pick(move);
  };
  const next=action===null?s:step(s,{type:"collect",action});
  const win=action!==null&&cleared(next);
  const gap=Math.max(0,deficit(next)-allowance(next));
  const shown=action===null?held:next.spins.at(-1)!;
  const labels=[t("不拨","Keep"),t("拨左","Left"),t("拨中","Middle"),t("拨右","Right")];
  const prompt=action===null?
    t("赤音：最后一张。原盘值 "+held.payout+" 分。你要拿这笔，还是拿我的房卡？",
      "Akane: Last ticket. Keep "+held.payout+" points, or take my room key?"):
    win?t("赤音：好眼力！少拿 "+(held.payout-shown.payout)+" 分，换来了第二颗星。房费也够。",
      "Akane: Sharp eye! You gave up "+(held.payout-shown.payout)+" points for star two and still covered the fee."):
    !met(next)?action==="keep"?
      t("房费够，只有自然星。再试一次，让用齿那盘也得分。","Fee covered. Still missing the notch star. Try scoring with a nudge."):
      t("用齿却没得分，点不亮星。试试另一列。","No prize, no notch star. Try another reel."):
      t("两颗星都有了，房费还差 "+gap+" 分。哪一列能留下更多连线？","Two stars, but "+gap+" short. Which reel keeps more lines?");
  return <section className="tc-puzzle" data-own-sound>
    <div className="tc-top">
      <div><small>{t("双星 · 最后一张 · 不耗券","Twin Star · Free practice")}　{seed===838?"Ⅰ":"Ⅱ"}</small>
        <strong>{total(next)} <em>/ {roomAt(s).fee}</em></strong></div>
      <TwinLights s={next} t={t}/>
    </div>
    <div className="tc-board">
      <ChimeDrums lightweight grid={shown.grid} strips={s.machine.reels} spinning={false}
        reducedMotion={reduce} spinId={seed} highlighted={shown.lines}
        preview={typeof action==="number"?action:null}
        onColumn={choose} onSwipe={choose} english={english}/>
    </div>
    <div className="tc-picks">{options.map((move,i)=>
      <button key={move} type="button" aria-pressed={move===action} onClick={()=>choose(move)}>
        {labels[i]}{tried[move]!==undefined&&<b>+{tried[move]}</b>}
      </button>)}</div>
    <div className="tc-slip" role="status" data-win={win||undefined}>
      <strong>{action===null?t("目标 · 两颗星，付清房费","Goal · two stars and the fee"):
        win?t("✓ 拿到房卡","✓ Key earned"):met(next)?t("还差房费","Short of the fee"):t("还差用齿星","Missing the notch star")}</strong>
      <p>{prompt}</p>
      <small>{action===null?t("每次从同一盘重试","Same ticket on every try"):
        receiptLine(shown.effects,t)+" = "+shown.payout}</small>
    </div>
    <div className="tc-keys">
      <button onClick={onClose}>{t("返回","Back")}</button>
      <button onClick={()=>{pick(null);mark({})}} disabled={action===null}>{t("重试","Reset")}</button>
      <button onClick={swap}>{seed===838?t("换一题 ›","Next ›"):t("‹ 第一题","‹ First")}</button>
    </div>
  </section>;
}
export function TwinChallenge(props:{english:boolean;reduce:boolean;onClose:()=>void}){
  const [seed,load]=useState<838|412>(838);
  return <LastTicket key={seed} seed={seed} swap={()=>load(seed===838?412:838)} {...props}/>;
}
