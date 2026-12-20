import { allowance, cleared, shortOnSteady, deficit, met, preview, projectTicket, roomAt, type Print, type Stay } from "../campaign";
import type { T } from "../copy";
import type { Action } from "../types";

type Rule = Stay["contract"];
type Slip = Pick<Print,"payout">;

export function result(guest: readonly Slip[], rival: readonly Slip[], rule: Rule, bet: number) {
  const tally = (slips: readonly Slip[]) => rule==="burst"
    ? Math.max(0,...slips.map(x=>x.payout)) : slips.filter(x=>x.payout>=bet).length;
  const you=tally(guest), she=tally(rival);
  return {you,she,lead:Math.sign(you-she)};
}

export function scoreName(rule:Rule,bet:number,t:T){
  return rule==="burst"?t("最高分","Best spin"):t("≥"+bet+" 次数","Wins ≥"+bet);
}
export function playName(move:Action,t:T){
  if(move==="keep")return t("原盘","Hold");
  if(move==="chime")return t("敲钟","Ring");
  return [t("拨左","Left"),t("拨中","Middle"),t("拨右","Right")][move]!;
}

// Never turn an optional loss to Akane into a hotel warning. Protect a
// bankable last ticket and a steady streak with no more misses to spare.
function tradeOff(s:Stay, kept:Stay, next:Stay) {
  if(kept.phase==="bill")return cleared(kept)&&!cleared(next);
  return !shortOnSteady(kept)&&shortOnSteady(next) || met(kept)&&!met(next)&&!met(s);
}

export function losesGoal(s:Stay,move:Action){
  if(s.room!==3||!s.pending||!s.gear||move==="keep")return false;
  return tradeOff(s,projectTicket(s,"keep",preview(s,"keep")),projectTicket(s,move,preview(s,move)));
}

export function matchHint(s:Stay,next:Stay,t:T):string|null {
  const pick=next.spins.at(-1);
  if(s.room!==3||!pick||!s.pending||next.spins.length!==s.spins.length+1)return null;
  if(pick.action!=="keep"&&tradeOff(s,projectTicket(s,"keep",preview(s,"keep")),next)){
    if(next.phase==="bill")return t("复原就能上楼","Cancel to clear this room");
    if(shortOnSteady(next))return t("复原还能争三次","Cancel to stay in the race");
    return t("复原能完成委托","Cancel to secure the task");
  }
  if(next.phase==="bill"){
    if(!met(next))return s.contract==="burst"?t("末盘要 ≥","Last spin needs ≥")+roomAt(s).bet*3:
      shortOnSteady(s)?t("已凑不齐三次","Too late for three"):t("末盘要 ≥","Last spin needs ≥")+roomAt(s).bet;
    const gap=deficit(next)-allowance(next);
    return gap>0?(allowance(next)?t("补款后差 ","After top-up · short "):t("房费差 ","Short "))+gap:
      deficit(next)?t("可补 ","Top up ")+deficit(next)+t(" 上楼"," to clear"):t("委托和房费都够了","Task and fee covered");
  }
  if(met(next)&&!met(s))return t("收下就完成委托","Bank to finish the task");
  if(!shortOnSteady(s)&&shortOnSteady(next))return t("收下后凑不齐三次","Banking rules out three wins");
  return null;
}
