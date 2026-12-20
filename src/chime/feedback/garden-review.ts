import { canRing, lampActive, pair, roomAt, type Stay, type Ticket } from "../campaign";
import { lights } from "./garden";
import { score } from "../score";
import type { Action, Lamp, Settlement } from "../types";

export type GardenTrial = {
  action: Action; lamp: Lamp; result: Settlement; line: boolean; device: boolean;
};
export type GardenReview = {
  ticket: Ticket;
  kind: "actual" | "same" | "flip" | "single";
  trials: readonly GardenTrial[];
  answer: GardenTrial;
};

/** The opposite lamp is a counterfactual setting at entry or intermission,
 * never an extra move on a drawn ticket. Nothing here rolls the next stop. */
export function gardenTrials(s: Stay, ticket: Ticket): GardenTrial[] {
  const { before, stops, ordinal, gear, lamp } = ticket;
  if (!lamp || !lampActive(s)) return [];
  const actions: Action[] = ["keep"];
  if (gear) actions.push(0,1,2);
  if (canRing({ ...s, machine: before, pending: stops, gear })) actions.push("chime");
  const directions: Lamp[] = [lamp, lamp === "diagonal-up" ? "diagonal-down" : "diagonal-up"];
  return directions.flatMap(direction => actions.map(action => {
    const result = score(before, stops, action, roomAt(s).bet, ordinal % 3 === 0, direction, gear, s.rules);
    const {line,device}=lights(result.effects);

    return { action, lamp: direction, result, line, device:!!device };
  }));
}

/** All alternatives keep the original physical build. A changed core in
 * the remix window must never be passed off as a missed opportunity. */
export function reviewTicket(s:Stay,ticket:Ticket):GardenReview|undefined{
  const trials=gardenTrials(s,ticket);
  const actual=trials.find(t=>t.lamp===ticket.lamp&&t.action===ticket.action);
  if(!actual)return;
  if(pair(ticket))return {ticket,trials,kind:"actual",answer:actual};
  const solutions=trials.filter(t=>t.line&&t.device);
  const same=solutions.find(t=>t.lamp===ticket.lamp);
  if(same)return {ticket,trials,kind:"same",answer:same};
  const opposite=solutions.find(t=>t.action===ticket.action)??solutions[0];
  if(opposite)return {ticket,trials,kind:"flip",answer:opposite};
  if(actual.line!==actual.device)return {ticket,trials,kind:"single",answer:actual};
}

/** The first real success is the receipt of record. Repeat it on the bill,
 * not at later breaks. Otherwise prefer a solution in the recorded direction. */
export function gardenReview(s: Stay): GardenReview | undefined {
  if(!lampActive(s)||(s.phase!=="rest"&&s.phase!=="bill")||!s.spins.length)return;
  const recent=s.phase==="rest"?s.spins.slice(-3):s.spins;
  const hit=s.spins.find(pair);
  if(hit)return recent.includes(hit)?reviewTicket(s,hit):undefined;
  let flip:GardenReview|undefined, single:GardenReview|undefined;
  for(const ticket of [...recent].reverse()){
    const review=reviewTicket(s,ticket);
    if(review?.kind==="same")return review;
    if(review?.kind==="flip")flip??=review;
    if(review?.kind==="single")single??=review;
  }
  return flip??single;
}
