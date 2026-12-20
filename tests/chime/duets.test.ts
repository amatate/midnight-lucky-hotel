import { afterEach, describe, expect, it, vi } from "vitest";
import { makeBackup, previewBackup } from "@/chime/backup/backup";
import type { Command } from "@/chime/campaign";
import {
  CHIME_SAVE, chooseTake, dispatch, openStay, playlist, readSession,
  restore, saveSession, type Book, type Session
} from "@/chime/journal";
import type { Action } from "@/chime/types";
import { exportDevice, previewDevice } from "@/transfer/bundle";

const skip = { type: "install", part: null } as const;
const next = { type: "next" } as const;
const pay = (index: number): Command => ({ type: "pay", index });

function go(s: Session, ...commands: Command[]) {
  for (const c of commands) {
    const after = dispatch(s, c);
    if (after === s) throw new Error("Invalid fixture: " + c.type);
    s = after;
  }
  return s;
}
function play(s: Session, ...actions: Action[]) {
  for (const action of actions) s = go(s, { type: "pull" }, { type: "collect", action });
  return s;
}
const hold = (s: Session) => play(s, "keep", "keep", "keep");
function standard(seed: number, previous?: Book, print = 0) {
  const first = hold(openStay(seed, "kitchen", 0, previous));
  return go(hold(go(first, skip)), pay(print));
}
function garden(previous?: Book, print = 0) {
  const first = hold(go(standard(23, previous, print), next));
  const second = hold(go(first, skip));
  return go(hold(go(second, skip)), pay(print));
}
function royal(previous?: Book, print = 0) {
  const first = play(openStay(3, "kitchen", 4, previous), "keep");
  const recorded = play(go(first, { type: "record", index: 0 }), "keep", "keep");
  const gramophone = play(go(play(go(recorded, skip), "keep", 0, "keep"), skip), 0, "keep", "keep");
  const twin = play(go(play(go(gramophone, pay(0), next), 2, "keep", "keep"), skip), 0, "keep", "keep");
  const suite = play(go(twin, pay(0), next), "keep", 0, "keep");
  const bill = play(go(play(go(suite, skip), 0, "keep", "keep"), skip), "keep", 1, "keep");
  return go(bill, pay(print));
}
function storage(book?: Book) {
  const data = new Map<string, string>();
  if (book) data.set(CHIME_SAVE, JSON.stringify(book));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, raw: string) => { data.set(key, raw); },
    removeItem: (key: string) => { data.delete(key); }
  };
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("two takes per room", () => {
  it("keeps the listener's pick and latest print independently across three stays", () => {
    const a = standard(4);
    const b = standard(23, a.book);
    expect(playlist(b.book)).toEqual(a.stay.cards);
    expect(b.book.collection).toEqual(b.stay.cards);
    for (const preferred of [a, b]) {
      const selected = chooseTake(b, 0, preferred === a);
      const c = standard(76, selected.book);
      expect(c.book.collection).toEqual(c.stay.cards);
      expect(c.book.duets).toEqual([{ earlier: preferred.stay.cards[0], useEarlier: true }]);
      expect(playlist(c.book)).toEqual(preferred.stay.cards);
      expect(restore(JSON.stringify(c.book))).toEqual(c);
    }
  });

  it("reprinting either selected side never evicts the other recording", () => {
    const a = standard(4), b = standard(23, a.book);
    for (const [seed, chosen, other] of [[4, a, b], [23, b, a]] as const) {
      const c = standard(seed, chooseTake(b, 0, chosen === a).book);
      expect(playlist(c.book)).toEqual(chosen.stay.cards);
      expect(c.book.duets).toEqual([{ earlier: other.stay.cards[0], useEarlier: false }]);
      expect(playlist(chooseTake(c, 0, true).book)).toEqual(other.stay.cards);
    }
  });

  it("switches just one room at a pending ticket without affecting the wallet, commands or next draw", () => {
    const first = garden();
    const second = garden(first.book, 1);
    const pending = go(second, next, { type: "pull" });
    const frozen = structuredClone(pending);
    const changed = chooseTake(pending, 1, false);
    expect(pending).toEqual(frozen);
    expect(changed.stay).toBe(pending.stay);
    expect(changed.stay.bag).toBe(25);
    expect(changed.book.revision).toBe(pending.book.revision + 1);
    expect(changed.book.commands).toEqual(pending.book.commands);
    expect(playlist(changed.book)).toEqual([first.stay.cards[0], second.stay.cards[1]]);
    expect(chooseTake(changed, 1, false)).toBe(changed);
    expect(chooseTake(changed, 6, true)).toBe(changed);
    const resume = (s: Session) => go(restore(JSON.stringify(s.book)), { type: "collect", action: "keep", again: true });
    expect(resume(changed).stay).toEqual(resume(pending).stay);
    const fresh = openStay(98, "repair", 2, changed.book);
    expect(playlist(fresh.book)).toEqual(playlist(changed.book));
    expect(fresh.stay.cards).toEqual([]);
  });

  it("uses exact-string CAS for take switches and never stores an unreadable revision", () => {
    const s = standard(23, standard(4).book), target = storage(s.book);
    vi.stubGlobal("localStorage", target);
    const switched = chooseTake(s, 0, false);
    saveSession(switched, s);
    expect(() => saveSession(go(s, next), s)).toThrow();
    expect(readSession()).toEqual(switched);
    const edge = { ...switched.book, revision: Number.MAX_SAFE_INTEGER - 1 };
    target.setItem(CHIME_SAVE, JSON.stringify(edge));
    const prior = readSession()!;
    expect(() => saveSession(chooseTake(prior, 0, true), prior)).toThrow();
    expect(readSession()).toEqual(prior);
  });

  it("rejects duplicate room, missing host, invalid print, unknown fields and duplicate take in another key order", () => {
    const { book } = garden(garden().book, 1);
    const entry = book.duets![0]!, old = entry.earlier, latest = book.collection[0]!;
    const reordered = { spin: latest.spin, room: latest.room, total: latest.total, topup: latest.topup };
    const bad = [
      null, {}, [entry, entry], [{ ...entry, useEarlier: 1 }], [{ ...entry, other: true }],
      [{ ...entry, earlier: latest }], [{ ...entry, earlier: reordered }],
      [{ ...entry, earlier: { ...old, future: true } }],
      [{ ...entry, earlier: { ...old, topup: 9 } }],
      [{ ...entry, earlier: { ...old, spin: { ...old.spin, grid: [] } } }]
    ];
    for (const duets of bad) expect(() => restore(JSON.stringify({ ...book, duets }))).toThrow();
    const orphan = openStay(33, "kitchen", 0, book);
    const lone = { ...orphan.book, collection: book.collection.slice(1), duets: [entry] };
    expect(() => restore(JSON.stringify(lone))).toThrow();
    // A real chosen earlier print is not a substitute for the replayable wallet card.
    expect(() => restore(JSON.stringify({ ...book, collection: playlist(book), duets: [] }))).toThrow();
  });

  it("retains the paid Royal pair after a new stay, never accepting a contradictory or unsupported pair", () => {
    const s = royal();
    expect(s.book.lastPair).toEqual(s.stay.royal);
    const fresh = openStay(4, "security", 0, s.book);
    expect(restore(JSON.stringify(fresh.book)).book.lastPair).toEqual(s.stay.royal);
    for (const lastPair of [[1], [2, 2], [1, 4], [1, 3], [1, 2, 3]])
      expect(() => restore(JSON.stringify({ ...s.book, lastPair }))).toThrow();
    expect(() => restore(JSON.stringify({ ...standard(4).book, lastPair: [1, 2] }))).toThrow();
  });

  it("preserves unmarked single-key c9 and selected c10 Royal duets byte-for-byte through both transfer formats", () => {
    const { rules: _rules, ...v1 } = openStay(4, "kitchen").book;
    const legacy = go(hold(go(hold(restore(JSON.stringify(v1))), skip)), pay(0));
    expect(legacy.stay.rules).toBe(9);
    expect(legacy.book).not.toHaveProperty("rules");
    expect(legacy.book).not.toHaveProperty("duets");
    expect(chooseTake(legacy, 0, true)).toBe(legacy);
    const modern = chooseTake(royal(royal(legacy.book).book, 1), 6, false);
    expect(modern.book.duets?.find(d => d.earlier.room === 6)?.useEarlier).toBe(false);
    for (const s of [legacy, modern]) {
      const source = storage(s.book), standalone = storage(), whole = storage();
      previewBackup(makeBackup(source), standalone).apply();
      previewDevice(exportDevice(source), true, whole).apply(["stay"]);
      for (const target of [standalone, whole]) {
        const raw = target.getItem(CHIME_SAVE)!;
        expect(raw).toBe(JSON.stringify(s.book));
        expect(restore(raw)).toEqual(s);
      }
    }
  });
});
