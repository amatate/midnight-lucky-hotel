import {partWarning, title, type T} from "../copy";
import { cleared, ROOMS, type Stay } from "../campaign";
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
      if(projected.phase==="checkout"||projected.room===ROOMS.length-1||!cleared(projected))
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
export function receiptLine(hits:readonly Effect[],t:T) {
  const base=hits.find(e=>e.source==="base")?.amount??0;
  const bonuses=hits.filter(e=>e.source!=="base"&&e.amount>0);
  const line=base?title(t,"base")+" "+base:"";
  if(bonuses.length){
    const from=bonuses.length===1?title(t,bonuses[0]!.source):t("加成","Bonus");
    return [line,from+" +"+bonuses.reduce((a,e)=>a+e.amount,0)].filter(Boolean).join(" · ");
  }
  const trigger=hits.find(e=>e.source!=="base");
  if(trigger)return [line,"✦ "+title(t,trigger.source)].filter(Boolean).join(" · ");
  return line||t("没连线","No line");
}

// Ordinary storage is shown by the lamps. The caption is reserved for
// transformations that would otherwise look like a loss of charge.
export function dial(t:T, before:Machine, after:Machine, hits:readonly Effect[], initialWelds=before.silver) {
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
      repair:t("满焊","Full"),chapel:t("敲钟","Ring")
    }[core];
    message=word+" +"+bonus;
  } else if(core==="repair"&&effect){
    message=initialWelds<now?t("永久百搭","Welded"):t("临时百搭","Temp wild");
  } else if(core==="chapel"&&now===2) {
    message=t("齿＋7 敲钟","Notch + 7");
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
