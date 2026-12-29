import { canRing, roomAt, type Stay, type Ticket } from "../campaign";
import { score } from "../score";
import type { Machine, Part } from "../types";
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

/** Compare one deliberately selected, visible ticket in Standard's second
 * round. Both branches start before #4 and carry the same already-played
 * moves forward. Removing a part from today's machine would leave its past
 * charges and permanent edits on the supposedly unfitted branch.
 *
 * This never pulls a ticket, substitutes an illegal move, or changes a save.
 * A zero-value event still counts as firing, independently of the net score. */
export function previewFit(s: Stay, slip: Ticket): {
  part: Part; without: number; actual: number; fired: boolean;
} | undefined {
  if (s.room !== 0 || s.phase !== "choose" || !s.pending || s.spins.length < 3 || s.spins.length > 5 ||
      !same(slip.stops, s.pending) || !same(slip.before, s.machine) || slip.gear !== s.gear) return;
  const old = s.spins[2]!.before.parts;
  const installed = s.spins[3]?.before ?? s.machine;
  const part = installed.parts[old.length];
  if (!part || old.length > 1 || installed.parts.length !== old.length + 1 ||
      old.includes(part) || old.some((id, i) => installed.parts[i] !== id)) return;

  let actual = installed;
  let without: Machine = { ...installed, parts: old };
  let gear = true;
  const round = [...s.spins.slice(3), slip];
  for (const [i, ticket] of round.entries()) {
    if (ticket.ordinal !== i + 4 || ticket.lamp !== null || ticket.gear !== gear ||
        !same(ticket.before, actual)) return;
    const legal = (machine: Machine) => ticket.stops.every((stop, reel) =>
      Number.isInteger(stop) && stop >= 0 && stop < machine.reels[reel]!.length) &&
      (ticket.action === "keep" || gear && (ticket.action === "chime"
        ? canRing({ machine, pending: ticket.stops, gear }) : [0, 1, 2].includes(ticket.action)));
    if (!legal(actual) || !legal(without)) return;
    const settle = (machine: Machine) => score(machine, ticket.stops, ticket.action,
      roomAt(s).bet, ticket.ordinal % 3 === 0, ticket.lamp, gear, s.rules);
    const checked = settle(actual);
    // A matching amount alone cannot validate a prefix: an altered board or
    // charge-only event can diverge now and change a later payout.
    if (checked.payout !== ticket.payout || !same(checked.grid, ticket.grid) ||
        !same(checked.lines, ticket.lines) || !same(checked.effects, ticket.effects)) return;
    const unfitted = settle(without);
    if (i === round.length - 1) return {
      part, without: unfitted.payout, actual: slip.payout,
      fired: slip.effects.some(effect => effect.source === part)
    };
    actual = checked.machine;
    without = unfitted.machine;
    if (ticket.action !== "keep") gear = false;
  }
}

/** Value equality for the small serializable engine snapshots. Object key
 * order is not evidence of a different machine; array/slot order is. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) &&
    a.length === b.length && a.every((value, i) => same(value, b[i]));
  const left = a as Record<string, unknown>, right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key =>
    Object.hasOwn(right, key) && same(left[key], right[key]));
}
