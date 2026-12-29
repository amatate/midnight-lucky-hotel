import type {Grid} from "@/core/types";
import {partWarning, title, type T} from "../copy";
import { cleared, ROOMS, type Stay } from "../campaign";
import {rivetSpots} from "../rivet";
import type {Core, Effect, Machine, Part} from "../types";

export const stamps:Record<Part,[string,string]>={
  infection:["柠檬菌","Zest"],twins:["双生枝","Twins"],rivet:["铆钉","Rivet"],lacquer:["铜漆","Paint"],
  sugar:["糖齿轮","Cog"],watchmaker:["修表匠","Watch"],hymn:["礼拜铃","Hymn"],pastry:["点心","Tart"],
  curtain:["谢幕灯","Encore"],echo:["复调针","Echo"],warmth:["余温杯","Heat"],supper:["餐车","Cart"]
};

export type TartCue = { text:string; warning?:string };

/** Use the projected ticket's actual notch. The third ticket replenishes it;
 * a room's final ticket only carries the machine forward after payment. */
export function tartCue(s:Stay, t:T, projected:Stay=s):TartCue|null {
  if(!s.machine.parts.includes("pastry"))return null;
  const current=s.machine.pastry&&!!s.pending;
  if(projected.machine.pastry){
    if(projected.phase==="bill"||projected.phase==="paid"||projected.phase==="checkout"){
      // On a paid key the bag already excludes the top-up. Only an open
      // bill needs to check whether that amount is available.
      if(projected.phase==="checkout"||projected.room===ROOMS.length-1||
        (projected.phase==="bill"&&!cleared(projected)))
        return {text:t("末转 · 点心不结转","Final spin · tart won’t carry"),warning:t("止","End")};
      return {text:t("点心 · 上楼首转拨入水果","Tart · nudge fruit upstairs on spin 1")};
    }
    if(!projected.gear){
      return {text:current&&projected===s?t("本转无齿，点心用不了","No notch · tart expires now"):
        t("下转无齿，点心用不了","No notch next spin · tart expires"),warning:t("无齿","Off")};
    }
    if(projected.phase==="rest")
      return {text:t("回合补齿 · 下转拨入水果","Notch refills · nudge fruit next")};
    return {text:current&&projected===s?t("点心只限本转 · 拨入水果","Tart · nudge fruit this spin"):
      t("点心已出炉 · 下一转拨入水果","Tart · nudge fruit next spin")};
  }
  if(!current)return null;
  if(!s.gear)return {text:t("本转无齿，点心用不了","No notch · tart expires now"),warning:t("无齿","Off")};
  if(projected.spins.at(-1)?.effects.some(e=>e.source==="pastry"&&e.cells?.length))
    return {text:t("点心 · 拨入水果变百搭","Tart · fruit turned Wild")};
  return {text:t("收下这盘，点心将失效","Bank now · tart expires")};
}

export function charge(m:Machine) {
  return {
    kitchen:m.fruit, security:m.scrap, repair:m.silver, chapel:m.omen
  }[m.core];
}

export const capacityOf = (core:Core) => core==="kitchen"?3:2;

// On a phone the strip can carry one short equation. Zero-value effects
// are real triggers, not additional cash. Their cells and lamps stay lit.
/** A recheck is one payment even when several devices edited the board.
 * Only credit one device when no other symbol change could have helped. */
export function recheckName(hits:readonly Effect[],t:T,paint?:Machine["paint"],grid?:Grid){
  // Without the final grid a loose mark and a re-pin look identical.
  if(!grid&&hits.some(e=>e.source==="rivet"&&e.cells?.length))return title(t,"recheck");
  const sources=hits.filter(e=>e.cells?.length&&(
    e.source==="repair"&&!e.amount||e.source==="lacquer"&&paint==="dab"||
    e.source==="rivet"&&grid&&rivetSpots({effects:hits,grid}).pin||
    e.source==="watchmaker"||e.source==="infection"||e.source==="hymn"||e.source==="pastry"));
  if(sources.length!==1)return title(t,"recheck");
  const id=sources[0]!.source;
  if(id==="repair")return t("焊星","Weld");
  if(id==="lacquer")return t("点漆补铃","Dab");
  if(id==="rivet")return t("回钉","Re-pin");
  if(id==="watchmaker"||id==="infection"||id==="hymn"||id==="pastry")return t(...stamps[id]);
  return title(t,"recheck");
}

