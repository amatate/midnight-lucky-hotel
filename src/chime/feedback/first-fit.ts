import type { Stay } from "../campaign";
import type { Part } from "../types";
import { roundFit } from "./round-fit";

export type FirstFit = {
  part: Part;
  /** Winnings on tickets 4–6 only, not the whole Standard bill. */
  without: number;
  actual: number;
  /** One-based room ordinals. Charging and changing a strip both count. */
  fired: number[];
  /** A delayed gain or loss may be on a different ticket than the trigger. */
  changed: number[];
};

/** Only Standard's first workshop guarantees an append rather than a swap:
 * it starts empty, or with one part fitted during a rebooking. Never guess
 * the missing loadout from a replacement, a tape edit or a passed offer. */
export function firstFitProof(s: Stay) {
  if (s.room !== 0 || s.spins.length !== 6 || !["bill","paid","checkout"].includes(s.phase)) return;
  const old = s.spins[2]!.before.parts;
  const installed = s.spins[3]!.before;
  const part = installed.parts[old.length];
  if (!part || old.length > 1 || installed.parts.length !== old.length + 1 ||
      old.includes(part) || old.some((id,i) => installed.parts[i] !== id)) return;

  // Give the read-only workshop replay just the final round. Keep the core
  // and menu the guest actually chose; the only difference is the new part.
  const slips = s.spins.slice(3);
  const fit = roundFit({ ...s, phase: "rest", spins: slips, machine: installed }, { ...installed, parts: old });
  if (!fit) return;
  const fired: number[] = [], changed: number[] = [];
  let actual = 0;
  for (const [i, slip] of slips.entries()) {
    const check = fit.from.tickets[i]!;
    if (slip.ordinal !== i + 4 || slip.payout !== check.payout) return;
    actual += slip.payout;
    if (slip.effects.some(e => e.source === part)) fired.push(slip.ordinal);
    if (slip.payout !== fit.to.tickets[i]!.payout) changed.push(slip.ordinal);
  }
  const summary:FirstFit = { part, without: fit.to.total, actual, fired, changed };
  return {summary, baseline:fit.to.tickets, slips};
}

export function firstFit(s: Stay): FirstFit | undefined {
  return firstFitProof(s)?.summary;
}
