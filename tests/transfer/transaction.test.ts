import { describe, expect, it } from "vitest";
import { PREFIX } from "@/transfer/keys";
import { commitTransfer, recoverTransfer, TransferError, type Change, type Store } from "@/transfer/transaction";

const marker = PREFIX + "transfer.pending.v1";
const a = PREFIX + "run.v2", b = PREFIX + "muted", c = PREFIX + "language";
const keep = PREFIX + "story.v1";
const original = new Map([[a, "old data"], [b, ""], [keep, "untouched"], ["foreign", "app"]]);
const changes: Change[] = [
  { key: c, before: null, after: "en" },
  { key: b, before: "", after: "0" },
  { key: a, before: "old data", after: "new" },
  { key: keep, before: "untouched", after: "untouched" }
];

function memory(initial = original) {
  const data = new Map(initial);
  const history: Map<string,string>[] = [];
  const log: [string, string | null][] = [];
  const write = (key: string, value: string | null) => {
    if (value === null) data.delete(key);
    else data.set(key, value);
    log.push([key, value]);
    history.push(new Map(data));
  };
  const store: Store = {
    getItem: key => data.get(key) ?? null,
    setItem: write,
    removeItem: key => write(key, null)
  };
  return { store, data, history, log };
}

function fails(action: () => void, code: TransferError["code"]) {
  try { action(); }
  catch (e) {
    expect(e).toBeInstanceOf(TransferError);
    expect(e).toMatchObject({ code });
    return;
  }
  throw new Error("operation unexpectedly succeeded");
}

function committed() {
  const m = memory();
  commitTransfer(m.store, changes);
  return m;
}

