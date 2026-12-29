import type { Stay } from "../campaign";
import { title, type T } from "../copy";
import type { Part } from "../types";
import type { Fitting } from "./ledger";
import "./swap-slots.css";

type Row={part:Part;fit:Fitting|undefined;conflict:boolean};
type Props={
  s:Stay;t:T;rows:Row[];pick:Part;slot:number;choose:(i:number)=>void;
};

export function SwapSlots({s,t,rows,pick,slot,choose}:Props){
  const last=s.spins.slice(-3);
  const replay=last.length===3;
  const numbers=replay?"#"+last[0]!.ordinal+"–"+last[2]!.ordinal:"";
  const actual=last.reduce((sum,x)=>sum+x.payout,0);
  const base=rows.find(x=>x.fit)?.fit?.fromTotal;
  const heading=t("试装","Try ")+title(t,pick)+t(" · 换下谁？"," · Replace which part?");
  return <div className="cs-rack">
    <b>{heading}</b>
    {replay&&<small>{numbers} · {t("同手法换件分差，不改账","Same moves · Trial change only")}
      {base!==undefined&&base!==actual&&<span>{t("实收 ","Banked ")}{actual}{t(" · 当前配置重算 "," · Current setup ")}{base}</span>}
    </small>}
    <div className="cl-replace" role="group" aria-label={heading}>
      {rows.map(({part,fit,conflict},i)=>{
        const diff=fit?fit.toTotal-fit.fromTotal:undefined;
        const worked=fit?.rows.some(row=>row.from.effects.some(e=>e.source===part));
        const status=conflict?t("搭配失效","Conflict"):!fit?t("无法重放","No replay"):
          worked?t("旧件触发","Old: hit"):t("旧件未触发","Old: idle");
        return <button type="button" key={part} aria-pressed={i===slot} onClick={()=>choose(i)}>
          <b>{i+1} · {title(t,part)}</b>
          {replay&&<span data-conflict={conflict||undefined}>{status}
            {diff!==undefined&&<strong data-tone={diff===0?"even":diff<0||conflict?"warn":"gain"}>
              {diff>0?"+"+diff:diff===0?"±0":diff}
            </strong>}
          </span>}
        </button>;
      })}
    </div>
  </div>;
}
