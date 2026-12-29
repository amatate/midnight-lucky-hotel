/** @jsxImportSource react */
import {allowance, deficit, met, roomAt, total, type Stay} from "../campaign";
import type {Action} from "../types";
import type {T} from "../copy";

function gap(next:Stay,t:T){
  const short=Math.max(0,deficit(next)-allowance(next));
  if(!met(next))return t("还缺印章","Missing stamp");
  return t("还差 "+short+" 分","Short by "+short);
}

export function spareCue(choice:Action,next:Stay,canPay:boolean,t:T){
  if(choice==="keep")return t("末盘 · 点列免费试拨","Last spin · Preview for free");
  if(canPay)return t("两印齐 · 房账 "+total(next),"Both stamps · "+total(next));
  return gap(next,t)+t(" · 换个试试"," · Try another");
}

export function RoyalOrder({s,choice,trial,bill,held,t,back,commit}:{
  s:Stay;choice:Action;trial:Stay;bill:Stay|undefined;held:Stay;t:T;back:()=>void;commit:(action:Action)=>void;
}){
  const {bet,fee}=roomAt(s);
  const cover=Math.min(allowance(held),deficit(held));
  const move=choice==="chime"?t("敲钟","Ring"):choice==="keep"?null:
    [t("拨左轮","Nudge left"),t("拨中轮","Nudge middle"),t("拨右轮","Nudge right")][choice];
  return <>
    <p>{t("澪：客人，我这儿还藏着一齿！用它就不能补房费啦。",
      "Mio: I’ve got one notch up my sleeve! Take it and you give up the top-up.")}</p>
    <div className="cf-fee-plan">
      <b>{t("留原盘","Hold")} · {gap(held,t)}</b>
      <span>{total(held)}{cover>0&&<> + {cover} {t("补款","top-up")}</>} / {fee}</span>
    </div>
    {bill&&move?<div className="cf-fee-plan">
      <b>{move} · {t("两印齐","Both stamps")} · {total(bill)} / {fee}</b>
      <span>{t("旅费","Bag")} {s.bag} − {bet} = {bill.bag}</span>
      <span>{t("付房费后旅费","Bag after payment")} {bill.bag+total(bill)-fee}</span>
    </div>:move?<p>{move} · {total(trial)} / {fee} · {gap(trial,t)}<br/>{t("试拨不扣旅费。","Free preview · no charge.")}</p>:
      <p>{t("试拨免费，两印和房费都够才换齿。","Preview for free. Both stamps and the full fee are required.")}</p>}
    {bill&&move&&<button className="c-gold" onClick={()=>commit(choice)}>{t("花 "+bet+" 旅费 · ","Spend "+bet+" · ")}{move}</button>}
    <button className={bill?"":"c-gold"} onClick={back}>{t("返回试拨","Back to reels")}</button>
    {!bill&&choice==="keep"&&<button onClick={()=>commit("keep")}>{t("不换齿 · 原盘未过关","Keep original · Room not cleared")}</button>}
  </>;
}
