import { CHIME_SAVE, restore, type Session } from "../journal";
import { CHIME_STORY_KEY, nextChapter, parseChimeJournal } from "../story/journal";
import { STORAGE_LAB, parseShelf } from "../lab/recipes";
import { describeStay, type StaySummary } from "./stay-summary";
import { commitTransfer, pending, TransferError } from "@/transfer/transaction";

export const MAX_BACKUP_BYTES = 2_000_000;
const FORMAT = "midnight-lucky-hotel.chime";
const fields = ["stay", "story", "lab"] as const;
export type Field = typeof fields[number];
const keys = { stay: CHIME_SAVE, story: CHIME_STORY_KEY, lab: STORAGE_LAB };
type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Snapshot = Record<Field, string | null>;
export type Issue = "empty" | "size" | "invalid" | "local" | "stale" | "storage" | "partial";

export class BackupError extends Error {
  readonly issue: Issue;
  constructor(issue: Issue) { super(issue); this.issue = issue; }
}

export type Summary =
  | StaySummary
  | { type: "story"; completed: number; choices: number; next: readonly [string, string] | undefined }
  | { type: "lab"; recipes: number; names: string[] };

export interface RestorePreview {
  readonly rows: readonly {
    field: Field;
    current: Summary | null;
    incoming: Summary | null;
    changed: boolean;
  }[];
  readonly apply: () => void;
}

function read(storage: StoragePort): Snapshot {
  try {
    return {
      stay: storage.getItem(keys.stay), story: storage.getItem(keys.story), lab: storage.getItem(keys.lab)
    };
  } catch { throw new BackupError("storage"); }
}

function describe(field: Field, raw: string | null, issue: "local" | "invalid"): Summary | null {
  if (raw === null) return null;
  try {
    switch (field) {
      case "stay": return describeStay(restore(raw));
      case "story": {
        const journal = parseChimeJournal(raw);
        return { type: field, completed: journal.completed.length, choices: Object.keys(journal.choices).length,
          next: nextChapter(journal)?.title };
      }
      case "lab": {
        const list = parseShelf(raw);
        return { type: field, recipes: list.length, names: list.slice(0,2).map(recipe=>recipe.name) };
      }
    }
  } catch { throw new BackupError(issue); }
}

/** Portable data, not storage key names. Missing sections are explicit null
 * values: restoring another device must never erase unrelated local progress. */
export function makeBackup(storage: StoragePort = localStorage): string {
  return pack(read(storage));
}

function pack(raw: Snapshot): string {
  if (fields.every(f => raw[f] === null)) throw new BackupError("empty");
  const data: Record<string, unknown> = { format: FORMAT, version: 1, stay: null, story: null, lab: null };
  for (const f of fields) {
    describe(f,raw[f],"local");
    if (raw[f] !== null) data[f] = JSON.parse(raw[f]);
  }
  const text=JSON.stringify(data);
  if (new Blob([text]).size > MAX_BACKUP_BYTES) throw new BackupError("size");
  return text;
}

export type CompanionStatus = "included" | "empty" | "denied" | "invalid";

// Never read a stay from disk on the rescue path. In a conflict that record
// belongs to another tab; only this session has the uncommitted commands.
export function makeRescueBackup(session: Session) {
  const raw: Snapshot = { stay: JSON.stringify(session.book), story: null, lab: null };
  function companion(field: "story" | "lab"): CompanionStatus {
    let value: string | null;
    try { value = localStorage.getItem(keys[field]); }
    catch { return "denied"; } // Access to localStorage itself can throw.
    if (value === null) return "empty";
    try { describe(field, value, "local"); }
    catch { return "invalid"; }
    raw[field] = value;
    return "included";
  }
  const story = companion("story"), lab = companion("lab");
  return { text: pack(raw), story, lab };
}

function unpack(text: string): Snapshot {
  if (text.length > MAX_BACKUP_BYTES || new Blob([text]).size > MAX_BACKUP_BYTES) {
    throw new BackupError("size");
  }
  try {
    const data = JSON.parse(text);
    if (data?.format !== FORMAT || data.version !== 1 || Object.keys(data).length !== 5 ||
        !fields.every(f => Object.hasOwn(data,f)) || fields.every(f => data[f] === null)) {
      throw new BackupError("invalid");
    }
    const encode = (v: unknown) => v === null ? null : JSON.stringify(v);
    return { stay: encode(data.stay), story: encode(data.story), lab: encode(data.lab) };
  } catch { throw new BackupError("invalid"); }
}

