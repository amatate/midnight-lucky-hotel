import { expect, it } from "vitest";
import { pair, type Command } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { carry } from "@/chime/feedback/carry";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import { greeting } from "@/chime/story/Host";
import type { Action, Part } from "@/chime/types";

const k = "keep";
const fit = (part: Part | null): Command => ({ type: "install", part });
const pay: Command = { type: "pay", index: 0 };
const next: Command = { type: "next" };
const reload = (s: Session) => restore(JSON.stringify(s.book));
function play(s: Session, ...moves: (Command | Action)[]) {
  for (const move of moves) {
    const commands: Command[] = typeof move === "object" ? [move]
      : [{ type: "pull" }, { type: "collect", action: move }];
    for (const c of commands) {
      const out = dispatch(s, c);
      if (out === s) throw Error("Invalid fixture " + JSON.stringify(c));
      s = out;
    }
  }
  return s;
}

it("distinguishes a pending draw from the first settled trigger, including zero-chip paint", () => {
  const paid = play(openStay(15, "chapel"), k,k,k, fit("lacquer"), k,k,k, pay);
  expect(carry(paid)).toBeUndefined();
  const pending = play(paid, next, { type: "pull" });
  expect(carry(pending)).toEqual({ part: "lacquer", counted: false });
  const hit = reload(play(pending, { type: "collect", action: k }));
  const ticket = hit.stay.spins[0]!;
  expect(ticket.effects).toContainEqual(expect.objectContaining({ source: "lacquer", amount: 0 }));
  expect(carry(hit)).toEqual({ part: "lacquer", first: ticket, counted: true });
  const paidAgain = play(hit, k,k, fit(null), k,k,k, fit(null), k,k,k, pay);
  expect(carry(paidAgain)?.first).toBe(ticket);
  expect(carry(play(paidAgain, next))).toBeUndefined();
  expect(carry(play(hit, { type: "leave" }))).toBeUndefined();

  // Even the same seed and a Garden print showing this effect are not evidence.
  const fresh = openStay(15, "chapel", 0, paidAgain.book);
  expect(carry(reload(play(fresh, k,k,k, fit(null), k,k,k, pay, next)))).toBeUndefined();
});

it("does not claim sole credit alongside another device, or reuse a discarded Garden attempt", () => {
  const garden = (seed: number) => play(openStay(seed, "kitchen"), k,k,k, fit("curtain"), k,k,k, pay, next);
  const mixed = play(garden(1), k,k,k, fit(null), k);
  const ticket = mixed.stay.spins[3]!;
  expect(pair(ticket)).toBe(true);
  expect(carry(mixed)).toEqual({ part: "curtain", first: ticket, counted: false });

  const lost = play(garden(3), k,k,k, fit(null), k,k,k, fit(null), k,k,k);
  expect(carry(lost)?.first?.ordinal).toBe(3);
  const retry = play(lost, { type: "retry" });
  expect(carry(retry)).toEqual({ part: "curtain", counted: false });
  const retryHit = reload(play(retry, fit(null), k,k));
  expect(carry(retryHit)).toEqual({ part: "curtain", first: retryHit.stay.spins[1], counted: false });
});

it("follows the paid Standard attempt and hides the part if it is put in storage", () => {
  const retry = play(openStay(1, "chapel"), k,k,k, fit(null), k,k,k, { type: "retry" });
  const active = reload(play(retry, fit("supper"), k,k,k, fit("hymn"), k,k,k, pay, next,
    k,k,k, fit("warmth"), k,k,k));
  expect(carry(active)).toEqual({ part: "hymn", first: active.stay.spins[3], counted: false });
  const benched = play(active, { type: "install", part: "curtain", slot: 1 });
  expect(benched.stay.bench).toContain("hymn");
  expect(carry(reload(benched))).toBeUndefined();
});

it("a zero-chip Standard trigger rules out carry, including legacy c9 nudge rules", () => {
  const current = openStay(7, "kitchen");
  const legacy = restore(JSON.stringify({ ...current.book, rules: undefined }));
  const garden = (s: Session) => reload(play(s, k,k,k, fit("twins"), 1,k,k, pay, next));
  expect(carry(garden(legacy))).toBeUndefined();
  expect(carry(garden(current))).toEqual({ part: "twins", counted: false });
});

it("Akane invites a practice match and only circles the first trigger at its own break", () => {
  const zh = translateFor(false), en = translateFor(true);
  const paid = play(openStay(15, "chapel"), k,k,k, fit("lacquer"), k,k,k, pay);
  expect(greeting(paid.stay, zh).text).toBe("我带了张练习票。上花园比一盘？分归我，灯归你。");
  expect(greeting(paid.stay, en).text).toBe("I brought a practice slip. One round in the Garden? I get the points. You get the lights.");
  const rest = reload(play(paid, next, k,k,k));
  expect(greeting(rest.stay, zh, carry(rest))).toMatchObject({
    actor: "akane", text: expect.stringMatching(/#1.*黄铜漆.*独自.*机件灯.*0/)
  });
  expect(greeting(rest.stay, en, carry(rest)).text).toMatch(/#1.*Brass paint.*all by itself.*zero/);
  const later = play(rest, fit(null), k,k,k);
  expect(greeting(later.stay, zh, carry(later)).text).not.toMatch(/#1|黄铜漆|第 1 盘/);

  const mixed = play(openStay(1, "kitchen"), k,k,k, fit("curtain"), k,k,k, pay, next,
    k,k,k, fit(null), k,k,k);
  const line = greeting(mixed.stay, zh, carry(mixed));
  expect(line.actor).toBe("akane");
  expect(line.text).toMatch(/#4.*谢幕灯.*12/);
  expect(line.text).not.toContain("独自");
});

it("a final-round trigger never displaces the bill", () => {
  const bill = play(openStay(4, "repair"), k,k,k, fit("curtain"), k,k,k, pay, next,
    k,k,k, fit(null), k,k,k, fit(null), k,k,k);
  expect(carry(bill)?.first?.ordinal).toBe(8);
  const zh = translateFor(false);
  expect(greeting(bill.stay, zh, carry(bill))).toEqual(greeting(bill.stay, zh));
});
