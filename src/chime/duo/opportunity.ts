import {allowance,canRing,cleared,deficit,lampActive,met,missingChance,preview,projectTicket,type Stay} from "../campaign";
import type {T} from "../copy";
import type {Action} from "../types";
import {qualifies, type duoState} from "./duo";

type Risk = {kind:"fee"; gap:number} | {kind:"pair"|"task"|"chance"|"miss"|"weld"};
type Possible = {action:Action; next:Stay};
type Advice = {notes:Action[]; risks:Map<Action,Risk>};

// A signature is a souvenir. A ticket can sign and still leave the guest
// without a room. Distinguish losing a present opportunity from a sure loss.
function risk(s:Stay,next:Stay,visible:Possible[]):Risk|undefined {
  if(next.phase==="bill"&&!cleared(next)){
    if(!met(next) && s.room!==0){
      if(lampActive(next)&&!met(next,1))return {kind:"pair"};
      return {kind:"task"};
    }
    return {kind:"fee",gap:deficit(next)-allowance(next)};
  }
  if(missingChance(next))return {kind:"miss"};
  if(lampActive(s)&&!met(next,1)&&visible.some(x=>met(x.next,1)))return {kind:"chance"};
  // Only a qualifying nudge reaches here. On Standard the sole objective is
  // points: a spot weld that pays no more cannot advance it over a fixed one.
  // Other floors can reward a specific line, action or recording instead.
  if(s.room===0&&s.machine.core==="repair"&&next.machine.silver===s.machine.silver){
    const held=visible.find(x=>x.action==="keep")!.next;
    if(held.machine.silver>s.machine.silver&&next.spins.at(-1)!.payout<=held.spins.at(-1)!.payout)
      return {kind:"weld"};
  }
}

// No look-ahead or auto-play: compare legal positions of this one visible
// ticket only. Bad trades still sign if chosen, but do not get a guiding ♪.
export function signatureOptions(s:Stay,duo:ReturnType<typeof duoState>):Advice {
  const advice:Advice={notes:[],risks:new Map()};
  if(!s.pending||s.phase!=="choose"||duo.stamps[s.machine.core])return advice;
  const choices:Action[]=["keep"];
  if(s.gear)choices.push(0,1,2);
  if(canRing(s))choices.push("chime");
  const visible=choices.map(action=>({action,next:projectTicket(s,action,preview(s,action))}));
  for(const {action,next} of visible){
    const ticket=next.spins.at(-1);
    if(!ticket||!qualifies(ticket))continue;
    const cost=risk(s,next,visible);
    if(cost)advice.risks.set(action,cost);
    else advice.notes.push(action);
  }
  return advice;
}

export function tradeText(risk:Risk,t:T){
  switch(risk.kind){
    case "fee":return t("能签名，房费还差 "+risk.gap,"Would sign · rent still "+risk.gap+" short");
    case "pair":return t("能签名，双灯没凑齐","Signature, but no double light");
    case "task":return t("能签名，委托没完成","Signature, but task unfinished");
    case "miss":return t("能签名，但来不及完成委托","Signature, but task out of reach");
    case "chance":return t("能签名，但错过这盘双灯","Signature or both lights this spin");
    case "weld":return t("能签名，只焊这盘。复原可永久焊","Sign: one-spin Wild. Undo: permanent Wild.");
  }
}
