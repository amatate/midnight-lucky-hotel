import { afterEach, describe, expect, it, vi } from "vitest";
import { CHIME_SAVE, chooseTake, dispatch, openStay, readSession, restore, saveSession,
  type Book, type Session } from "@/chime/journal";
import type { Command } from "@/chime/campaign";

const two = ["bottom", "diagonal-down"];
const three = ["top", "bottom", "diagonal-up"];
const four = ["top", "middle", "bottom", "diagonal-up"];
const five = ["top", "middle", "bottom", "diagonal-down", "diagonal-up"];
const pay = { type: "pay", index: 0 } as const;
const reload = (s: Session) => restore(JSON.stringify(s.book));

function go(s: Session, c: Command) {
  const next = dispatch(s, c);
  if (next === s) throw Error("Fixture rejected: " + c.type);
  return next;
}
function bill(s: Session, nudgeSecond = false) {
  for (let i = 0; i < 6; i++) {
    if (s.stay.phase === "rest") s = go(s, { type: "install", part: null });
    s = go(go(s, { type: "pull" }), { type: "collect", action: nudgeSecond && i === 1 ? 2 : "keep" });
  }
  return s;
}
function panorama(seed: number, previous?: Book, nudgeSecond = false) {
  return go(bill(openStay(seed, "kitchen", 2, previous), nudgeSecond), pay);
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("Panorama post · payment history, separate from the chosen ticket", () => {
  it("only prints on payment; a blank selected ticket still carries the whole skyline", () => {
    const pending = bill(openStay(26, "kitchen", 2));
    expect(pending.book).not.toHaveProperty("post");
    const paid = go(pending, pay);
    expect(dispatch(paid, pay)).toBe(paid);
    expect(paid.book.post).toEqual({ latest: two });
    expect(paid.book.collection[0]!.spin.lines).toHaveLength(0);
    expect(Object.keys(paid.book.collection[0]!).sort()).toEqual(["room", "spin", "topup", "total"]);
    const onward = go(paid, { type: "next" });
    expect(reload(onward)).toEqual(onward);
    const standard = go(bill(openStay(4, "kitchen", 0, onward.book)), pay);
    expect(reload(standard).book.post).toEqual(paid.book.post);
  });

  it("excludes the failed attempt and preserves the old post until the retry is paid", () => {
    const prior = panorama(26);
    const failed = bill(openStay(3, "kitchen", 2, prior.book));
    expect(dispatch(failed, pay)).toBe(failed);
    expect(failed.stay.spins.some(t => t.lines.some(l => l.lineId === "bottom"))).toBe(true);
    const retry = bill(reload(go(failed, { type: "retry" })));
    expect(retry.book.post).toEqual(prior.book.post);
    const paid = go(retry, pay);
    expect(reload(paid).book.post).toEqual({
      latest: ["top", "middle", "diagonal-down", "diagonal-up"], earlier: two
    });
  });

  it("tracks the actual retained side, even on identical prints with different skylines", () => {
    const a = panorama(13);
    const b = panorama(23, a.book);
    expect(b.book.post).toEqual({ latest: three, earlier: five });
    // #13's same first ticket, same total (318), but one fewer line when
    // the second ticket uses its notch. Reprinting the selected A retains B.
    const c = panorama(13, reload(b).book, true);
    expect(c.book.collection).toEqual(a.book.collection);
    expect(c.book.duets).toEqual([{ earlier: b.book.collection[0], useEarlier: false }]);
    expect(reload(c).book.post).toEqual({ latest: four, earlier: three });
    // Reprinting the latest side keeps the earlier recording intact.
    const reverted = panorama(13, c.book);
    expect(reload(reverted).book.post).toEqual({ latest: five, earlier: three });
    for (const side of [true, false]) {
      const chosen = chooseTake(c, 2, side);
      expect(chosen.book.post).toBe(c.book.post);
      const d = panorama(26, chosen.book);
      expect(reload(d).book.post).toEqual({ latest: two, earlier: side ? three : four });
    }
  });

  it.each([9, 10])("preserves an unannotated c%i book byte-for-byte and never invents an earlier skyline", rules => {
    const { post: _post, rules: _rules, ...old } = panorama(13).book;
    const raw = JSON.stringify(rules === 9 ? old : { ...old, rules });
    const legacy = restore(raw);
    expect(legacy.stay.rules).toBe(rules);
    expect(JSON.stringify(legacy.book)).toBe(raw);
    const newer = panorama(23, legacy.book);
    expect(newer.book.duets?.[0]?.useEarlier).toBe(true);
    expect(reload(newer).book.post).toEqual({ latest: three });
    expect(panorama(26, newer.book).book.post).toEqual({ latest: two });
    expect(panorama(26, chooseTake(newer, 2, false).book).book.post).toEqual({ latest: two, earlier: three });
  });

  it("round-trips both sides under the original key and rejects stale writes", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, raw: string) => values.set(k, raw)
    });
    const s = panorama(13, panorama(26).book);
    saveSession(s, null);
    const changed = chooseTake(readSession()!, 2, false);
    saveSession(changed, s);
    expect(() => saveSession(go(s, { type: "next" }), s)).toThrow("another tab");
    expect([...values.keys()]).toEqual([CHIME_SAVE]);
    expect(readSession()).toEqual(changed);
  });

  it("rejects bad positions, wrong ordering, missing cards, mismatched prints and replay drift", () => {
    const single = panorama(13);
    const both = panorama(23, single.book);
    const historical = openStay(4, "chapel", 0, both.book).book;
    function reject(book: Book, post: unknown) {
      expect(() => restore(JSON.stringify({ ...book, post }))).toThrow();
    }
    for (const post of [null, {}, [], { earlier: five }, { latest: three, future: 0 }]) reject(historical, post);
    for (const ids of [null, "top", [], ["bottom"], ["bottom", "bottom"], ["bottom", "bad"],
      ["bottom", "top"], [...five, "top"], ["top", "middle"]]) {
      reject(historical, { latest: ids });
      reject(historical, { latest: three, earlier: ids });
    }
    reject(historical, { latest: two }); // omits printed ↗
    reject(openStay(12, "repair").book, { latest: five });
    reject(single.book, { latest: five, earlier: two });
    // Covers the printed bottom line, but not the real six-ticket history.
    reject(single.book, { latest: two });
    reject(go(single, { type: "next" }).book, { latest: two });
  });
});
