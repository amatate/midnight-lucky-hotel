/** @jsxImportSource react */
import { ROOMS, type Stay } from "../campaign";
import { mission, title, type T } from "../copy";
import { checkout } from "./checkout";
import "./departure.css";

export function Departure({s,t,onReplay,onSave}:{s:Stay;t:T;onReplay:()=>void;onSave:()=>void}){
  const {paid,income,fees,inflow,topups,exchanges,royalNotch,bag,royal,unpaid,highlight}=checkout(s);
  const name=t(ROOMS[s.room]!.zh,ROOMS[s.room]!.en);
  const route=s.start===0?t("整晚入住","Full stay"):t("短住","Short stay");
  return <section className="ck-depart" aria-label={t("退房单","Checkout slip")}>
    <div className="ck-depart-head"><span>№ {s.seed}</span><b>{route} · {t("本次得卡 ","Keys this stay: ")}{paid}</b></div>
    <h3>{royal?t("长夜皇家 · 已结清","Royal Midnight · Paid"):name+(unpaid?t(" · 未付款"," · Unpaid"):t(" · 已结清"," · Paid"))}</h3>
    {unpaid&&<>
      <p>{t("房奖 / 房费","Won / Fee")}　{unpaid.total} / {unpaid.fee}</p>
      <p>{unpaid.mission?"✓":"◇"} {t("委托 · ","Task · ")}{mission(t,s)}</p>
      <p>{unpaid.remaining?t("还有 "+unpaid.remaining+" 张未结，提前退房。",unpaid.remaining+" tickets unsettled. Checked out early."):
        unpaid.payable?t("已可付款，选择直接退房。","Ready to pay; checked out instead."):
        [!unpaid.mission&&t("委托未完成","Task unfinished"),
          unpaid.shortfall>0&&t("算上旅费还差 "+unpaid.shortfall,"Still "+unpaid.shortfall+" short with bag"),
          unpaid.shortfall===0&&t("房费够了","Fee covered")].filter(Boolean).join(" · ")}</p>
    </>}
    <div className="ck-depart-bag">
      <span>{t("带走的旅费","Travel bag")}</span><b>{bag}</b>
    </div>
    <details>
      <summary>{t("旅费怎么算？","How the bag adds up")}</summary>
      <p>{t("只计算已付款的房间；改签退回的换票不扣。","Paid rooms only for prizes and fees. Refunded exchanges excluded.")}</p>
      <div>{t("已付房间总收入","Paid rooms · winnings")}<b>{income}</b></div>
      <div>{t("已交房费","Room fees")}<b>−{fees}</b></div>
      <p>{t("各房结余入袋，欠的从袋里补：","Each surplus goes in the bag. Each top-up comes out:")}</p>
      <div>{t("超额入袋","Room surplus")}<b>+{inflow}</b></div>
      <div>{t("从袋里补房费","Top-ups")}<b>−{topups}</b></div>
      <div>{t("换票支出","Exchanges")}<b>−{exchanges}</b></div>
      {royalNotch>0&&<div>{t("皇家末盘备用齿","Royal · spare notch")}<b>−{royalNotch}</b></div>}
      <div>{inflow} − {topups} − {exchanges}{royalNotch>0&&" − "+royalNotch} <b>= {bag}</b></div>
    </details>
    {highlight&&<button type="button" onClick={onReplay}>
      {t("本房最高","Room best")} #{highlight.ordinal} · +{highlight.payout}　{t("换芯重演","Remix")} ›
    </button>}
    <button type="button" onClick={onSave}>{title(t,s.machine.core)} · {t("留一份配方","Keep the build")} ›</button>
  </section>;
}
