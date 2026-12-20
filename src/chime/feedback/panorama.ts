import type { LineWin } from "@/core/types";
import { allowance, deficit, roomAt, preview, windows, type Stay } from "../campaign";
import type { T } from "../copy";
import type { Settlement } from "../types";

export { lanes, windows } from "../campaign";
export type Lane = LineWin["lineId"];

const names:Record<Lane,[string,string]>={
  top:["上排","Top"], middle:["中排","Middle"], bottom:["下排","Bottom"],
  "diagonal-down":["↘","↘"], "diagonal-up":["↗","↗"]
};
export const lineName=(id:Lane,t:T)=>t(...names[id]);
export function routeName(ids:readonly Lane[],t:T){
  return ids.map(id=>lineName(id,t)).join(" · ");
}
export function markName(count:number,t:T){
  return count===5?t("破晓戳","Dawn stamp"):count===4?t("月夜戳","Moon stamp"):t("夜邮","Night post");
}
export function cityView(s:Stay,next:Stay=s){
  const lit=windows(s.spins);
  const proposed=s.pending&&s.phase==="choose"&&s.room===next.room&&
    next.spins.length===s.spins.length+1?next.spins.at(-1):undefined;
  const fresh=proposed?windows([proposed]).filter(id=>!lit.includes(id)):[];
  return {lit,fresh,proposed,count:lit.length+fresh.length};
}

// Let a player trade away a stamp for cash. Only a nudge that would cost
// the actual two-line commission on an otherwise cleared final slip pauses.
export function losesAddress(s:Stay,original:Settlement|null,col:0|1|2){
  if(s.room!==2||!s.pending||!s.gear||!original||s.spins.length+1!==roomAt(s).tickets)return false;
  return deficit(s)-allowance(s)<=original.payout&&windows([...s.spins,original]).length>=2&&
    windows([...s.spins,preview(s,col)]).length<2;
}

export function cityHint(s:Stay,next:Stay,original:Settlement|null,t:T){
  if(s.room!==2)return null;
  const {proposed,fresh,lit,count}=cityView(s,next);
  if(!proposed)return null;
  const held=original&&proposed.action!=="keep"?windows([...s.spins,original]).length:count;
  const gap=Math.max(0,deficit(next)-allowance(next));
  if(next.phase==="bill"){
    if(count<2)return held>=2?t("复原能凑齐两窗","Cancel for two windows"):
      t("还差 "+(2-count)+" 扇窗","Need "+(2-count)+" more window"+(count?"":"s"));
    if(gap)return (allowance(next)?t("补款后仍差 ","After bag · short "):t("房费差 ","Fee short "))+gap;
  }
  if(held>=2&&count<2)return t("复原可保两窗","Cancel to keep two windows");
  if(held===5&&count<5)return t("复原可保破晓戳","Cancel for the Dawn stamp");
  if(held===4&&count<4)return t("复原可保月夜戳","Cancel for the Moon stamp");
  if(fresh.length){
    if(count===5)return t("五窗齐 · 收下拼出破晓","All five · bank for dawn");
    if(count===4)return t("收下亮四窗 · 月夜戳","Four windows · Moon stamp");
    if(count>=2&&lit.length<2)return t("收下就够两扇窗","Bank to finish the address");
    return t("新窗 · ","New · ")+routeName(fresh,t);
  }
  if(next.phase==="bill")return deficit(next)?t("收下后可补 ","Bag can pay ")+deficit(next):t("房费和委托都够了","Fee and task covered");
  if(proposed.lines.length&&lit.length<2)return t("重复线也给钱 · 还差新窗","Repeat pays · need a new line");
  return null;
}