// localStorage is atomic per key, not across keys. Check all expected values
// before each write, and restore in reverse only while our own values remain.
// This is intentionally not described as an atomic multi-tab transaction.
function write(storage: StoragePort, before: Snapshot, incoming: Snapshot) {
  const delta = (f:Field) => (incoming[f]?.length ?? 0) - (before[f]?.length ?? 0);
  const changed = fields.filter(f => incoming[f] !== null && incoming[f] !== before[f])
    .sort((a,b) => delta(a) - delta(b));
  const expected = {...before};
  const written:Field[] = [];
  function verify() {
    const actual = read(storage);
    if (fields.some(f => expected[f] !== actual[f])) throw new BackupError("stale");
  }
  try {
    for (const f of changed) {
      verify();
      storage.setItem(keys[f], incoming[f]!);
      written.push(f);
      expected[f] = incoming[f];
    }
    verify();
  } catch (error) {
    let partial = false;
    for (const f of written.reverse()) {
      try {
        const current = storage.getItem(keys[f]);
        if (current === before[f]) continue;
        if (current !== incoming[f]) { partial = true; continue; }
        if (before[f] === null) storage.removeItem(keys[f]);
        else storage.setItem(keys[f],before[f]);
        if (storage.getItem(keys[f]) !== before[f]) partial = true;
      } catch { partial = true; }
    }
    if (partial) throw new BackupError("partial");
    throw error instanceof BackupError ? error : new BackupError("storage");
  }
}

export function previewBackup(text: string, storage: StoragePort = localStorage): RestorePreview {
  const incoming = unpack(text);
  const before = read(storage);
  const rows = fields.map(field => ({
    field,
    incoming: describe(field,incoming[field],"invalid"),
    current: describe(field,before[field],"local"),
    changed: incoming[field] !== null && before[field] !== incoming[field]
  }));
  // Only the summaries leave this closure; UI edits cannot alter the write set.
  return { rows, apply: () => write(storage,before,incoming) };
}

// Recovery is an explicit opt-in, not a relaxation of the normal file reader.
// Only *local* sections may be unreadable. Never replay an unchecked file,
// and never substitute an empty session for bytes we couldn't interpret.
function inspectLocal(before: Snapshot) {
  const unreadable: Field[] = [];
  const valid = {...before};
  const summaries: Record<Field,Summary|null> = {stay:null,story:null,lab:null};
  for (const f of fields) {
    try { summaries[f] = describe(f,before[f],"local"); }
    catch (error) {
      if (!(error instanceof BackupError) || error.issue !== "local") throw error;
      unreadable.push(f);
      valid[f] = null;
    }
  }
  return {
    unreadable, summaries,
    // Raw strings, including whitespace and malformed JSON, are for support.
    // Distinct format: this file can never be imported as a verified backup.
    raw: JSON.stringify({format:FORMAT+".raw",version:1,records:before}),
    portable: () => pack(valid)
  };
}

export function inspectChime(storage: StoragePort = localStorage) {
  if (storage.getItem(pending)!==null) throw new BackupError("partial");
  return inspectLocal(read(storage));
}

export function planRecovery(text:string,storage:StoragePort=localStorage) {
  const incoming=unpack(text);
  if (storage.getItem(pending)!==null) throw new BackupError("partial");
  const before=read(storage);
  const local=inspectLocal(before);
  const rows=fields.map(field=>({
    field, incoming:describe(field,incoming[field],"invalid"),
    current:local.summaries[field], unreadable:local.unreadable.includes(field),
    changed:incoming[field]!==null && incoming[field]!==before[field]
  }));
  const allowed=new Set(rows.filter(row=>row.changed).map(row=>row.field));
  function apply(chosen:readonly Field[],copyKept:boolean) {
    const selected=new Set(chosen);
    if (!selected.size || selected.size!==chosen.length || chosen.some(f=>!allowed.has(f))) {
      throw new BackupError("invalid");
    }
    if (!copyKept && chosen.some(f=>before[f]!==null)) throw new BackupError("local");
    const current=read(storage);
    if(fields.some(f=>current[f]!==before[f]))throw new BackupError("stale");
    // The same journal as full-device transfer protects interrupted writes
    // across reloads. Keep selected *values* in this closure, not UI state.
    try {
      commitTransfer(storage,chosen.map(f=>({key:keys[f],before:before[f],after:incoming[f]!})));
    } catch (error) {
      if (error instanceof TransferError) {
        if(error.code==="stale")throw new BackupError("stale");
        if(error.code==="rollback")throw new BackupError("partial");
      }
      throw new BackupError("storage");
    }
  }
  return {local,rows,apply};
}
