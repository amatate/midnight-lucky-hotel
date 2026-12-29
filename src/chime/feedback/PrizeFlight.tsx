/** @jsxImportSource react */
import { useEffect, useState } from "react";
import { PresentedCoins } from "@/app/components/CoinBurst";
import type { Print } from "../campaign";
import { prizeTier } from "./prize-tiers";
import "./prize-flight.css";

type Props={
  ticket:Print|undefined;
  bet:number;
  banking:boolean;
  disabled:boolean;
};

/** Keep mounted across bank → next spin. PresentedCoins owns the flight,
 * timer and one-shot key. This layer only cancels interrupted receipts. */
export function PrizeFlight({ticket,bet,banking,disabled}:Props){
  const [cancelled,cancel]=useState<Print>();
  const eligible=!!ticket&&ticket.payout>bet;
  useEffect(()=>{
    if(!eligible||disabled)return;
    const stop=()=>cancel(ticket);
    const visibility=()=>{if(document.hidden)stop();};
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",stop);
    return ()=>{
      document.removeEventListener("visibilitychange",visibility);
      window.removeEventListener("pagehide",stop);
    };
  },[ticket,eligible,disabled]);
  if(!eligible)return null;
  const tier=prizeTier(ticket,bet);
  const count=tier==="jackpot"?48:tier==="mega"?36:ticket.payout>=4*bet?25:tier==="chain"?14:8;
  return <div className="chime-prize" data-flight={tier} aria-hidden="true">
    <PresentedCoins animationKey={String(ticket.ordinal)} paying={banking}
      count={count} sourcePartId={null}
      cancel={disabled||cancelled===ticket||document.hidden}/>
  </div>;
}
