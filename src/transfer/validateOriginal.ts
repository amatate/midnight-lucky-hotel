import { readGuestbook } from "@/meta/guestbook";
import { parseArchiveLibrary, RULES_VERSION, verifyArchive } from "@/persistence/archives";
import { hasShape, MAX_SNAPSHOT_BYTES } from "@/persistence/codec-shared";
import { migrateRunStateV1 } from "@/persistence/migrate-v1";
import { decodeRunStateV1 } from "@/persistence/schema-v1";
import { decodeRunStateV2 } from "@/persistence/schema-v2";
import { parseStory } from "@/story/story-journal";
import { readBlueprints } from "@/workshop/blueprints";
import { PREFIX } from "./keys";

const invalid = (): never => { throw new Error("invalid-original-save"); };

function validateLibrary(raw: string): void {
  const library = parseArchiveLibrary(raw);
  if (!hasShape(library, ["format", "version", "revision", "activeId", "runs", "discovered", "favoriteUpgrades", "favoriteSeeds"])
    || !Number.isSafeInteger(library.revision + 1)
    || [library.discovered, library.favoriteUpgrades, library.favoriteSeeds].some(ids => new Set<unknown>(ids).size !== ids.length)) invalid();

  for (const run of library.runs) {
    if (!hasShape(run, ["id", "name", "createdAt", "updatedAt", "rulesVersion", "coverage", "origin", "parentId", "favorite", "initialState", "snapshot", "entries"])
      || typeof run.origin !== "string" || typeof run.coverage !== "string"
      || !run.rulesVersion.trim() || /[\u0000-\u001f\u007f]/u.test(run.rulesVersion)) invalid();
    for (const entry of run.entries) {
      if (!hasShape(entry, ["ordinal", "at", "actor", "command", "ok", "error", "shift", "afterHoursLevel", "spin", "events", "changes"])
        || typeof entry.actor !== "string"
        || entry.error && (!hasShape(entry.error, ["code", "message"]) || typeof entry.error.code !== "string")) invalid();
    }
    // Fingerprints are opaque, not ordered schema versions. Retain foreign logs
    // as read-only originals; never replay them under a different paytable.
    if (run.rulesVersion === RULES_VERSION && !verifyArchive(run).startsWith("核验通过")) invalid();
  }
}

/** Validate the supplied bytes in isolation. Never open a game, write a mirror or advance a pending spin. */
export function validateOriginal(suffix: string, raw: string): void {
  if (typeof raw !== "string") invalid();
  const isolated = {
    getItem: (key: string) => key === PREFIX + suffix ? raw : invalid(),
    setItem: invalid
  };
  switch (suffix) {
    case "archives.v1":
      return validateLibrary(raw);
    case "run.v1": {
      if (raw.length > MAX_SNAPSHOT_BYTES) invalid();
      const legacy = decodeRunStateV1(JSON.parse(raw));
      // Check migration entirely in memory; the transfer still retains the exact v1 bytes.
      if (!legacy || !migrateRunStateV1(legacy)) invalid();
      return;
    }
    case "run.v2":
      if (raw.length > MAX_SNAPSHOT_BYTES || !decodeRunStateV2(JSON.parse(raw))) invalid();
      return;
    case "guestbook.v1":
      if (!hasShape(readGuestbook(isolated), ["version", "met", "lesson", "ledger", "played", "discovered", "rooms", "claimed"], ["roomCards"])) invalid();
      return;
    case "story.v1":
      parseStory(raw);
      return;
    case "blueprints.v1":
      if (readBlueprints(isolated).error !== null) invalid();
      return;
    default:
      invalid();
  }
}
