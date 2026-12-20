/** @jsxImportSource react */
import { useState } from "react";
import { art } from "../feedback/DeviceArt";
import type { ReelIndex, ReelSet } from "@/core/types";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { begin, preview, step } from "../campaign";
import { ChimeDrums } from "../ChimeDrums";
import { title, translateFor } from "../copy";
import type { Action, Settlement } from "../types";
import "./weld-challenge.css";

const columns=[0,1,2] as const;
const oldStar=[[1,0]] as const;

// Replay a real c10 ticket without dispatch, storage, rewards or the guest's machine.
function replay(){
  let s=begin(913004,"repair",0,10);
  function play(...actions:Action[]){
    for(const action of actions)s=step(step(s,{type:"pull"}),{type:"collect",action});
  }
  play("keep","keep",0);
  s=step(s,{type:"install",part:"curtain"});
  play(0,"keep","keep");
  const beforeWeld=s.spins[5]?.before;
  s=step(step(s,{type:"pay",index:0}),{type:"next"});
  play("keep","keep",2);
  s=step(step(s,{type:"install",part:"supper"}),{type:"pull"});
  if(!beforeWeld||s.room!==1||!s.pending||!s.gear||!s.machine.parts.includes("supper"))return null;
  const [left,middle,right]=s.machine.reels;
  const top=s.pending[1];
  if(beforeWeld.reels[1][top]!=="bell"||middle[top]!=="wild")return null;
  // Undo only the middle strip's sixth-spin weld. The right Star is factory stock.
  const unwelded:ReelSet=[left,middle.map((symbol,i)=>i===top?"bell":symbol),right];
  const old={...s,machine:{...s.machine,reels:unwelded}};
  return {s,old,opening:preview(s,"keep"),results:columns.map(col=>({
    welded:preview(s,col),bell:preview(old,col)
  }))};
}

interface Props { english:boolean; reduce:boolean; onClose:()=>void }
const amount=(spin:Settlement,id:"base"|"supper"|"curtain")=>spin.effects.find(e=>e.source===id)?.amount??0;

export function WeldChallenge({english,reduce,onClose}:Props){
  const t=translateFor(english);
  const [puzzle]=useState(replay);
  const [chosen,choose]=useState<ReelIndex|null>(null);
  const [tried,mark]=useState<number>(0);
  const [bell,remove]=useState(false);
  const [solved,solve]=useState(false);
  if(!puzzle)return <p>{t("这道旧题暂时无法重放。","This ticket is unavailable.")}</p>;
  const {s,old,opening,results}=puzzle;
  const pair=chosen===null?null:results[chosen]!;
  const shown=pair?(bell?pair.bell:pair.welded):opening;
  const target=results[0]!.welded.payout;
  const difference=pair?pair.welded.payout-pair.bell.payout:0;
  const labels=[t("拨左","Left"),t("拨中","Middle"),t("拨右","Right")];
  function nudge(column:ReelIndex){
    unlockAudio();playSfx("hold");
    choose(column);mark(mask=>mask|(1<<column));remove(false);
  }
  function compare(){
    if(!pair)return;
    unlockAudio();playSfx(bell?"upgrade":"stop");
    if(difference>0)solve(true);
    remove(!bell);
  }
  function reset(){choose(null);remove(false);mark(0);solve(false);}
  const baseLoss=pair?amount(pair.welded,"base")-amount(pair.bell,"base"):0;
  const bonusLoss=pair?amount(pair.welded,"curtain")-amount(pair.bell,"curtain"):0;
  const hint=chosen===null?
    t("点一列或向上拨。每次都从同一盘开始。","Tap or swipe up on a reel. Every try starts from this board."):
    chosen===1?t("旧星被拨出去了。下方新进来的铃只在这一盘变星。","The old Wild slid out. The incoming bell is Wild for this spin only."):
    chosen===2?t("两条线都没经过旧星。试试让最上排也连起来。","Both lines miss the old Wild. Can you light the top row?"):
    !solved?t("两条柠檬线！把中轮上方的星换回铃，会少拿哪些分？","Two lemon lines! Turn the top-middle Wild back into a bell. What disappears?"):
    !bell?t("顶排又连上了，拿回 "+baseLoss+" 分。两条线一起亮，谢幕灯再送 "+bonusLoss+" 分。",
      "Top row restored: +"+baseLoss+". Two lines light Encore for another "+bonusLoss+"."):
    t("顶排断了，少 "+baseLoss+" 分。谢幕灯也熄了，再少 "+bonusLoss+" 分。斜线和餐车还在。",
      "Top line −"+baseLoss+" and Encore −"+bonusLoss+". The diagonal and Night cart still pay.");

  return <section className="weld-lesson" data-bell={bell||undefined} data-solved={solved||undefined}>
    <div className="wl-intro">
      <div><small>{t("花园房 · 第 4 转 · 练习不耗券","Garden · Spin 4 · Free practice")}</small>
        <b>{solved?(difference>0?t("找到了！旧星多拿 ","Solved! The weld added ")+difference+t(" 分"," points"):
          t("这次旧星没帮上忙。","No help from the weld this time.")):
          t("只拨一列，拿到 "+target+" 分。","Score "+target+" with one nudge.")}</b></div>
      <output aria-live="polite" aria-label={t("本次得分","Score")}>
        {bell&&pair&&<small>{pair.welded.payout} → </small>}{shown.payout}
      </output>
    </div>
    <div className="wl-board" data-own-sound>
      <ChimeDrums lightweight grid={shown.grid} strips={(bell?old:s).machine.reels} spinning={false} reducedMotion={reduce}
        highlighted={shown.lines} marked={chosen===1?[]:oldStar} preview={chosen} spinId={4}
        english={english} onColumn={nudge} onSwipe={nudge}/>
    </div>
    <div className="wl-nudges" data-own-sound>
      {columns.map(i=><button key={i} type="button" aria-pressed={chosen===i}
        onClick={()=>nudge(i)}>↑ {labels[i]}
        {!!(tried&(1<<i))&&<b>{results[i]!.welded.payout}</b>}
      </button>)}
    </div>
    <div className="wl-receipt">
      {(["base","supper","curtain"] as const).map(id=>{
        const value=amount(shown,id);
        const prior=pair?amount(pair.welded,id):0;
        return <div key={id} data-gain={value>0||undefined} data-loss={bell&&prior!==value||undefined}>
          {id!=="base"?art(id):<span className="wl-line" aria-hidden="true">≋</span>}
          <div><small>{title(t,id)}</small><b>{bell&&prior!==value&&<><del>{prior}</del>{" "}</>}{value}</b></div>
        </div>;
      })}
    </div>
    <p className="wl-explain" role="status">{hint}</p>
    {pair?<button type="button" className="wl-swap" onClick={compare} data-own-sound>
      {bell?t("把铃焊回百搭","Restore the welded Wild"):t("对照 · 把旧星换回铃","Compare · Restore the bell")}
    </button>:<p className="wl-key">{t("虚线框里那颗星，是标准房第 6 转焊出来的。","The outlined Wild was welded on spin 6 in Standard.")}</p>}
    <div className="wl-controls">
      <button type="button" onClick={reset} disabled={!pair}>{t("重试","Reset")}</button>
      <button type="button" onClick={onClose}>{solved?t("完成","Done"):t("返回","Back")}</button>
    </div>
  </section>;
}
