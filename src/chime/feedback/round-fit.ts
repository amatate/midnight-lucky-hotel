import type { Stay } from "../campaign";
import { encore, type Encore } from "../lesson/encore";
import type { Action, Machine } from "../types";

/** Isolate a loadout change across one banked round. Both passes start with
 * the same pre-round strips and meters, never the resources at the workshop.
 * A changed core or strip may make the original ring impossible: don't
 * silently substitute a hold, which would compare two different decisions. */
export function roundFit(s: Stay, proposed: Machine): { from: Encore; to: Encore } | undefined {
  if (s.phase !== "rest" || s.machine.core !== proposed.core || s.spins.length % 3) return;
  const round = s.spins.slice(-3);
  const first = round[0];
  if (!first) return;
  let at: number | undefined, action: Action | undefined;
  for (const [i, ticket] of round.entries()) {
    if (ticket.gear !== (at === undefined)) return;
    if (ticket.action === "keep") continue;
    if (at !== undefined) return;
    at = i;
    action = ticket.action;
  }

  const run = ({ core, parts, meal, paint, rivetMode }: Machine) => {
    const before = { ...first.before, core, parts, meal };
    if(paint)before.paint=paint;
    else delete before.paint;
    if(rivetMode)before.rivetMode=rivetMode;
    else delete before.rivetMode;
    const spins = [{ ...first, before }, ...round.slice(1)];
    return encore({ ...s, spins }, core, at, action);
  };
  const from = run(s.machine);
  const to = run(proposed);
  if (from && to) return { from, to };
}
