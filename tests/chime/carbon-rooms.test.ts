import { expect, it } from "vitest";
import { cleared, lineCount, met, stars, total, type Command } from "@/chime/campaign";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import { carbon } from "@/chime/lesson/carbon";
import type { Action, Core } from "@/chime/types";

const k = "keep";
const pass = {type:"install",part:null} as const;
const take = (n:number):Command => ({type:"record",index:n-1});
const spin = (action:Action=k):Command[] => [{type:"pull"},{type:"collect",action}];
const round = [...spin(),...spin(),...spin()];
const reload = (s:Session) => restore(JSON.stringify(s.book));
function play(s:Session,...commands:Command[]) {
  for (const command of commands) {
    const next = dispatch(s,command);
    if (next === s) throw Error("Illegal fixture: " + JSON.stringify(command));
    s = next;
  }
  return s;
}

// Use ordinary pulls for the independent branch, not the stored stop indices.
function check(s:Session,expected:Session,core:Core="kitchen") {
  const review = carbon(reload(s))!;
  const plan = expected.stay.spins.slice(-3).map(t => t.action);
  const choices = review.choices.filter(c => c.core === core &&
    c.stay.spins.slice(-3).every((t,i) => t.action === plan[i]));
  expect(choices).toHaveLength(1);
  expect(choices[0]!.stay).toEqual(expected.stay);
  expect(review.original.stay).toEqual(s.stay);
  return review;
}

const gram = (seed:number) => play(openStay(seed,"kitchen",4),...round,pass,...round);

it("rechecks each take: an invalid #8 leaves #7, an invalid #7 still allows #8", () => {
  const start = play(gram(4),pass);
  const failed = play(start,...spin(),take(7),...spin(),take(8),...spin());
  expect(failed.stay.recording).toBe(7);
  const silentEight = play(start,...spin(),take(7),...spin(2));
  expect(dispatch(silentEight,take(8))).toBe(silentEight);
  check(failed,play(silentEight,...spin()));
  const silentSeven = play(start,...spin(2));
  expect(dispatch(silentSeven,take(7))).toBe(silentSeven);
  check(failed,play(silentSeven,...spin(),take(8),...spin()));

  const noTake = play(start,...round);
  expect(carbon(noTake)!.choices.every(t => t.stay.recording === null)).toBe(true);
});

it("never overwrites an already matched #7, even if #8 paid enough to record", () => {
  const start = play(gram(69),pass);
  const failed = play(start,...spin(),take(7),...spin(),take(8),...spin());
  const matched = play(start,...spin(2),take(7),...spin());
  expect(matched.stay.spins.slice(-2).map(t => t.payout)).toEqual([114,156]);
  expect(dispatch(matched,take(8))).toBe(matched);
  const won = play(matched,...spin());
  expect(cleared(won.stay)).toBe(true);
  const review = check(failed,won);
  expect(review.best.core).toBe("kitchen");
  expect(cleared(review.best.stay)).toBe(true);
  expect(carbon(reload(play(failed,{type:"leave"})))!.original.stay).toEqual(failed.stay);
  expect(carbon(play(won,{type:"pay",index:6},{type:"leave"}))).toBeUndefined();
});

it("keeps an earlier recording made at the workshop, before the final fitting", () => {
  const start = play(gram(10),take(6),pass);
  const failed = play(start,...spin(),take(7),...spin(),...spin());
  const branch = play(start,...spin(1),...spin(),...spin());
  expect(branch.stay.recording).toBe(5);
  check(failed,branch);
});

it("requires a second Panorama line even above the fee, and skips unavailable sugar", () => {
  const mid = play(openStay(1349,"security",2),...round);
  const start = play(mid,{type:"install",part:"sugar"});
  const failed = play(start,...spin(),...spin(0),...spin());
  expect([total(failed.stay),lineCount(failed.stay)]).toEqual([264,1]);
  const won = play(start,...spin(),...spin(1),...spin());
  expect([total(won.stay),lineCount(won.stay)]).toEqual([255,2]);
  const review = check(failed,won,"security");
  expect(review.best.core).toBe("security");
  expect(cleared(review.best.stay)).toBe(true);
  const changed = play(mid,{type:"core",core:"repair"},pass,...round);
  check(failed,changed,"repair");
  expect(review.choices.every(c => c.skipped === (c.core === "security" ? null : "sugar"))).toBe(true);
});

it("prefers the lower-paying second star without changing the previous room or pinned star", () => {
  const paid = play(openStay(838,"kitchen",4),...spin(),...spin(),take(2),...spin(),
    pass,...round,pass,...round,{type:"pay",index:1});
  const start = play(paid,{type:"next"},...round,{type:"star",used:false},pass);
  const failed = play(start,...round);
  const won = play(start,...spin(),...spin(),...spin(0));
  expect([total(failed.stay),stars(failed.stay)]).toEqual([944,1]);
  expect([total(won.stay),stars(won.stay)]).toEqual([776,2]);
  const review = check(failed,won);
  expect(review.best.stay).toEqual(won.stay);
  expect(review.choices.every(c => c.stay.firstStar === false && c.stay.phase === "bill")).toBe(true);
  expect(review.choices.some(c => total(c.stay)>total(won.stay) && !met(c.stay))).toBe(true);
});

it("replays the rebooked and trimmed tape with the journal's own chapel rules", () => {
  const current = openStay(8,"chapel",2);
  const legacy = restore(JSON.stringify({...current.book,rules:undefined}));
  for (const session of [legacy,current]) {
    const start = play(session,...round,pass,...round,{type:"retry"},pass,...round,
      {type:"tune",edit:{kind:"trim",reel:1,index:0}});
    const failed = play(start,...round);
    const won = play(start,...spin(),...spin("chime"),...spin());
    const review = check(failed,won,"chapel");
    const rings = review.choices.filter(c => c.core === "chapel")
      .flatMap(c => c.stay.spins.filter(t => t.action === "chime").map(t => t.ordinal));
    expect(rings.sort()).toEqual(session.stay.rules === 9 ? [5,6] : [4,5,6]);
    expect(review.choices.every(c => c.stay.retry === 2 && c.stay.rules === session.stay.rules)).toBe(true);
    expect(carbon(play(start,...spin(),{type:"leave"}))).toBeUndefined();
  }
});
