import { describe, expect, it } from "vitest";
import type { Command, Entry } from "@/chime/campaign";
import {
  chooseTake, concertOf, cutOf, dispatch, openStay, playlist, restore,
  type Book, type Session
} from "@/chime/journal";
import type { Action, Part } from "@/chime/types";

const k = "keep", next = { type: "next" } as const, contract = { type: "contract" } as const;
const pay = (index: number): Command => ({ type: "pay", index });
const install = (part: Part | null, slot = 0): Command => ({ type: "install", part, slot });
const skip = install(null);
const load = (book: Book) => restore(JSON.stringify(book));
function play(s: Session, ...moves: (Action | Command)[]) {
  for (const move of moves) {
    const commands: Command[] = typeof move === "object" ? [move] :
      [{ type: "pull" }, { type: "collect", action: move }];
    for (const c of commands) {
      const after = dispatch(s, c);
      if (after === s) throw Error("Illegal fixture command: " + JSON.stringify(c));
      s = after;
    }
  }
  return s;
}

// Real seed 2 routes. In all three, record #1, answer on #2, stamp #6 (zero).
function gramophoneBill(start: Entry, previous?: Book) {
  let s = openStay(2, "kitchen", start, previous);
  if (start === 0) {
    s = play(s, 2,k,k, install("twins"), 0,k,k, pay(0),next,
      k,k,k, install("pastry"), k,1,k, install("infection"), 1,k,k,
      { type: "retry" }, install("supper"), 2,k,k, install("infection"), k,0,k, skip, k,k,k,
      pay(0),next);
  }
  if (start !== 4) {
    s = play(s, k,0,k, install(start === 2 ? "twins" : "pastry"), k,0,k, pay(0),next,
      contract, k,2,k, contract, start === 2 ? install("infection") : skip, 2,k,k, pay(0),next);
  }
  s = play(s, 2, { type: "record", index: 0 }, k,k);
  if (start === 4) return play(s, install("twins",2), 0,k,k, install("infection",3), k,k,2);
  return play(s, start === 2 ? install("pastry") : skip, 1,k,k, skip, k,0,k);
}
function royal(s: Session, index = 0) {
  const short = s.book.start === 4;
  return play(s, pay(5),next, 0,k,k, short ? install("pastry") : skip, k,k,short ? 1 : 0,
    pay(0),next, 2,k,k, skip, short ? 2 : 1,k,k, skip, 1,k,k, pay(index), { type: "leave" });
}

describe("paid-night evidence", () => {
  it("keeps the first qualifying answer rather than the stamped ticket or a later high score", () => {
    const bill = gramophoneBill(0);
    expect(cutOf(bill)).toBeUndefined();
    expect(cutOf(play(bill, { type: "leave" }))).toBeUndefined();
    const paid = play(bill, pay(5));
    expect(paid.stay.cards.at(-1)?.spin.payout).toBe(0);
    const cut = paid.book.cut!;
    expect(cut.recorded).toMatchObject({ ordinal: 1, payout: 72 });
    expect(cut.reply).toMatchObject({ ordinal: 2, payout: 384 });
    for (const print of [cut.recorded, cut.reply]) {
      expect(Object.keys(print).sort()).toEqual(["action","effects","grid","lines","ordinal","payout"]);
    }
    expect(cutOf(load(play(paid, next).book))).toEqual(cut);
    expect(concertOf(paid)).toBeUndefined();
  });

  it("keeps the last Royal set intact until payment, even while a newer cut is available", () => {
    const full = royal(gramophoneBill(0));
    expect(full.book.concert).toEqual(full.stay.cards);
    expect(full.book.concert).toHaveLength(7);
    const bill = gramophoneBill(2, full.book);
    expect(cutOf(bill)).toEqual(full.book.cut);
    const partial = load(play(bill, pay(5), next).book);
    expect(cutOf(partial)?.reply.payout).toBe(420);
    expect(concertOf(partial)).toEqual(full.stay.cards);
    const middle = royal(bill, 1);
    expect(concertOf(load(middle.book))?.map(c => c.room)).toEqual([2,3,4,5,6]);
    const short = royal(gramophoneBill(4, middle.book), 2);
    expect(playlist(short.book)).toHaveLength(7);
    expect(playlist(short.book).at(-1)?.spin.ordinal).toBe(1);
    for (const s of [short, chooseTake(short, 6, false), openStay(3,"repair",0,short.book)]) {
      const restored = load(s.book);
      expect(restored.book.concert?.map(c => c.room)).toEqual([4,5,6]);
      expect(concertOf(restored)).toEqual(short.stay.cards);
      expect(cutOf(restored)).toEqual(short.book.cut);
    }
  });

  it("recovers legacy proof without rewriting the source or guessing from old keys", () => {
    const { concert, cut, lastPair: _pair, ...legacy } = royal(gramophoneBill(4)).book;
    const raw = JSON.stringify(legacy);
    const session = restore(raw);
    expect(concertOf(session)).toEqual(concert);
    expect(cutOf(session)).toEqual(cut);
    expect(JSON.stringify(session.book)).toBe(raw);
    const later = load(openStay(2, "repair", 0, legacy).book);
    expect(later.book.collection).toHaveLength(3);
    expect(concertOf(later)).toBeUndefined();
    expect(cutOf(later)).toBeUndefined();
  });

  it("rejects valid-looking substituted prints when commands still prove the real ones", () => {
    const bill = gramophoneBill(0);
    const { book } = royal(bill);
    const { stops: _s, gear: _g, lamp: _l, before: _m, ...later } = bill.stay.spins[2]!;
    expect(later.payout).toBeGreaterThan(book.cut!.recorded.payout);
    expect(() => load({ ...book, cut: { ...book.cut!, reply: later } })).toThrow();
    expect(() => load({ ...book, concert: book.concert!.slice(4) })).toThrow();
    const another = play(bill, pay(0)).stay.cards.at(-1)!;
    expect(() => load({ ...book, concert: book.concert!.map(c => c.room === 4 ? another : c) })).toThrow();
  });

  it("checks historical sequence, print structure and recording constraints even without old commands", () => {
    const saved = royal(gramophoneBill(4));
    const { book } = openStay(1, "security", 0, saved.book);
    const set = book.concert!, cut = book.cut!;
    const bad = [
      { concert: [] }, { concert: [set[1], set[0], set[2]] },
      { concert: [set[0], set[1], { ...set[2], total: 9000 }] },
      { cut: { ...cut, ticket: 1 } }, { cut: { ...cut, reply: cut.recorded } },
      { cut: { ...cut, recorded: { ...cut.recorded, before: {} } } },
      { cut: { ...cut, reply: { ...cut.reply, ordinal: 6 } } },
      { cut: { ...cut, recorded: { ...cut.recorded, payout: 0, effects: [] } } }
    ];
    for (const patch of bad) expect(() => restore(JSON.stringify({ ...book, ...patch }))).toThrow();
  });
});
