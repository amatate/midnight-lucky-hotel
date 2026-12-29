/** @jsxImportSource react */
import type { ReactNode } from "react";
import { MioPortrait } from "@/meta/MioPortrait";
import { allowance,roomAt,step,type KeyCard,type Stay } from "../campaign";
import type { T } from "../copy";
import { RoyalNotchReceipt } from "../feedback/FeePlan";
import { greeting } from "./Host";

// On the paid screen, the guest may audition a previous print. The key
// that just left the press must stay the subject of Mio's handoff.
export function keyLine({spin,topup}:KeyCard,top:number,t:T) {
  if(!spin.payout)return t("这盘没奖金？那我多烫点金边。","No prize? Extra gold leaf, then.");
  if(topup)return t("补的 "+topup+" 分记好了。卡套算我的！",topup+" from your bag. The sleeve’s on me!");
  if(spin.payout<top)return t("我猜您会挑 "+top+" 分那张。猜错啦。","I had my money on the "+top+". You got me.");
  if(spin.action==="chime")return t("我还以为是客人在按前台铃呢！","I nearly ran back to the desk!");
  const paid=(source:string)=>spin.effects.some(e=>e.source===source&&e.amount>0);
  if(paid("security"))return t("空白也值钱？我去翻翻废纸篓。","Scrap pays? Where’s my wastebasket?");
  if(paid("kitchen")||paid("twins"))return t("卡上有点甜。嘘，别告诉铃音。","A little sticky. Don’t tell Suzu.");
  if(spin.effects.some(e=>e.source==="repair"&&!e.amount&&e.cells?.length))
    return t("百搭我印上了，手指也差点印上。","One Wild. Nearly a thumbprint, too.");
  return t("卡拿好。金边可别刮花了！","Mind the gilt edge, dear guest.");
}

export function Handover({s,t,children}:{s:Stay;t:T;children:ReactNode}){
  const card=s.cards.at(-1)!;
  const royal=s.room===5?step(s,{type:"next"}):null;
  const bag=<><RoyalNotchReceipt s={s} t={t}/><small>{t("旅费余额","Travel bag")} {s.bag}
    {royal&&<><br/>{t("皇家房费 ","Royal fee ")}{roomAt(royal).fee}{t(" · 最多补 "," · Top-up limit ")}{allowance(royal)}</>}
  </small></>;
  if(greeting(s,t).actor==="mio")return <>{bag}{children}</>;
  const top=Math.max(...s.spins.map(x=>x.payout));
  return <div className="c-handover">
    <MioPortrait expression={card.spin.payout===top?"delighted":"proud"} eager/>
    <div>{bag}<p><b>{t("澪：","Mio: ")}</b>{keyLine(card,top,t)}</p></div>
    {children}
  </div>;
}
