import { describe, expect, it } from "vitest";
import { begin, CORES, step, type Stay } from "@/chime/campaign";
import { encore, variations } from "@/chime/lesson/encore";
import type { Action, Core } from "@/chime/types";

const k = "keep", pass = { type: "install", part: null } as const;
function play(s: Stay, a: Action = k, b: Action = k, c: Action = k) {
  for (const action of [a,b,c]) {
    const draw = step(s, { type: "pull" });
    s = step(draw, { type: "collect", action });
    if (s === draw) throw Error("Illegal fixture action: " + action);
  }
  return s;
}

describe("last-round encore", () => {
  it("only accepts a complete break and one explicitly legal notch", () => {
    const start = begin(287, "kitchen", 4);
    const first = play(start);
    const second = play(step(first, pass));
    const bill = play(step(second, pass));
    const retry = step(bill, { type: "retry" });
    expect(retry).toMatchObject({ phase: "rest", spins: [] });
    for (const s of [start, step(first, pass), bill, retry]) {
      expect(encore(s, "kitchen")).toBeUndefined();
      expect(variations(s, "kitchen")).toEqual([]);
    }
    for (const at of [-1,0.5,3,NaN,undefined]) expect(encore(first, "kitchen", at, 2)).toBeUndefined();
    for (const move of [undefined,k,"chime",3 as Action] as const) expect(encore(first, "kitchen", 0, move)).toBeUndefined();
    expect(variations(first, "unknown" as Core)).toEqual([]);
  });

  it("reproduces every legal action of the last three draws from the round's actual starting meters", () => {
    const atBreak = play(begin(2, "chapel", 4));
    const actual = play(step(atBreak, pass), "chime");
    const original = JSON.stringify(actual);
    const take = encore(actual, "chapel", 0, "chime")!;
    expect(take.tickets).toEqual(actual.spins.slice(-3));
    expect(take.tickets.map(t => [t.ordinal,t.before.omen,t.gear])).toEqual([
      [4,2,true], [5,0,false], [6,0,false]
    ]);
    expect(take.after.omen).toBe(1);
    expect(take.after).toEqual(actual.machine);
    expect(take.total).toBe(342);
    expect(variations(actual, "chapel")).toHaveLength(12);
    for (const core of CORES) {
      const fresh = step(step(atBreak, { type: "core", core }), pass);
      const list = variations(actual, core);
      const plain = play(fresh).spins.slice(-3);
      expect(list[0]?.tickets).toEqual(plain);
      expect(list.filter(v => !v.tickets.some(t => t.action === "chime"))).toHaveLength(10);
      const plans = new Set<string>();
      for (const v of list) {
        const moves = v.tickets.map(t => t.action);
        plans.add(JSON.stringify(moves));
        expect(moves.filter(a => a !== k).length).toBeLessThanOrEqual(1);
        const played = play(fresh, moves[0], moves[1], moves[2]);
        const real = played.spins.slice(-3);
        expect(v).toEqual({ core, tickets: real, after: played.machine, total: real.reduce((n,t) => n + t.payout, 0) });
      }
      expect(plans.size).toBe(list.length);
    }
    expect(JSON.stringify(actual)).toBe(original);
  });

  it("distinguishes c9 and c10 when a held diagonal unlocks a later ring, and when nudging twins", () => {
    for (const rules of [9,10] as const) {
      const original = play(begin(16, "kitchen", 0, rules), 0);
      const ring = encore(original, "chapel", 2, "chime");
      if (rules === 9) expect(ring).toBeUndefined();
      else expect(ring?.tickets).toEqual(play(begin(16, "chapel"), k,k,"chime").spins);
      const rest = play(begin(36, "kitchen", 4, rules));
      const actual = play(step(rest, { type: "install", part: "twins", slot: 2 }), 0);
      const take = encore(actual, "kitchen", 0, 0);
      expect(take?.tickets).toEqual(actual.spins.slice(-3));
      expect(take?.total).toBe(rules === 9 ? 216 : 96);
    }
  });

  it("feeds permanent welds and roots into later physical strips instead of reusing later snapshots", () => {
    const welded = encore(play(begin(30)), "repair")!;
    expect(welded.tickets).toEqual(play(begin(30, "repair")).spins);
    expect(welded.tickets.map(t => [t.before.silver,t.payout])).toEqual([[0,0],[0,27],[1,15]]);

    const rest = play(begin(1, "kitchen", 4));
    const ready = step(rest, { type: "install", part: "infection", slot: 2 });
    const held = play(ready), nudged = play(ready, k,0,k);
    expect(held.spins[5]!.before.rooted).toBe(true);
    expect(nudged.spins[5]!.before.rooted).toBeFalsy();
    expect(encore(held, "kitchen", 1, 0)?.tickets).toEqual(nudged.spins.slice(-3));
    expect(encore(nudged, "kitchen")?.tickets).toEqual(held.spins.slice(-3));
  });

  it("does not retroactively apply lamp flips or machine swaps made during the break", () => {
    const standard = play(step(play(begin(1)), pass));
    const garden = play(step(step(standard, { type: "pay", index: 0 }), { type: "next" }));
    expect(garden.spins[1]!.effects.some(e => e.source === "lamp")).toBe(true);
    const changed = step(step(garden, { type: "flip" }), { type: "core", core: "repair" });
    expect(changed.lamp).not.toBe(garden.lamp);
    expect(encore(changed, "kitchen")?.tickets).toEqual(garden.spins);
  });
});