export function receiptLine(hits:readonly Effect[],t:T,paint?:Machine["paint"],grid?:Grid) {
  const base=hits.find(e=>e.source==="base")?.amount??0;
  const bonuses=hits.filter(e=>e.source!=="base"&&e.amount>0);
  const line=base?title(t,"base")+" "+base:"";
  if(bonuses.length){
    // Re-pinning always coincides with salvage. Show the line delta once,
    // apart from the scrap (and any other bonuses on this ticket).
    const extra=bonuses.find(e=>e.source==="recheck");
    if(extra&&grid&&rivetSpots({effects:hits,grid}).pin){
      const rest=bonuses.filter(e=>e!==extra);
      const label=rest.length===1&&rest[0]!.source==="security"?t("回收","Scrap"):t("加成","Bonus");
      return [line,rest.length?label+" +"+rest.reduce((a,e)=>a+e.amount,0):"",
        recheckName(hits,t,paint,grid)+" +"+extra.amount].filter(Boolean).join(" · ");
    }
    const from=bonuses.length!==1?t("加成","Bonus"):bonuses[0]!.source==="recheck"?
      recheckName(hits,t,paint,grid):title(t,bonuses[0]!.source);
    return [line,from+" +"+bonuses.reduce((a,e)=>a+e.amount,0)].filter(Boolean).join(" · ");
  }
  const trigger=hits.find(e=>e.source!=="base");
  if(trigger)return [line,"✦ "+title(t,trigger.source)].filter(Boolean).join(" · ");
  return line||t("没连线","No line");
}

export type BellState={gear:boolean;canRing:boolean;nudging:boolean};

// A visible 7 may have been nudged in, or the real one covered by a Wild.
// Use the caller's legal action on the untouched ticket, never the preview grid.
function fullBell(t:T,prev:number,bell?:BellState&{pending:boolean}){
  if(prev<2)return t("收下蓄满","Bank: full");
  if(bell?.pending&&bell.nudging)return bell.canRing?t("复原试敲","Undo: ring"):t("拨要耗齿","Use notch");
  if(bell?.pending&&bell.canRing)return bell.gear?t("可以敲钟","Ring now"):t("换齿试敲","Try spare");
  if(bell&&!bell.gear)return t("满·无齿","No notch");
  return bell?.pending?t("钟满等7","Wait for 7"):t("钟已满","Full");
}

// Ordinary storage is shown by the lamps. The caption is reserved for
// transformations that would otherwise look like a loss of charge.
export function dial(t:T, before:Machine, after:Machine, hits:readonly Effect[], initialWelds=before.silver,
  bell?:BellState&{pending:boolean}) {
  const core=after.core;
  const prev=charge(before), now=charge(after);
  const limit=capacityOf(core);
  const effect=hits.find(e=>e.source===core);
  const jam=core==="kitchen" && hits.find(e=>e.source==="twins" && e.amount>0);
  const bonus=jam?jam.amount:effect?.amount;
  const count=(prev!==now?prev+"→":"")+now+"/"+limit;
  const name={
    kitchen:t("果酱","Jam"), security:t("废料","Scrap"),
    repair:t("焊点","Weld"), chapel:t("钟声","Chime")
  }[core];
  let message=name+" "+count;
  if(bonus){
    const word={
      kitchen:t("开罐","Jar"),security:t("回收","Cash"),
      repair:t("满焊","Full"),chapel:!bell?t("敲钟","Ring"):bell.pending?t("试敲","Try"):t("已敲","Rang")
    }[core];
    message=word+" +"+bonus;
  } else if(core==="repair"&&effect){
    message=initialWelds<now?t("永久百搭","Welded"):t("临时百搭","Temp wild");
  } else if(core==="chapel"&&now===2) {
    message=fullBell(t,prev,bell);
  }
  return {name,now,prev,limit,message,bonus:bonus??0,active:!!effect};
}

export function intention(m:Machine,t:T) {
  switch(m.core){
    case "kitchen":return t("水果连线攒果酱","Match fruit for jam");
    case "security":return t("空白、拨齿攒废料","Blanks & nudges pay");
    case "repair":return t("铃铛连线焊百搭","Match bells to weld");
    case "chapel":return t("空盘、留齿蓄钟声","Miss or save a notch");
  }
}

export function signal(m:Machine,id:Part,hits:readonly Effect[],t:T){
  const hit=hits.find(e=>e.source===id);
  if(hit?.amount)return "+"+hit.amount;
  if(hit)return "✦";
  if(partWarning(m,id,t))return "!";
  if(id==="sugar")return m.sugar+"/3";
  if((id==="hymn"&&m.hymn)||(id==="warmth"&&m.warmth)||
    (id==="pastry"&&m.pastry)||(id==="rivet"&&m.rivet!==null))return t("待发","Set");
  if(id==="infection"&&m.rooted)return t("生根","Root");
  if(m.used.includes(id))return "✓";
  return "";
}
