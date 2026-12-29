/** @jsxImportSource react */
import type { ReelIndex } from "@/core/types";
import type { Print, Ticket } from "../campaign";
import { preview, type Stay } from "../campaign";
import type { T } from "../copy";
import { rivetSpots } from "../rivet";
import "./pin-flight.css";

export type PinFlight={from:ReelIndex;to:readonly [number,number]};

export function flightOf(spin?:Pick<Print,"action"|"effects"|"grid">):PinFlight|undefined{
  if(!spin||typeof spin.action!=="number")return;
  const {pin}=rivetSpots(spin);
  if(pin)return {from:spin.action,to:pin};
}

// Only point out the opportunity; let the guest find the outgoing tile.
// Never check a future spin or advertise a trade down from an untouched win.
export function pinCue(s:Stay,slip:Ticket,t:T){
  const {machine:m}=s;
  if(s.phase!=="choose"||!s.pending||m.core!=="security"||m.rivetMode!=="pin"||
    !m.parts.includes("rivet")||!s.gear)return null;
  const flight=flightOf(slip);
  if(flight)return t("回钉：第","Re-pin: ")+(flight.from+1)+t("轮顶格 → 第"," top → ")+
    (flight.to[0]+1)+t("轮"+["上","中","下"][flight.to[1]]," "+["top","mid","bottom"][flight.to[1]]);
  if(slip.action!=="keep")return null;
  for(const action of [0,1,2] as const){
    const result=preview(s,action);
    if(result.payout>=slip.payout&&rivetSpots(result).pin)
      return t("哪颗顶格能钉进空白？点列试试","Which top tile fits? Try a reel.");
  }
  return null;
}

export function PinArc({flight}: {flight:PinFlight}) {
  const {from,to:[x,y]}=flight;
  const a=from*100+50,b=x*100+78,c=y*100+24;
  const bend=a===b-28?a-56:a;
  const path="M"+a+" 14 Q"+bend+" "+(y===0?3:Math.min(50,c))+" "+b+" "+c;
  return <svg key={path} className="cr-pin-path" aria-hidden="true" viewBox="0 0 300 300" preserveAspectRatio="none">
    <path d={path} pathLength="100" stroke="#632509" strokeWidth="4"/>
    <path d={path} pathLength="100" stroke="#ffce6d" strokeWidth="2"/>
  </svg>;
}
