/** @jsxImportSource react */
import type { Print, Stay } from "../campaign";
import type { T } from "../copy";
import { lanes, markName, routeName, windows, type Lane } from "../feedback/panorama";
import { WindowStreet } from "./WindowStreet";
import "./night-post.css";

// A real stamp needs a paid, whole-room skyline. Older cards only prove
// the lines on their print. Selecting a slip never repaints another night.
function Seal({n}:{n:number}){
  return <svg className="cp-seal" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="22"/><circle cx="24" cy="24" r="18" strokeDasharray="2 2"/>
    {n===5?<><path d="M10 29h28M15 33h18M21 37h6M15 26a9 9 0 1 1 18 0M24 9v5m-9-2 3 4m12 0 3-4M10 19l4 1m20 0 4-1"/></>:
      <path d="M28 11a13 13 0 1 0 9 17A12 12 0 0 1 28 11ZM33 14v8m-4-4h8"/>}
  </svg>;
}

type PostProps={t:T; lit:readonly Lane[]|undefined; spin:Print; paid:boolean};
export function NightPost({t,lit,spin,paid}:PostProps){
  const gold=windows([spin]);
  const n=lit?.length??0;
  const foil=gold.length?t("金窗 · ","Gold · ")+routeName(gold,t):t("月牙 · 没有连线","Crescent · No line");
  const title=(lit?markName(n,t)+" "+n+"/5":t("单票夜景","One slip"))+" · #"+spin.ordinal;
  return <div className="cp-post" data-rank={n} data-paid={paid||undefined} aria-live={paid?"off":"polite"}>
    <WindowStreet lit={lit??gold} gold={gold} compact={paid} moon={!gold.length}/>
    <div className="cp-type">
      {n>=4&&<Seal n={n}/>}
      <span>{!paid&&t("试印 · ","Proof · ")}{title}</span><b>{foil}</b>
    </div>
    {paid&&n>=4&&<div className="cp-note">{n===5?
      t("诗织：前台那盏也灭了。让她再睡五分钟吧。","Shiori: The desk lamp’s out. Give her five more minutes."):
      t("诗织：还暗着的那一扇，我替你挂了个月亮。","Shiori: I hung a moon in the last dark window.")}</div>}
  </div>;
}

export function CityMap({s,t,guide=false}:{s:Stay;t:T;guide?:boolean}){
  const lit=windows(s.spins);
  const missing=lanes.filter(id=>!lit.includes(id));
  const tally=t("已亮 ","Lit ")+lit.length+"/5";
  return <div className="cp-map">
    <WindowStreet lit={lit}/>
    <div><span>{tally}</span>
      <b>{!lit.length?t("三横两斜 · 收下两种线","Win two different lines"):
        missing.length?t("未亮 ","Dark ")+routeName(missing,t):t("五窗齐 · 破晓戳","All five · Dawn stamp")}</b>
    </div>
    {guide&&<p>{t("每条新线点亮对街一扇窗。重复中奖也给钱。两扇完成委托，付清房费就能印卡。",
        "Each new line lights a window. Repeats still pay. Light two and cover the fee for a key.")}</p>}
    {lit.length<5&&<p>{t("可选 · 亮四扇得月夜戳，五扇得破晓戳。","Optional · Moon stamp for four, Dawn for five.")}</p>}
  </div>;
}
