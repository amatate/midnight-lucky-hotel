import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dispatchCommand } from "@/core/run";
import {
  ARCHIVE_KEY, activeRecord, backupSession, exportArchive, importArchive, initializeLibrary,
  openArchiveSession, parseArchiveLibrary, persistSession, readLibrary, recordAction,
  startArchivedRun, writeLibrary, type ArchiveSession
} from "@/persistence/archives";
import { RUN_STORAGE_KEY } from "@/persistence/storage";
import { pending, recoverTransfer } from "@/transfer/transaction";

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); }
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

function session() {
  const saved = startArchivedRun(initializeLibrary(), 6);
  return openArchiveSession(activeRecord(saved)!.snapshot);
}

function select(s: ArchiveSession) {
  const before = s.record.snapshot;
  const cmd = { type: "SELECT_SERVICE", serviceId: before.serviceCandidates[0] } as const;
  recordAction(s, before, cmd, dispatchCommand(before, cmd));
}

describe("archive source guards", () => {
  it("rejects another page's different bytes at the same revision, even after another read", () => {
    const s = session();
    const mirror = localStorage.getItem(RUN_STORAGE_KEY);
    const other = JSON.stringify({ ...s.library, favoriteSeeds: [77] });
    localStorage.setItem(ARCHIVE_KEY, other);
    const refreshed = readLibrary();
    expect(refreshed.revision).toBe(s.library.revision);
    select(s);
    expect(s.warning).not.toBeNull();
    expect(s.record.entries).toHaveLength(1);
    expect(JSON.parse(exportArchive(s.record)).run.entries).toHaveLength(1);
    expect(localStorage.getItem(ARCHIVE_KEY)).toBe(other);
    expect(localStorage.getItem(RUN_STORAGE_KEY)).toBe(mirror);
  });

  it("cannot resurrect a removed archive or replace an externally created revision-zero library", () => {
    const s = session();
    localStorage.removeItem(ARCHIVE_KEY);
    backupSession(s, "保留在本页");
    expect(s.warning).not.toBeNull();
    expect(localStorage.getItem(ARCHIVE_KEY)).toBeNull();
    localStorage.removeItem(RUN_STORAGE_KEY);
    const fresh = readLibrary();
    const other = JSON.stringify({ ...fresh, favoriteSeeds: [31] });
    localStorage.setItem(ARCHIVE_KEY, other);
    expect(() => writeLibrary(fresh)).toThrow();
    expect(localStorage.getItem(ARCHIVE_KEY)).toBe(other);
  });

  it("does not trust a forged revision, including on a source-bound object", () => {
    const s = session();
    const original = localStorage.getItem(ARCHIVE_KEY);
    const forged = { ...s.library, revision: s.library.revision + 1 };
    expect(() => writeLibrary(forged, s.library)).toThrow();
    Object.assign(s.library, { revision: forged.revision });
    expect(() => writeLibrary(s.library)).toThrow();
    expect(localStorage.getItem(ARCHIVE_KEY)).toBe(original);
  });

  it("blocks an interrupted device restore even before the first data write, then retries once", () => {
    const s = session();
    const before = localStorage.getItem(ARCHIVE_KEY)!;
    const mirror = localStorage.getItem(RUN_STORAGE_KEY);
    const journal = JSON.stringify({
      version: 1, owner: "a".repeat(32), cursor: 1,
      changes: [{ key: ARCHIVE_KEY, before, after: JSON.stringify({ ...s.library, revision: 500 }) }]
    });
    localStorage.setItem(pending, journal);
    select(s);
    expect(s.warning).not.toBeNull();
    expect(localStorage.getItem(ARCHIVE_KEY)).toBe(before);
    expect(localStorage.getItem(RUN_STORAGE_KEY)).toBe(mirror);
    expect(localStorage.getItem(pending)).toBe(journal);
    recoverTransfer(localStorage);
    persistSession(s);
    expect(s.warning).toBeNull();
    expect(activeRecord(readLibrary())?.entries).toHaveLength(1);
    expect(activeRecord(readLibrary())?.snapshot).toEqual(s.record.snapshot);
    backupSession(s, "恢复后");
    expect(s.warning).toBeNull();
    expect(readLibrary().runs).toHaveLength(2);
  });

  it("retains source evidence across import and front desk edits; detached writes still validate disk", () => {
    const s = session();
    const file = exportArchive(s.record);
    const other = JSON.stringify({ ...s.library, favoriteSeeds: [123] });
    localStorage.setItem(ARCHIVE_KEY, other);
    expect(() => importArchive(s.library, file)).toThrow();
    expect(() => writeLibrary({ ...s.library, favoriteSeeds: [77] }, s.library)).toThrow();
    expect(localStorage.getItem(ARCHIVE_KEY)).toBe(other);
    const fresh = importArchive(readLibrary(), file);
    expect(fresh.runs).toHaveLength(2);
    const malformed = JSON.stringify({ ...fresh, activeId: "not-a-real-run" });
    localStorage.setItem(ARCHIVE_KEY, malformed);
    expect(() => writeLibrary({ ...fresh })).toThrow();
    expect(localStorage.getItem(ARCHIVE_KEY)).toBe(malformed);
  });

  it("does not advance the baseline or mirror after an ignored write", () => {
    const s = session();
    const before = localStorage.getItem(ARCHIVE_KEY);
    const mirror = localStorage.getItem(RUN_STORAGE_KEY);
    const ignored = vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {});
    try {
      select(s);
      expect(s.warning).not.toBeNull();
      expect(localStorage.getItem(ARCHIVE_KEY)).toBe(before);
      expect(localStorage.getItem(RUN_STORAGE_KEY)).toBe(mirror);
    } finally {
      ignored.mockRestore();
    }
    persistSession(s);
    expect(s.warning).toBeNull();
    expect(activeRecord(readLibrary())?.entries).toHaveLength(1);
  });
});

describe("cold archive decoder", () => {
  it("rejects literal and Unicode-escaped reserved fields at depth, not ordinary text values", () => {
    const s = session();
    const valid = JSON.stringify({ ...s.library, runs: [{ ...s.record, name: "constructor" }] });
    expect(activeRecord(parseArchiveLibrary(valid))?.name).toBe("constructor");
    for (const key of ["__proto__", "constructor", "prototype", "\\u005f_proto__", "constr\\u0075ctor", "proto\\u0074ype"]) {
      const raw = '{"extra":{"' + key + '" \n :1},' + valid.slice(1);
      localStorage.setItem(ARCHIVE_KEY, raw);
      expect(() => parseArchiveLibrary(raw)).toThrow();
      expect(() => readLibrary()).toThrow();
      expect(localStorage.getItem(ARCHIVE_KEY)).toBe(raw);
    }
  });
});
