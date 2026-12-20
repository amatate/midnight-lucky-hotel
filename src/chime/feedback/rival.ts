import { canRing, ROOMS, type Stay, type Ticket } from "../campaign";
import { score, type Rules } from "../score";
import type { Action, Machine, Settlement } from "../types";

const bet = ROOMS[3].bet;

// Only one public stop set and Akane's own state enter the strategy. A strict
// improvement preserves the tie order hold, left, middle, right, bell.
function play(machine: Machine, gear: boolean, stops: Ticket["stops"], last: boolean, rules: Rules):
  { action: Action; result: Settlement } {
  const tryMove = (move: Action) => score(machine, stops, move, bet, last, null, gear, rules);
  const held = tryMove("keep");
  let action: Action = "keep";
  let best = held;
  if (gear) {
    const moves: Action[] = [0,1,2];
    if (canRing({ machine, gear, pending: stops })) moves.push("chime");
    for (const move of moves) {
      const candidate = tryMove(move);
      if (candidate.payout > best.payout) {
        action = move;
        best = candidate;
      }
    }
    // Before the final ticket she spends only to turn a non-burst into a burst.
    const crosses = held.payout < 3 * bet && best.payout >= 3 * bet;
    if (!last && !crosses) return { action: "keep", result: held };
  }
  return { action, result: best };
}

/** Rebuild both halves from banked stops. At each new round the rivals sit
 * down at the same fitted machine again, including any intermission edits. */
export function rivalSlips(s: Stay): readonly Ticket[] {
  if (s.room !== 3) return [];
  const slips: Ticket[] = [];
  let machine: Machine | undefined;
  let gear = false;
  for (const ticket of s.spins) {
    const ordinal = slips.length + 1;
    if (!machine || ordinal % 3 === 1) {
      machine = ticket.before;
      gear = ticket.gear;
    }
    const { stops } = ticket;
    const { action, result } = play(machine, gear, stops, ordinal % 3 === 0, s.rules);
    const { machine: next, ...prize } = result;
    slips.push({ ...prize, ordinal, action, before: machine, stops, gear, lamp: null });
    machine = next;
    gear = gear && action === "keep";
  }
  return slips;
}
