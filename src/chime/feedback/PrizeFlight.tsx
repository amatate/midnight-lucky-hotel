/** @jsxImportSource react */
import { useEffect, useState } from "react";
import { PresentedCoins } from "@/app/components/CoinBurst";
import type { Print } from "../campaign";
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
  return <div className="chime-prize" aria-hidden="true">
    <PresentedCoins animationKey={String(ticket.ordinal)} paying={banking}
      count={ticket.payout>=4*bet?25:8} sourcePartId={null}
      cancel={disabled||cancelled===ticket||document.hidden}/>
  </div>;
}
