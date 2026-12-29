import { arrow, lights, deviceName } from "./garden";
import type { Settlement } from "../types";
import { lampActive, allowance, canRing, cleared, deficit, met, missingChance, preview, projectTicket, roomAt, twinSheet, type Stay } from "../campaign";
import type { T } from "../copy";
import type { Action } from "../types";

const project = (s:Stay, action:Action) => projectTicket(s,action,preview(s,action));

// No answer key: compare only legal moves on this glass, never another
// draw. On the last ticket a pair is useful only if the whole bill clears.
export function roomOpportunity(s:Stay, action:Action) {
  if((s.room!==1&&s.room!==6)||!s.gear||s.phase!=="choose"||!s.pending)return null;
  const last=s.spins.length+1===roomAt(s).tickets;
  const garden=lampActive(s)&&!met(s,1);
  const home=s.room===6&&s.spins.length>=6;
  if(!garden&&!home)return null;
  const held=project(s,"keep");
  const ring=canRing(s)?project(s,"chime"):null;
  const nudges=([0,1,2] as const).map(i=>project(s,i));
  const selected=action==="keep"?held:action==="chime"?ring:nudges[action];
  if(!selected)return null;
  if(home&&!cleared(selected)&&!cleared(held)){
    if(ring&&cleared(ring))return "ring" as const;
    if(nudges.some(cleared))return "finish" as const;
  }
  if(!garden||met(selected,1)||met(held,1))return null;
  // A Royal seal bought with lost rent can make a solved room unpayable.
  // Only advertise it if it ties or beats the best visible score, or if
  // the room is already funded. The Garden itself is a task-first lesson.
  const score=(next:Stay)=>next.spins.at(-1)!.payout;
  const best=s.room===6?Math.max(score(held),...nudges.map(score),ring?score(ring):0):0;
  if(s.room===6&&s.spins.length%3!==2&&best===score(held)&&deficit(held)>allowance(held))return null;
  if(nudges.some(next=>{
    return met(next,1)&&(!last||cleared(next))&&
      (score(next)>=best||deficit(next)<=allowance(next));
  }))return "pair" as const;
  return null;
}

export function opportunityCue(kind:ReturnType<typeof roomOpportunity>, action:Action,t:T) {
  if(kind==="ring")return action==="keep"?t("敲钟就够通关","Ring to clear"):t("复原再敲钟就够通关","Cancel and Ring to clear");
  if(kind==="finish")return action==="keep"?t("试拨有机会凑齐双印和房费","Try a reel for seals + rent"):
    t("换一列试试 · 有机会通关","Try another reel to clear");
  if(kind==="pair")return action==="keep"?t("这盘能亮双灯 · 点列试拨","Both possible · Try a reel"):
    t("换一列试拨 · 这盘能亮双灯","Try another reel for both");
  return null;
}

/** Only intercept an avoidable dead end. No future draw: until the bill,
 * an alternative merely has to leave enough tickets and a usable notch. */
export function caution(s:Stay, action:Action, t:T):string|null {
  if(s.phase!=="choose" || !s.pending || !s.gear || s.spins.length<3)return null;
  if(s.room===4){
    if(s.recording!==null || s.spins.length+2!==roomAt(s).tickets)return null;
  }else if(s.room!==5)return null;
  const moves:Action[]=["keep",0,1,2];
  if(canRing(s))moves.push("chime");
  if(!moves.includes(action))return null;

  const next=project(s,action);
  const dead=missingChance(next);
  if(next.phase==="bill" ? cleared(next) : !dead)return null;
  const alternative=moves.some(move=>{
    if(move===action)return false;
    const other=project(s,move);
    return other.phase==="bill" ? cleared(other) : !missingChance(other);
  });
  if(!alternative)return null;

  if(dead==="record")return t("最后录音机会 · 这手不能录","Last chance · Can’t record this");
  if(dead==="notch")return t("这拨没分，用完齿就补不了星","No prize · last notch lost");
  if(dead==="tickets")return t("收下只剩一张，补不了两颗星","Two stars need two tickets");
  const {natural,spent}=twinSheet(next);
  if(!spent)return t("最后一张 · 要用齿赢","Last ticket · win with notch");
  if(!natural)return t("最后一张 · 要原盘赢","Last ticket · win untouched");
  const gap=deficit(next)-allowance(next);
  return t("双星齐 · 房费还差 "+gap,"Both stars · short "+gap);
}

// A swipe normally banks immediately. Pause on the preview if moving that
// reel would break an untouched match the guest hasn't banked yet.
export function breaksPair(s:Stay,action:Action){
  return lampActive(s)&&!met(s,1)&&s.phase==="choose"&&!!s.pending&&s.gear
    &&typeof action==="number"&&lights(preview(s,"keep").effects).both&&!lights(preview(s,action).effects).both;
}

/** For the untouched Garden board only. A charge or another part may
 * already complete the task; in that case don't upsell a bell strike. */
export function chapelHint(s:Stay, t:T):string|null {
  if(!lampActive(s) || s.machine.core!=="chapel" || s.phase!=="choose" || !s.pending || met(s,1))return null;
  const kept=project(s,"keep");
  if(met(kept,1) || !kept.spins.at(-1)?.effects.some(e=>e.source==="lamp"))return null;
  if(!s.gear)return t("斜灯亮了，没齿敲钟","Vine lit · no notch to ring");
  if(s.machine.omen<2)return t("斜灯亮了，钟声还没蓄满","Vine lit · bell not charged");
  if(!canRing(s))return t("斜灯亮了，盘上没 7，敲不了钟","Vine lit · no 7 to ring");
  if(!met(project(s,"chime"),1))return null;
  return s.room===6?t("斜灯亮了，敲钟点亮花园","Vine lit · ring for Garden"): t("斜灯亮了，敲钟就能完成委托","Vine lit · ring to finish task");
}

// Compare only the visible glass with the proposed move. Do not highlight
// a "best" reel or precompute another stop.
export function vineHint(s:Stay, original:Settlement, current:Settlement, action:Action, t:T) {
  if(!lampActive(s)||met(s,1)||s.phase!=="choose"||!s.pending)return null;
  const {line,device,both}=lights(current.effects);
  if(both)return s.room===6?t("双灯齐，收下点亮花园","Both lit · bank for Garden"):
    t("双灯齐，收下完成委托","Both lit · bank to finish");
  if(action!=="keep"&&lights(original.effects).both){
    return line?t("机件灭了 · 复原可保双灯","Device lost · Cancel for both"):
      device?t("斜灯灭了 · 复原可保双灯","Vine lost · Cancel for both"):
      t("两灯都灭了 · 复原可保双灯","Both lost · Cancel to restore");
  }
  if(line){
    const bell=action==="keep"?chapelHint(s,t):null;
    if(bell)return bell;
    return t("斜线中了 · 还差机芯或配件","Vine lit · need a core or part");
  }
  if(device)return deviceName(t,device)+t("亮了 · 还缺 "," lit · need ")+arrow(s.lamp)+t(" 连线"," line");
  return null;
}
