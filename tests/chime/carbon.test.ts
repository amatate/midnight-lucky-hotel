import { expect, it } from "vitest";
import { cleared, CORES, offers, step, total, type Command, type Stay } from "@/chime/campaign";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import { carbon } from "@/chime/lesson/carbon";
import type { Action, Part } from "@/chime/types";

const k = "keep";
const fit = (part:Part|null):Command => ({type:"install",part});
const pass = fit(null);
const chain = {type:"collect",action:k,again:true} as const;
const round = [{type:"pull"},chain,chain,{type:"collect",action:k}] as const;
const last = (s:Stay) => s.spins.slice(-3).map(t => t.action);
function play(s:Session, ...commands:Command[]) {
  for (const c of commands) {
    const next = dispatch(s,c);
    if (next === s) throw Error("Illegal fixture: " + JSON.stringify(c));
    s = next;
  }
  return s;
}
const bill = (seed:number) => play(openStay(seed,"kitchen"), ...round, pass, ...round);
const reload = (s:Session) => restore(JSON.stringify(s.book));

it("keeps the same core when a single earlier nudge opens the vat one slip later", () => {
  const failed = reload(bill(477));
  const before = JSON.stringify(failed);
  const {original,best,choices} = carbon(failed)!;
  expect(original.stay).toEqual(failed.stay);
  expect(total(original.stay)).toBe(6);
  expect(choices.some(c => c.core === "repair" && total(c.stay) > 35)).toBe(true);
  expect(best.core).toBe("kitchen");
  expect(last(best.stay)).toEqual([2,k,k]);
  expect(best.stay.spins.slice(-3).map(t => [t.before.fruit,t.payout])).toEqual([[1,9],[2,26],[0,0]]);
  expect(total(best.stay)).toBe(35);
  expect(cleared(best.stay)).toBe(true);
  expect(JSON.stringify(failed)).toBe(before);
});

it("uses a saved scrap on #6, or a legal ring only after #4 and #5 charge the bell", () => {
  const salvage = carbon(bill(65))!;
  expect(Math.max(...salvage.choices.filter(c => c.core === "kitchen").map(c => total(c.stay)))).toBe(30);
  expect(salvage.best.core).toBe("security");
  expect(last(salvage.best.stay)).toEqual([k,k,0]);
  expect(salvage.best.stay.spins[5]!.effects.map(e => e.amount)).toEqual([30,6]);
  const ring = carbon(bill(79))!;
  expect(ring.best.core).toBe("chapel");
  expect(last(ring.best.stay)).toEqual([k,k,"chime"]);
  expect(ring.best.stay.spins.slice(-3).map(t => t.before.omen)).toEqual([0,1,2]);
  expect(total(ring.best.stay)).toBe(45);
});

it("keeps an unwinnable bill honest after checkout and a rebooking on its own stream", () => {
  const lost = bill(75);
  const left = reload(play(lost,{type:"leave"}));
  const review = carbon(left)!;
  expect(review.original.stay).toEqual(lost.stay);
  expect(review.choices.every(c => c.stay.phase === "bill" && !cleared(c.stay))).toBe(true);
  expect(total(review.best.stay)).toBe(21);
  const retry = reload(play(bill(20),{type:"retry"},pass,...round,pass,...round));
  expect(total(retry.stay)).toBe(0);
  const second = carbon(retry)!;
  expect(second.original.stay).toEqual(retry.stay);
  for (const {stay} of second.choices) {
    expect(stay.retry).toBe(0);
    expect(stay.spins.map(t => t.stops)).toEqual(retry.stay.spins.map(t => t.stops));
  }
});

it("matches every real workshop branch, passing rather than substituting a missing tart", () => {
  const mid = play(openStay(40,"kitchen"),...round);
  const session = reload(play(mid,fit("pastry"),...round));
  const review = carbon(session)!;
  expect(review.original.skipped).toBeNull();
  expect(review.best.skipped).toBe("pastry");
  expect(cleared(review.best.stay)).toBe(true);
  for (const core of CORES) {
    const shop = step(mid.stay,{type:"core",core});
    const canBuy = offers(shop).includes("pastry");
    expect(canBuy).toBe(core === "kitchen");
    const start = step(shop,canBuy ? fit("pastry") : pass);
    const trials = review.choices.filter(c => c.core === core);
    const moves:Action[][] = [[k,k,k]];
    for (const at of [0,1,2]) for (const move of [0,1,2,"chime"] as const) {
      const plan:Action[] = [k,k,k];
      plan[at] = move;
      moves.push(plan);
    }
    let legal = 0;
    for (const plan of moves) {
      let s = start;
      for (const action of plan) {
        const draw = step(s,{type:"pull"});
        s = step(draw,{type:"collect",action});
        if (s === draw) break;
      }
      if (s.phase !== "bill") continue;
      legal++;
      const trial = trials.find(c => last(c.stay).every((a,i) => a === plan[i]))!;
      expect(trial.skipped).toBe(canBuy ? null : "pastry");
      expect(trial.stay).toEqual(s);
    }
    expect(trials).toHaveLength(legal);
  }
});

it("reproduces the unmarked c9 journal's nudged twins without changing c10", () => {
  const start = openStay(1015,"kitchen");
  const legacy = restore(JSON.stringify({...start.book,rules:undefined}));
  for (const s of [legacy,start]) {
    const review = carbon(reload(play(s,...round,fit("twins"),...round)))!;
    const middle = review.choices.find(c => c.core === "kitchen" && last(c.stay)[0] === 1)!;
    expect(total(middle.stay)).toBe(s.stay.rules === 9 ? 41 : 21);
  }
});

it("never exposes an unbanked last draw, an abandoned partial stay or a successful room", () => {
  const mid = play(openStay(477,"kitchen"),...round);
  const pending = play(mid,pass,{type:"pull"},chain,chain);
  expect(pending.stay.spins).toHaveLength(5);
  const won = bill(1);
  const paid = play(won,{type:"pay",index:0});
  for (const s of [mid,pending,play(pending,{type:"leave"}),won,paid,play(paid,{type:"leave"})]) {
    expect(carbon(reload(s))).toBeUndefined();
  }
});
