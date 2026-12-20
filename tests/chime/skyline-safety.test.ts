import { expect, it } from "vitest";
import { cleared, earlyExit, met, missingChance, shortOnSteady, steady, total, type Command } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { losesGoal, matchHint, result } from "@/chime/feedback/match";
import { rivalSlips } from "@/chime/feedback/rival";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import type { Action } from "@/chime/types";

const zh = translateFor(false), k = "keep", pass = { type: "install", part: null } as const;
const pay = { type: "pay", index: 0 } as const, next = { type: "next" } as const;
const pull = { type: "pull" } as const, retry = { type: "retry" } as const;
const contract = { type: "contract" } as const;
function play(s: Session, ...moves: (Command | Action)[]) {
  for (const move of moves) {
    const commands: Command[] = typeof move === "object" ? [move] : [pull, { type: "collect", action: move }];
    for (const c of commands) {
      const after = dispatch(s, c);
      if (after === s) throw Error("Invalid fixture: " + JSON.stringify(c));
      s = after;
    }
  }
  return s;
}
const sky = (seed: number) => play(openStay(seed, "kitchen", 2), k,k,k,pass,k,k,k,pay,next);
const bank = (s: Session, action: Action) => play(s, { type: "collect", action });
const reload = (s: Session) => restore(JSON.stringify(s.book));

it("only unlocks an early rebooking when remaining tickets cannot complete three wins", () => {
  const start = sky(15);
  const fourth = play(start, contract, k,k,k,pass,pull);
  const kept = bank(fourth, k), missed = bank(fourth, 2);
  expect(steady(kept.stay)).toBe(1); // One mark and two tickets is still possible.
  expect(shortOnSteady(kept.stay)).toBe(false);
  expect(dispatch(kept, retry)).toBe(kept);
  expect(losesGoal(fourth.stay, 2)).toBe(true);
  expect(matchHint(fourth.stay, missed.stay, zh)).toContain("复原");
  expect(missingChance(missed.stay)).toBe("steady");
  const restored = reload(missed);
  expect(earlyExit(restored.stay)).toBe(true);
  const rebooked = play(restored, retry);
  expect(rebooked.stay).toMatchObject({ room: 3, phase: "rest", spins: [], retry: 3,
    machine: start.stay.machine, bag: start.stay.bag, cards: start.stay.cards });
  expect(reload(rebooked)).toEqual(rebooked);
  const bill = play(rebooked, pass,k,k,k,pass,k,k,k);
  expect(dispatch(bill, retry)).toBe(bill);
  const burst = play(start, k,k,k,pass,2);
  expect(earlyExit(burst.stay)).toBe(false);
  expect(dispatch(burst, retry)).toBe(burst);
});

it("warns on the fifth miss but never on an outstanding ticket or after banking the bill", () => {
  const fifth = play(sky(1), contract, k,k,k,pass,k,pull);
  const missed = bank(fifth, k);
  expect(earlyExit(fifth.stay)).toBe(false);
  expect(earlyExit(missed.stay)).toBe(true);
  expect(matchHint(fifth.stay, missed.stay, zh)).toContain("凑不齐三次");
  expect(shortOnSteady(bank(fifth, 0).stay)).toBe(false);
  const sixth = play(missed, pull);
  expect(earlyExit(sixth.stay)).toBe(false);
  expect(dispatch(sixth, retry)).toBe(sixth);
  const bill = bank(sixth, 1);
  expect(earlyExit(bill.stay)).toBe(false);
  expect(matchHint(sixth.stay, bill.stay, zh)).toContain("已凑不齐");
});

it("previews a last-ticket swipe that loses the third mark even with enough cash for rent", () => {
  const s = play(sky(32), { type: "core", core: "security" }, contract, k,2,k,pass,k,k,pull);
  const held = bank(s, k).stay, nudged = bank(s, 1).stay;
  expect([total(held), steady(held), cleared(held)]).toEqual([610,3,true]);
  expect([total(nudged), steady(nudged), cleared(nudged)]).toEqual([475,2,false]);
  expect(([k,0,1,2] as const).map(a => losesGoal(s.stay, a))).toEqual([false,false,true,false]);
  expect(matchHint(s.stay, nudged, zh)).toContain("复原就能上楼");
  expect(reload(s)).toEqual(s);
});

it("protects payment after the actual top-up, not the gross score or optional duel", () => {
  const s = play(sky(17), contract, k,k,k,pass,k,k,pull);
  const left = bank(s, 0).stay, middle = bank(s, 1).stay;
  expect([total(left), total(middle), s.stay.bag]).toEqual([415,445,15]);
  expect(met(left)).toBe(true);
  expect(losesGoal(s.stay, 0)).toBe(true);
  expect(losesGoal(s.stay, 1)).toBe(false);
  expect(matchHint(s.stay, middle, zh)).toContain("可补 15");
  expect(cleared(middle)).toBe(true);
});

it("scores the same slips differently after a contract switch without rerolling either side", () => {
  const rest = play(sky(70), k,k,k);
  const changed = reload(play(rest, contract));
  const guest = rest.stay.spins, rival = rivalSlips(rest.stay);
  expect(changed.stay.spins).toEqual(guest);
  expect(rivalSlips(changed.stay)).toEqual(rival);
  expect(result(guest, rival, rest.stay.contract, 50)).toEqual({ you: 280, she: 175, lead: 1 });
  expect(result(guest, rival, changed.stay.contract, 50)).toEqual({ you: 2, she: 3, lead: -1 });
  expect(dispatch(changed, contract)).toBe(changed);
});

it("keeps the separate Royal pattern challenge out of Skyline's warnings and early exit", () => {
  const seventh = play(openStay(3, "kitchen", 4),
    k,{ type: "record", index: 0 },k,k, pass,k,0,k, pass,0,k,k, pay,next,
    2,k,k, pass,0,k,k, pay,next, { type: "omit", task: 2 }, contract,
    k,k,k, pass,k,k,k, pass,pull);
  const missed = bank(seventh, 1);
  expect(losesGoal(seventh.stay, 1)).toBe(false);
  expect(matchHint(seventh.stay, missed.stay, zh)).toBeNull();
  const eighth = play(missed, k);
  expect(eighth.stay.royal).toEqual([1,3]);
  expect(steady(eighth.stay)).toBe(1);
  expect(shortOnSteady(eighth.stay)).toBe(false);
  expect(earlyExit(eighth.stay)).toBe(false);
  expect(dispatch(eighth, retry)).toBe(eighth);
});
