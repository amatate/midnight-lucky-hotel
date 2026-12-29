/** @jsxImportSource react */
import {allowance,deficit,roomAt,total,type Stay} from "../campaign";
import type {T} from "../copy";
import {royalNotchCost} from "../keepsakes/checkout";

// Count the pending slip once: neither its payout nor its action is banked.
// This is a pace, not an extra minimum imposed on any individual spin.
export function feePlan(s:Stay) {
  const room=roomAt(s);
  const limit=allowance(s);
  const required=Math.max(0,deficit(s)-limit);
  const left=Math.max(0,room.tickets-s.spins.length);
  return {left,limit,required,pace:left?Math.ceil(required/left):0};
}

export function FeePlan({s,t}:{s:Stay;t:T}){
  if(s.phase==="paid"||s.phase==="checkout"||s.phase==="bill")return null;
  const {left,limit,required,pace}=feePlan(s);
  const cover=Math.min(deficit(s),limit);
  const royal=s.room===6&&s.rules===10;
  const price=roomAt(s).bet;
  const planning=!s.pending&&(!s.spins.length||s.phase==="rest"&&left===3);
  return <div className="cf-fee-plan">
    <b>{s.exchanged?(royal?t("已重抽 · 不能补款或换齿","Redrawn · No top-up or extra notch"):t("已换件 · 不能补款","Redrawn · No top-up")):
      t("旅费 "+s.bag+" · 本房最多补 "+limit,"Bag "+s.bag+" · Top-up limit "+limit)}</b>
    <span>{!required?(cover?t("补 "+cover+" 就够房费","Top up "+cover+" to cover the fee"):t("房费已够","Fee covered")):
      t((limit?"补后还差 ":"还差 ")+required+" · 余 "+left+" 盘，平均约 "+pace+" 分",
        (limit?"After top-up: ":"Need ")+required+" in "+left+" spins · ~"+pace+"/spin")}</span>
    {royal&&planning&&!s.exchanged&&s.bag>=price&&<small>{t(
      "末盘没齿又过不了？若一齿能过，可花 "+price+" 旅费换备用齿。重抽、换齿、补差只能选一项。",
      "Out of notches on the last spin? Spend "+price+" on a spare only if it saves the room. Choose one: redraw, spare notch or top-up."
    )}</small>}
    {s.pending&&<small>{t("含这张待收券，得分尚未入账。","Includes this ticket. Its prize isn't banked yet.")}</small>}
  </div>;
}

// The last spin has already paid for the notch. Only the surplus is still
// due at the bill; on the paid screen it is already included in the bag.
export function RoyalNotchReceipt({s,t}:{s:Stay;t:T}){
  const cost=royalNotchCost(s);
  if(!cost||(s.phase!=="bill"&&s.phase!=="paid"))return null;
  return <div className="cf-fee-plan">
    <b>{t("末盘备用齿 · 旅费 ","Spare notch · Bag ")}−{cost}</b>
    <span>{t("不再补差","No top-up")} · {s.phase==="paid"?t("已入袋 ","Credited "):t("交费后入袋 ","After payment ")}+{total(s)-roomAt(s).fee}</span>
  </div>;
}
