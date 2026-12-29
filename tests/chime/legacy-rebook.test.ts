import { expect, it } from "vitest";
import { concertOf, cutOf, openStay, rebookStay, restore, type Book } from "@/chime/journal";
import { k, next, pass, pay, play, record } from "./royal-route";

function shortVisit(rules: 9 | 10) {
  const {rules: current, ...v1} = openStay(3, "kitchen", 4).book;
  const first = restore(JSON.stringify(rules === 9 ? v1 : {...v1, rules: current}));
  // The pressed Gramophone key (#6) is neither the recording (#1) nor its answer (#5).
  return play(first, k, record, k, k, pass, k, 0, k, pass, 0, k, k, {type: "pay", index: 5}, next,
    2, k, k, pass, 0, k, k, pay, next,
    k, 0, k, pass, 0, k, k, pass, k, 1, k, pay, {type: "leave"});
}

function oldEdition({concert: _concert, lastPair: _pair, cut: _cut, ...old}: Book) {
  return old;
}

it.each([9, 10] as const)("transfers a c%i short stay's proven recordings before replacing its log", rules => {
  const paid = shortVisit(rules);
  const raw = JSON.stringify(oldEdition(paid.book));
  const previous = restore(raw);
  expect(previous.stay.rules).toBe(rules);
  const nextStay = rebookStay(previous, 8, "repair", 2);
  expect(JSON.stringify(previous.book)).toBe(raw);
  expect(nextStay.stay).toEqual(openStay(8, "repair", 2).stay);
  expect(nextStay.book.commands).toEqual([]);
  expect(nextStay.book.revision).toBe(previous.book.revision + 1);
  const loaded = restore(JSON.stringify(nextStay.book));
  expect(concertOf(loaded)).toEqual(paid.stay.cards);
  expect(loaded.book.lastPair).toEqual([1, 2]);
  expect(loaded.book.collection[0]!.spin.ordinal).toBe(6);
  expect(cutOf(loaded)).toMatchObject({recorded: {ordinal: 1}, reply: {ordinal: 5}});
  expect(cutOf(loaded)).toEqual(paid.book.cut);
});

it("preserves stored evidence when filling gaps, and never guesses from isolated keys", () => {
  const paid = shortVisit(10);
  const {lastPair: _pair, ...partial} = paid.book;
  const previous = restore(JSON.stringify(partial));
  const fresh = rebookStay(previous, 17, "security");
  expect(fresh.book.lastPair).toEqual([1, 2]);
  expect(fresh.book.concert).toBe(previous.book.concert);
  expect(fresh.book.cut).toBe(previous.book.cut);
  const loose = restore(JSON.stringify(oldEdition(fresh.book)));
  const later = rebookStay(loose, 21, "chapel");
  expect(later.book.collection).toHaveLength(3);
  expect(concertOf(later)).toBeUndefined();
  expect(cutOf(later)).toBeUndefined();
  expect(later.book.lastPair).toBeUndefined();
});

it("does not archive a swapped seal or inconsistent print from an unverified legacy book", () => {
  const old = oldEdition(shortVisit(10).book);
  const s = restore(JSON.stringify(old));
  const collection = old.collection.map(card => card.room === 6 ? {...card, total: card.total + 1} : card);
  expect(() => rebookStay({...s, book: {...old, collection}}, 7, "kitchen")).toThrow();
  expect(() => rebookStay({...s, book: {...old, lastPair: [1, 3]}}, 7, "kitchen")).toThrow();
});
