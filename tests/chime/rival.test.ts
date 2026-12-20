import { expect, it } from "vitest";
import { begin, preview, step, type Command, type Stay } from "@/chime/campaign";
import { rivalSlips } from "@/chime/feedback/rival";
import type { Action, Core } from "@/chime/types";

const k = "keep", pass = { type: "install", part: null } as const, pull = { type: "pull" } as const;
function play(s: Stay, ...moves: (Action | Command)[]) {
  for (const move of moves) {
    const after = typeof move === "object" ? step(s, move) :
      step(step(s, pull), { type: "collect", action: move });
    if (after === s) throw Error("Invalid fixture move: " + JSON.stringify(move));
    s = after;
  }
  return s;
}
function sky(seed: number, core: Core = "kitchen", rules: 9 | 10 = 10) {
  const s = play(begin(seed, "kitchen", 2, rules), k,k,k,pass,k,k,k, { type: "pay", index: 0 }, { type: "next" });
  return core === "kitchen" ? s : play(s, { type: "core", core });
}

it("scores each half from its own first ticket and preserves the first through refitting and a task switch", () => {
  const start = sky(4);
  const rest = play(start, 0,k,k);
  const first = play(start, k,k,2).spins;
  expect(rest.spins.map(t => t.gear)).toEqual([true, false, false]);
  expect(rivalSlips(rest)).toEqual(first);
  expect(first.map(t => t.payout)).toEqual([0,60,350]);

  const refit = play(rest, { type: "contract" }, { type: "core", core: "chapel" }, { type: "install", part: "warmth" });
  expect(rivalSlips(refit)).toEqual(first);
  const bill = play(refit, k,k,k);
  const second = play(refit, k,0,k).spins.slice(3);
  expect(second.map(t => t.payout)).toEqual([210,195,30]);
  expect(rivalSlips(bill)).toEqual([...first,...second]);
  const retry = play(bill, { type: "retry" });
  expect(rivalSlips(retry)).toEqual([]);
  const fresh = play(retry, pass, k);
  expect(rivalSlips(fresh)[0]?.stops).toEqual(fresh.spins[0]!.stops);
  expect(rivalSlips(fresh)[0]?.before.core).toBe("kitchen");
});

it("rings using only Akane's charge and notch under the recorded rules", () => {
  for (const rules of [9,10] as const) {
    const start = sky(4, "chapel", rules);
    const guest = play(start, 0,k,k);
    const expected = play(start, k,k,rules === 9 ? 2 : "chime");
    const tickets = rivalSlips(guest);
    expect(tickets).toEqual(expected.spins);
    expect(tickets[2]).toMatchObject({ gear: true, before: { omen: rules === 9 ? 1 : 2 }, payout: rules === 9 ? 250 : 255 });
    expect(guest.spins[2]!.gear).toBe(false);
  }
});

it("does not read pending draws, the guest's actions, scored faces or subsequent machine snapshots", () => {
  const start = sky(4);
  const draw = play(start, pull);
  const bank = play(draw, { type: "collect", action: k, again: true });
  expect(bank.pending).not.toBeNull();
  expect(rivalSlips(draw)).toEqual([]);
  const round = play(start, k,k,k);
  const original = JSON.stringify(round);
  const expected = rivalSlips(round);
  expect(rivalSlips(bank)).toEqual(expected.slice(0,1));

  function expose<T extends object>(source: T, allowed: string[]): T {
    return new Proxy(source, { get(target, key) {
      if (!allowed.includes(String(key))) throw Error("Hidden input: " + String(key));
      return Reflect.get(target, key);
    } });
  }
  const spins = round.spins.map((ticket, i) => expose(ticket, i ? ["stops"] : ["stops","before","gear"]));
  expect(rivalSlips(expose({ ...round, spins }, ["room","spins","rules"]))).toEqual(expected);
  expect(JSON.stringify(round)).toBe(original);
  expect(rivalSlips({ ...round, room: 6, royal: [1,3] })).toEqual([]);
});

it("only spends early to cross the burst threshold, keeping stable ties on the final ticket", () => {
  for (const [seed,core,i,payouts,move] of [
    [1, "security", 1, [60,0,90,90], k],      // Still below 3×.
    [12, "kitchen", 0, [0,75,0,75], k],      // Not even +75 is worth spending early.
    [37, "security", 0, [120,150,0,150], 0],  // +30 crosses 3×. Left beats right on ties.
    [1266, "security", 0, [175,105,30,225], k], // The original already clears 3×.
    [89, "kitchen", 2, [0,30,30,30], 0]      // Last chance: any positive gain.
  ] as const) {
    const start = sky(seed, core);
    const visible = play(start, ...Array<Action>(i).fill(k), pull);
    expect(([k,0,1,2] as const).map(a => preview(visible, a).payout)).toEqual(payouts);
    const rival = rivalSlips(play(start, k,k,k));
    expect(rival[i]!.action).toBe(move);
    expect(rival.filter(t => t.action !== k).length).toBeLessThanOrEqual(1);
  }
});