describe("synchronous save transfer", () => {
  it("commits exact strings, skips unchanged entries and never clears unrelated keys", () => {
    const m = committed();
    expect(m.data).toEqual(new Map([...original, [a, "new"], [b, "0"], [c, "en"]]));
    expect(m.log.filter(([key]) => key !== marker)).toEqual([[a, "new"], [b, "0"], [c, "en"]]);
    expect(m.log.at(-1)).toEqual([marker, null]);
    const done = memory(m.data);
    recoverTransfer(done.store);
    commitTransfer(done.store, []);
    commitTransfer(done.store, [changes[3]!]);
    expect(done.log).toEqual([]);
  });

  it("restores every possible interruption immediately before/after each data write", () => {
    const journaled = committed().history.slice(0, -1);
    expect(journaled).toHaveLength(6);
    for (const snap of journaled) {
      const m = memory(snap);
      recoverTransfer(m.store);
      expect(m.data).toEqual(original);
      const writes = m.log.length;
      recoverTransfer(m.store);
      expect(m.log.length).toBe(writes);
    }
  });

  it("blocks quota failure before writes and rolls back a partial write in reverse order", () => {
    for (const trouble of [marker, c]) {
      const m = memory();
      const set = m.store.setItem;
      m.store.setItem = (key, value) => {
        if (key === trouble) throw new DOMException("full", "QuotaExceededError");
        set(key, value);
      };
      fails(() => commitTransfer(m.store, changes), "quota");
      expect(m.data).toEqual(original);
      expect(m.log.filter(([key]) => key !== marker)).toEqual(trouble === marker ? [] :
        [[a, "new"], [b, "0"], [b, ""], [a, "old data"]]);
    }
    const m = memory();
    fails(() => commitTransfer(m.store, [{ key: c, before: null, after: "x".repeat(4_000_001) }]), "quota");
    expect(m.log).toEqual([]);
  });

  it("detects silent refusal and preserves a concurrent update even to a guarded no-op", () => {
    for (const trouble of [marker, b, keep]) {
      const m = memory();
      const set = m.store.setItem;
      m.store.setItem = (key, value) => {
        if (key === trouble) return;
        set(key, value);
        if (key === b && trouble === keep) m.data.set(keep, "newer");
      };
      fails(() => commitTransfer(m.store, changes), trouble === keep ? "stale" : "storage");
      expect(m.data).toEqual(trouble === keep ? new Map([...original, [keep, "newer"]]) : original);
    }
  });

  it("rejects stale confirmations, including absent-vs-empty, before any changes", () => {
    const m = memory();
    m.data.set(c, "");
    fails(() => commitTransfer(m.store, changes), "stale");
    expect(m.log).toEqual([]);
  });

  it("doesn't claim a concurrent write between intent and actual write", () => {
    const m = memory();
    const set = m.store.setItem;
    m.store.setItem = (key, value) => {
      set(key, value);
      if (key === marker && JSON.parse(value).cursor === 2) m.data.set(b, "0");
    };
    fails(() => commitTransfer(m.store, changes), "stale");
    expect(m.data).toEqual(new Map([...original, [b, "0"]]));
  });

  it("won't overwrite an existing or replacement journal", () => {
    const m = memory();
    const set = m.store.setItem;
    m.store.setItem = (key, value) => {
      set(key, value);
      if (key === marker) m.data.set(marker, "other");
    };
    fails(() => commitTransfer(m.store, changes), "stale");
    fails(() => commitTransfer(m.store, changes), "stale");
    expect(m.data).toEqual(new Map([...original, [marker, "other"]]));
    expect(m.log).toHaveLength(1);
  });

  it("retries when rollback itself is interrupted without revisiting completed restorations", () => {
    const m = memory();
    const set = m.store.setItem;
    m.store.setItem = (key, value) => {
      if (key === a && value === "old data") throw new Error("blocked restore");
      set(key, value);
    };
    m.store.removeItem = key => {
      if (key === marker) throw new Error("cannot finish");
      m.data.delete(key);
    };
    fails(() => commitTransfer(m.store, changes), "rollback");
    expect(m.data.has(marker)).toBe(true);
    expect(m.data.get(b)).toBe("");
    expect(m.data.has(c)).toBe(false);
    fails(() => recoverTransfer(m.store), "rollback");
    const retry = memory(m.data);
    retry.data.set(b, "0");
    recoverTransfer(retry.store);
    expect(retry.data).toEqual(new Map([...original, [b, "0"]]));
  });

  it("preserves third-party replacements, removals and untouched future values during recovery", () => {
    const { history } = committed();
    const m = memory(history[3]!); // a,b attempted, c not yet attempted
    m.data.set(a, "other");
    m.data.delete(b);
    m.data.set(c, "en");
    fails(() => recoverTransfer(m.store), "stale");
    expect(m.data.has(marker)).toBe(false);
    expect(m.data.has(b)).toBe(false);
    expect(m.data.get(a)).toBe("other");
    expect(m.data.get(c)).toBe("en");
    const next = memory(history.at(-2)!);
    next.data.set(c, "zh");
    fails(() => recoverTransfer(next.store), "stale");
    expect(next.data).toEqual(new Map([...original, [c, "zh"]]));
  });

  it("rejects unknown, duplicate and reserved keys and untrusted value types", () => {
    const m = memory();
    const item = changes[0]!;
    for (const bad of [
      [item, item], [{ ...item, key: marker }], [{ ...item, key: PREFIX + "unknown" }],
      [{ ...item, key: "foreign" }], [{ ...item, after: null }], [{ ...item, before: 2 }]
    ]) fails(() => commitTransfer(m.store, bad as Change[]), "invalid");
    expect(m.log).toEqual([]);
  });

  it("never acts on corrupt, future or forged journals", () => {
    const snap = committed().history[1]!;
    const j = JSON.parse(snap.get(marker)!);
    const row = j.changes[0];
    for (const raw of [
      "{", "{}", JSON.stringify({ ...j, version: 2 }), JSON.stringify({ ...j, cursor: 4 }),
      JSON.stringify({ ...j, cursor: 0 }), JSON.stringify({ ...j, changes: [row, row] }),
      JSON.stringify({ ...j, changes: [{ key: "foreign", before: null, after: "app" }] }),
      JSON.stringify({ ...j, changes: [{ ...row, before: 0 }] })
    ]) {
      const m = memory(snap);
      m.data.set(marker, raw);
      fails(() => recoverTransfer(m.store), "invalid");
      expect(m.log).toEqual([]);
      expect(m.data.get(marker)).toBe(raw);
    }
  });
});
