import { canRing, CORES, roomAt, type Stay, type Ticket } from "../campaign";
import { score } from "../score";
import type { Action, Core, Machine } from "../types";

export type Encore = { core: Core; tickets: readonly Ticket[]; after: Machine; total: number };

/** Rehear the last completed round. The three stops are fixed, not the later
 * machine snapshots: a different first ticket may change the strips, charges
 * and even whether the last ticket can ring. Never pull or write a ticket. */
export function encore(s: Stay, core: Core, at?: number, action?: Action): Encore | undefined {
  if (s.phase !== "rest" || s.spins.length < 3 || s.spins.length % 3 || !CORES.includes(core)) return;
  if (at === undefined) {
    if (action !== undefined) return;
  } else if (![0,1,2].includes(at) || !(action === "chime" || action === 0 || action === 1 || action === 2)) return;

  const round = s.spins.slice(-3);
  const first = round[0]!;
  let machine: Machine = { ...first.before, core };
  let gear = first.gear;
  const tickets: Ticket[] = [];
  let total = 0;
  for (const [i, { ordinal, stops, lamp }] of round.entries()) {
    const move = i === at ? action! : "keep";
    if (move !== "keep" && !gear) return;
    if (move === "chime" && !canRing({ ...s, machine, pending: stops, gear })) return;
    const { machine: after, ...result } = score(machine, stops, move, roomAt(s).bet, i === 2, lamp, gear, s.rules);
    tickets.push({ ...result, stops, before: machine, gear, lamp, action: move, ordinal });
    total += result.payout;
    machine = after;
    if (move !== "keep") gear = false;
  }
  return { core, tickets, after: machine, total };
}

/** Stable order for browsing: untouched, then the four actions per ticket. */
export function variations(s: Stay, core: Core): Encore[] {
  const held = encore(s, core);
  if (!held) return [];
  const takes = [held];
  for (const i of [0,1,2]) {
    for (const move of [0,1,2,"chime"] as const) {
      const take = encore(s, core, i, move);
      if (take) takes.push(take);
    }
  }
  return takes;
}
