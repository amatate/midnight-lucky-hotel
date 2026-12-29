/** @jsxImportSource react */
import { met, roomAt, burst, type Task, type Stay, type Command } from "../campaign";
import { royalProof } from "./royalProof";
import { mission, type T } from "../copy";
import "./royal.css";

const pairs = [[1,2,3],[1,3,2],[2,3,1]] as const;
const names = {1:["花园","Garden"],2:["景观","Panorama"],3:["云端","Skyline"]} as const;
const numbers = {1:"II",2:"III",3:"IV"} as const;

export function sealText(s:Stay,id:Task,t:T) {
  const ticket=royalProof(s,id);
  if(!ticket){
    if(id===3&&s.contract==="burst")return t("单盘最高 ","Best spin ")+burst(s)+" / "+(3*roomAt(s).bet);
    return mission(t,s,id);
  }
  const tag="#"+ticket.ordinal+" · ";
  if(id===1)return tag+t("双灯","Both lights");
  if(id===2)return tag+t("亮够两窗","Two windows");
  return tag+(s.contract==="burst"?t("爆发 ","Burst ")+ticket.payout:t("第 3 次达标","Third win"));
}

export function RoyalReceipt({s,t}:{s:Stay;t:T}){
  return <>{s.royal.map(id=><p key={id} className="cr-receipt">
    <span>{met(s,id)?"✓ ":"◇ "}{t(names[id][0],names[id][1])}</span>
    <b>{sealText(s,id,t)}</b>
  </p>)}</>;
}

export function RoyalSeals({selected,t}:{selected:readonly Task[];t:T}){
  return <span className="cr-seals" aria-label={t("皇家双印","Royal seals")}>
    {selected.map(id=><span data-key={id} key={id}><i>{numbers[id]}</i> {t(names[id][0],names[id][1])}</span>)}
  </span>;
}

// Pair selection is presented as a positive choice. The replayable command
// still names the unused pattern, so old seeds, odds and fees are untouched.
export function RoyalKeys({s,t,send}:{s:Stay;t:T;send:(c:Command)=>void}){
  const fresh=s.phase==="ready"&&!s.spins.length;
  const loaned=s.royal.filter(id=>!s.cards.some(card=>card.room===id));
  return <div className="cr-keys">
    {fresh&&<div className="cr-combinations" role="group" aria-label={t("选两枚纹样","Choose a pair")}>
      {pairs.map(([a,b,omit])=>{
        const on=!s.royal.includes(omit);
        return <button key={omit} type="button" aria-pressed={on}
          onClick={()=>{if(!on)send({type:"omit",task:omit})}}>
          <i aria-hidden="true">{on?"✓ ":null}{numbers[a]} + {numbers[b]}</i>
          <span>{t(names[a][0],names[a][1])}</span><span>{t(names[b][0],names[b][1])}</span>
        </button>;
      })}
    </div>}
    <div className="cr-tasks" aria-live="polite">
      {s.royal.map(id=><div key={id} data-done={met(s,id)}>
        <b>{met(s,id)?"✓ ":"◇ "}{t(names[id][0],names[id][1])}</b>
        <span>{sealText(s,id,t)}</span>
      </div>)}
    </div>
    {!!loaned.length&&<small>{t("借用纹样：","On loan: ")}{loaned.map(i=>t(names[i][0],names[i][1])).join(t("、",", "))}
      {t("。不算收藏。",". No keys added.")}</small>}
  </div>;
}
