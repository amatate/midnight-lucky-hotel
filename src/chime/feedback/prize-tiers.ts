import type { Print } from "../campaign";
import type { Core, Part } from "../types";
import { MOTOR_LEAD_MS } from "./cash-beats";

export type PrizeTier="none"|"ordinary"|"chain"|"big"|"mega"|"jackpot";
export type Headliner=Extract<PrizeTier,"big"|"mega"|"jackpot">;

// Ordered, unique physical activations, not money. A zero-point charge
// can join a chain. A recheck or two entries from one part cannot.
export function receiptDevices(ticket:Print){
  const devices=new Set<Core|Part>();
  for(const {source} of ticket.effects){
    if(source!=="base"&&source!=="lamp"&&source!=="recheck")devices.add(source);
  }
  return [...devices];
}

// Presentation only. Across 103,593 c10 task-policy tickets (seeds 1–512,
// all cores), 6.27%, 1.52%, 0.23% reached these thresholds respectively.
// Never round a displayed multiple up into the next class.
export function prizeTier(ticket:Print,bet:number):PrizeTier {
  if(!(bet>0)||!Number.isFinite(ticket.payout)||ticket.payout<=0)return "none";
  if(ticket.payout>=9*bet)return "jackpot";
  if(ticket.payout>=7*bet)return "mega";
  if(ticket.payout>=5*bet)return "big";
  return receiptDevices(ticket).length>=2?"chain":"ordinary";
}

export function headliner(tier:PrizeTier):tier is Headliner {
  return tier==="big"||tier==="mega"||tier==="jackpot";
}

// Existing 4× hand-off and the 1,420 ms motion of the next draw are intact.
// Only extend the lead-in when the marquee has something to display.
export const marqueeMs={big:720,mega:900,jackpot:1100} as const;
export function prizeLeadMs(ticket:Print,bet:number) {
  const tier=prizeTier(ticket,bet);
  return headliner(tier)?marqueeMs[tier]:MOTOR_LEAD_MS;
}
