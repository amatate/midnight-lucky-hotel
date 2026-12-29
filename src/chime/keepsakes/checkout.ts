import { allowance, deficit, met, roomAt, ROOMS, total, type Stay, type Ticket } from "../campaign";

export interface UnpaidRoom {
  room: number;
  total: number;
  fee: number;
  settled: number;
  remaining: number;
  mission: boolean;
  /** Before using the bag, current top-up cap, and residual monetary gap. */
  gap: number;
  allowance: number;
  shortfall: number;
  /** Could have paid instead of leaving, including the final-ticket requirement. */
  payable: boolean;
}

export interface Checkout {
  paid: number;
  /** Aggregate room totals and fees for paid rooms only, not all attempts. */
  income: number;
  fees: number;
  /** Bag accounting after any retry refunds. These are amounts, not counts. */
  inflow: number;
  topups: number;
  exchanges: number;
  royalNotch: number;
  spent: number;
  bag: number;
  royal: boolean;
  unpaid: UnpaidRoom | null;
  /** Highest positive settled ticket of the final attempt in this room only. */
  highlight: Ticket | null;
}

// A trial carries the same flag but has not yet banked the final ticket.
// A normal ninth spin can also have a notch of its own.
export const royalNotchCost = (s: Stay) =>
  s.rules === 10 && s.room === 6 && s.royalNotch === true && s.spins.length === roomAt(s).tickets ? roomAt(s).bet : 0;

/** Project this stay only. No journal replay, RNG, persistence or previous stays. */
export function checkout(s: Stay): Checkout {
  let income = 0, fees = 0, inflow = 0, topups = 0;
  for (const card of s.cards) {
    const fee = ROOMS[card.room]!.fee;
    income += card.total;
    fees += fee;
    inflow += Math.max(0, card.total - fee);
    topups += card.topup;
  }
  // Every entry starts at zero. Retrying restores the entry bag; transient exchanges
  // on discarded attempts cannot be counted. Split off the spent final notch
  // before attributing the remaining outflow to paid redraws.
  const spent = inflow - s.bag;
  const royalNotch = royalNotchCost(s);
  const lastPaid = s.cards.at(-1)?.room;
  let unpaid: UnpaidRoom | null = null;
  if (lastPaid !== s.room) {
    const room = roomAt(s);
    const remaining = room.tickets - s.spins.length;
    const gap = deficit(s), cap = allowance(s), mission = met(s);
    const shortfall = Math.max(0, gap - cap);
    unpaid = {
      room: s.room, total: total(s), fee: room.fee, settled: s.spins.length, remaining,
      mission, gap, allowance: cap, shortfall, payable: remaining === 0 && mission && shortfall === 0
    };
  }

  // A card is a chosen print, possibly a blank. Only s.spins retains the full
  // sequence and the pre-spin machine needed to revisit a particular setup.
  let highlight: Ticket | null = null;
  for (const ticket of s.spins) {
    if (ticket.payout > (highlight?.payout ?? 0)) highlight = ticket;
  }
  return {
    paid: s.cards.length, income, fees, inflow, topups, royalNotch, exchanges: spent - topups - royalNotch,
    spent, bag: s.bag, royal: lastPaid === ROOMS.length - 1, unpaid, highlight
  };
}
