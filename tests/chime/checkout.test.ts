import { describe, expect, it } from "vitest";
import { begin, earlyExit, step, type Command, type Stay } from "@/chime/campaign";
import { checkout } from "@/chime/keepsakes/checkout";
import type { Action } from "@/chime/types";

const pull = { type: "pull" } as const;
const skip = { type: "install", part: null } as const;
const pay = { type: "pay", index: 0 } as const;
const next = { type: "next" } as const;
const leave = { type: "leave" } as const;
function go(s: Stay, ...commands: Command[]) {
  for (const c of commands) {
    const after = step(s, c);
    expect(after, c.type).not.toBe(s);
    s = after;
  }
  return s;
}
function play(s: Stay, ...actions: Action[]) {
  for (const action of actions) s = go(s, pull, { type: "collect", action });
  return s;
}
const hold = (s: Stay) => play(s, "keep", "keep", "keep");
const garden = (seed: number) => go(hold(go(hold(begin(seed)), skip)), pay, next);
const finish = (rest: Stay) => hold(go(hold(go(rest, skip)), skip));

describe("checkout receipt from this stay's retained room records", () => {
  it("does not bank an early lead or attribute a previous hit to the replacement core", () => {
    const s = go(hold(begin(4)), { type: "core", core: "repair" }, leave);
    expect(s.machine.core).toBe("repair");
    expect(checkout(s)).toMatchObject({
      paid: 0, income: 0, bag: 0, highlight: { ordinal: 2, payout: 41, before: { core: "kitchen" } },
      unpaid: { total: 56, remaining: 3, mission: true, shortfall: 0, payable: false }
    });
  });

  it("does not settle a pending ticket, carry over the previous room's print or count the new room twice", () => {
    const state = go(garden(4), pull);
    const before = structuredClone(state);
    expect(checkout(state)).toEqual(checkout(go(state, leave)));
    expect(state).toEqual(before);
    expect(checkout(state)).toMatchObject({
      paid: 1, income: 68, fees: 32, inflow: 36, bag: 36, spent: 0, highlight: null,
      unpaid: { room: 1, settled: 0, remaining: 9, total: 0, gap: 220, allowance: 20, shortfall: 200, payable: false }
    });
    expect(state.cards[0]?.spin.payout).toBe(15);
  });

  it("separates an affordable, unclaimed bill from an equally affordable unmet mission", () => {
    const bill = finish(hold(garden(23)));
    const missed = finish(hold(garden(76)));
    for (const s of [bill, missed]) {
      expect(checkout(go(s, leave))).toMatchObject({
        income: 65, fees: 32, paid: 1, inflow: 33, spent: 0, bag: 33, topups: 0,
        unpaid: { total: 212, gap: 8, allowance: 20, shortfall: 0, remaining: 0, mission: s === bill, payable: s === bill }
      });
    }
    const paid = go(bill, pay, leave);
    expect(checkout(paid)).toMatchObject({
      income: 277, fees: 252, paid: 2, inflow: 33, spent: 8, bag: 25, topups: 8, exchanges: 0,
      unpaid: null, royal: false, highlight: { ordinal: 9, payout: 100 }
    });
    expect(paid.cards.at(-1)?.spin.payout).toBe(0);
  });

  it("counts a redraw in an unpaid room only until the player retries and gets it refunded", () => {
    const spent = go(hold(garden(4)), { type: "exchange" });
    expect(checkout(go(spent, leave))).toMatchObject({
      inflow: 36, spent: 20, exchanges: 20, bag: 16, unpaid: { gap: 220, allowance: 0, shortfall: 220 }
    });
    const failed = finish(spent);
    expect(checkout(failed).highlight?.payout).toBe(58);
    const retry = go(failed, { type: "retry" }, leave);
    expect(checkout(retry)).toMatchObject({
      paid: 1, bag: 36, inflow: 36, spent: 0, exchanges: 0, highlight: null, unpaid: { settled: 0, allowance: 20 }
    });
  });

  it("shows an early Gramophone checkout without charging for skipped floors or inventing an outcome", () => {
    const last = play(go(hold(go(hold(begin(287, "kitchen", 4)), skip)), skip), "keep", "keep");
    expect(earlyExit(last)).toBe(true);
    expect(checkout(go(last, leave))).toMatchObject({
      paid: 0, income: 0, fees: 0, bag: 0, highlight: null,
      unpaid: { room: 4, settled: 8, remaining: 1, total: 0, fee: 840, mission: false, payable: false }
    });
  });

  it("requires Royal payment, not just reaching its bill, and highlights the actual machine behind the best spin", () => {
    const first = play(begin(3, "kitchen", 4), "keep");
    const recorded = play(go(first, { type: "record", index: 0 }), "keep", "keep");
    const gramophone = play(go(play(go(recorded, skip), "keep", 0, "keep"), skip), 0, "keep", "keep");
    const twin = play(go(play(go(gramophone, pay, next), 2, "keep", "keep"), skip), 0, "keep", "keep");
    const royal = play(go(twin, pay, next), "keep", 0, "keep");
    const bill = play(go(play(go(royal, skip), 0, "keep", "keep"), skip), "keep", 1, "keep");
    expect(checkout(go(bill, leave))).toMatchObject({
      royal: false, paid: 2, bag: 502, unpaid: { room: 6, total: 1890, payable: true }
    });
    const paid = go(bill, pay);
    const receipt = checkout(go(paid, leave));
    expect(receipt).toEqual(checkout(paid));
    expect(receipt).toMatchObject({
      paid: 3, income: 3992, fees: 3350, inflow: 642, spent: 0, bag: 642, royal: true, unpaid: null,
      highlight: { ordinal: 2, payout: 800, action: 0 }
    });
    expect(receipt.highlight?.before).toEqual(bill.spins[1]?.before);
  });
});
