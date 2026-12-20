import { PREFIX, SUFFIXES } from "./keys";

export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type Change = { key: string; before: string | null; after: string };
type Code = "quota" | "stale" | "rollback" | "storage" | "invalid";

export class TransferError extends Error {
  readonly code: Code;
  constructor(code: Code) {
    super(code);
    this.name = "TransferError";
    this.code = code;
  }
}

export const pending = PREFIX + "transfer.pending.v1";
const allowed = new Set(SUFFIXES.map(s => PREFIX + s));
const limit = 4_000_000; // UTF-16 units, including JSON escaping. Actual quota can be much smaller.

function classify(e: unknown): TransferError {
  if (e instanceof TransferError) return e;
  const ex = e as { code?: number; name?: string; message?: string } | null;
  return new TransferError(ex?.code === 22 || ex?.code === 1014 || /quota/i.test(ex?.name + " " + ex?.message)
    ? "quota" : "storage");
}

// Copy only primitives: neither the caller nor a malformed journal can direct later writes.
function checked(input: unknown): Change[] {
  if (!Array.isArray(input) || input.length > allowed.size) throw new TransferError("invalid");
  const seen = new Set<string>();
  const out: Change[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object" || Object.keys(item).length !== 3) throw new TransferError("invalid");
    const { key, before, after } = item;
    if (!allowed.has(key) || key === pending || seen.has(key) || typeof after !== "string" ||
        !(before === null || typeof before === "string")) throw new TransferError("invalid");
    seen.add(key);
    out.push({ key, before, after });
  }
  return out;
}

// The cursor covers a prefix of attempted writes, including at most one in-flight key.
// Store both versions before touching the original. Removing this record commits the batch.
function encode(owner: string, changes: Change[], cursor: number): string {
  return JSON.stringify({ version: 1, owner, cursor, changes });
}

function decode(raw: string) {
  try {
    if (raw.length > limit) throw new TransferError("invalid");
    const { owner, changes, cursor } = JSON.parse(raw);
    const entries = checked(changes);
    if (typeof owner !== "string" || !/^[0-9a-f]{32}$/.test(owner) || entries.some(c => c.before === c.after) ||
        !Number.isSafeInteger(cursor) || cursor < 1 || cursor > entries.length ||
        encode(owner, entries, cursor) !== raw) throw new TransferError("invalid");
    return { owner, changes: entries, cursor };
  } catch {
    throw new TransferError("invalid");
  }
}

function expectMarker(storage: Store, raw: string | null) {
  if (storage.getItem(pending) !== raw) throw new TransferError("stale");
}

function clear(storage: Store, raw: string) {
  expectMarker(storage, raw);
  try {
    storage.removeItem(pending);
  } catch (e) {
    if (storage.getItem(pending) !== null) throw e;
  }
  const current = storage.getItem(pending);
  if (current === raw) throw new TransferError("storage");
  if (current !== null) throw new TransferError("stale");
}

// A different value belongs to somebody else. Leave it alone, but still undo our other writes.
// Shrink the cursor as we go so a later retry won't revisit already-restored keys.
function undo(storage: Store, raw: string, attempted?: number): void {
  const { owner, changes, cursor } = decode(raw);
  let conflict = false;
  try {
    for (let i = cursor; i > 0; i--) {
      const { key, before, after } = changes[i - 1]!;
      expectMarker(storage, raw);
      if (i <= (attempted ?? cursor)) {
        const current = storage.getItem(key);
        if (current === after) {
          if (before === null) storage.removeItem(key);
          else storage.setItem(key, before);
          const restored = storage.getItem(key);
          if (restored === after) throw new TransferError("rollback");
          if (restored !== before) conflict = true;
        } else if (current !== before) conflict = true;
      }
      if (i > 1) {
        const next = encode(owner, changes, i - 1);
        expectMarker(storage, raw);
        storage.setItem(pending, next);
        raw = next;
      }
    }
    clear(storage, raw);
  } catch {
    throw new TransferError("rollback");
  }
  if (conflict) throw new TransferError("stale");
}

export function recoverTransfer(storage: Store): void {
  try {
    const raw = storage.getItem(pending);
    if (raw !== null) undo(storage, raw);
  } catch (e) {
    throw classify(e);
  }
}

function commit(storage: Store, input: readonly Change[]): void {
  const snapshot = checked(input);
  const delta = (c: Change) => c.after.length - (c.before?.length ?? 0);
  // Free space first, release newly added values first when rolling back.
  const changes = snapshot.filter(c => c.before !== c.after).sort((a, b) => delta(a) - delta(b));
  const expected = new Map(snapshot.map(c => [c.key, c.before]));
  function verify(marker: string | null) {
    for (const [key, value] of expected) {
      if (storage.getItem(key) !== value) throw new TransferError("stale");
    }
    expectMarker(storage, marker);
  }
  verify(null);
  if (!changes.length) return;

  const owner = Array.from(crypto.getRandomValues(new Uint32Array(4)), x => x.toString(16).padStart(8, "0")).join("");
  if (changes.reduce((n, c) => n + c.after.length + (c.before?.length ?? 0), 0) > limit ||
      encode(owner, changes, changes.length).length > limit) throw new TransferError("quota");

  let marker: string | null = null;
  let intent: string | null = null;
  let attempted = 0;
  try {
    for (const { key, before, after } of changes) {
      intent = encode(owner, changes, attempted + 1);
      verify(marker);
      storage.setItem(pending, intent);
      if (storage.getItem(pending) === marker) throw new TransferError("storage");
      verify(intent);
      marker = intent;
      if (storage.getItem(key) !== before) throw new TransferError("stale");
      attempted++;
      storage.setItem(key, after);
      if (storage.getItem(key) === before) throw new TransferError("storage");
      expected.set(key, after);
      verify(marker);
    }
    clear(storage, marker!);
  } catch (e) {
    let current: string | null;
    try { current = storage.getItem(pending); } catch { throw new TransferError("rollback"); }
    if (current !== null && (current === marker || current === intent)) undo(storage, current, attempted);
    else if (current !== marker) throw new TransferError("stale");
    throw e;
  }
}

// Web Storage has no cross-process compare-and-swap. Recheck snapshots and ownership at
// every boundary, never claiming a foreign journal or treating the whole origin as ours.
export function commitTransfer(storage: Store, changes: readonly Change[]): void {
  try {
    commit(storage, changes);
  } catch (e) {
    throw classify(e);
  }
}
