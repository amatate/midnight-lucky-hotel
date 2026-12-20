import { afterEach, describe, expect, it, vi } from "vitest";
import * as engine from "@/core/run";
import { emptyGuestbook } from "@/meta/guestbook";
import { RULES_VERSION, stateChanges, type ActionEntry, type ArchiveLibrary } from "@/persistence/archives";
import { emptyStory } from "@/story/story-journal";
import { validateOriginal } from "@/transfer/validateOriginal";
import { captureBlueprint } from "@/workshop/blueprints";
import { createLegacyRun } from "../fixtures/legacy-run";

const at = "2026-12-19T08:30:00.000Z";
const initialState = engine.createRun(123, true);
const entries: ActionEntry[] = [];
let snapshot = initialState;
for (const command of [{ type: "SELECT_SERVICE", serviceId: initialState.serviceCandidates[0] }, { type: "SPIN" }] as const) {
  const result = engine.dispatchCommand(snapshot, command);
  if (!result.ok) throw new Error("invalid fixture");
  entries.push({
    ordinal: entries.length + 1, at, actor: "player", command, ok: true, error: null,
    shift: snapshot.shift, afterHoursLevel: snapshot.afterHoursLevel, spin: snapshot.nextSpinOrdinal,
    events: result.events, changes: stateChanges(snapshot, result.state)
  });
  snapshot = result.state;
}
const run = {
  id: "pending", name: "待停轮", createdAt: at, updatedAt: at, rulesVersion: RULES_VERSION, coverage: "complete",
  origin: "new", parentId: null, favorite: true, initialState, snapshot, entries
} as const;
const library: ArchiveLibrary = {
  format: "midnight-lucky-hotel.archive", version: 1, revision: 3, activeId: run.id,
  runs: [run], discovered: [], favoriteUpgrades: [], favoriteSeeds: [123]
};
const legacy: Record<string, unknown> = { ...createLegacyRun(12), schemaVersion: 1 };
for (const field of ["hotel", "blockStartBankroll", "freeAfterHoursLevel", "workshop", "blockReelAdditions", "spinHistory", "nextSpinOrdinal"]) delete legacy[field];
const recipe = { ...captureBlueprint(initialState, "老机台"), rulesVersion: "rules-old-version" };
const originals = {
  "archives.v1": library,
  "run.v1": legacy,
  "run.v2": snapshot,
  "guestbook.v1": { ...emptyGuestbook(), roomCards: [0, 1] },
  "story.v1": emptyStory(),
  "blueprints.v1": { version: 1, entries: [recipe] }
};

afterEach(() => vi.restoreAllMocks());

describe("isolated transfer validation for the original hotel", () => {
  it("accepts all six records with no storage access, ID generation, migration writes or pending settlement", () => {
    const storage = (["getItem", "setItem", "removeItem", "clear"] as const).map(key => vi.spyOn(Storage.prototype, key));
    const uuid = vi.spyOn(crypto, "randomUUID");
    const dispatch = vi.spyOn(engine, "dispatchCommand");
    expect(snapshot.phase).toBe("SPINNING");
    for (const [suffix, value] of Object.entries(originals)) validateOriginal(suffix, JSON.stringify(value));
    expect(dispatch.mock.calls.map(([, cmd]) => cmd.type)).toEqual(["SELECT_SERVICE", "SPIN"]);
    for (const spy of [...storage, uuid]) expect(spy).not.toHaveBeenCalled();
  });

  it.each(Object.entries(originals))("rejects damaged and future data for %s", (suffix, value) => {
    const version = suffix.startsWith("run.") ? "schemaVersion" : "version";
    for (const raw of ["{", "null", JSON.stringify({ ...value, [version]: 99 }), JSON.stringify({ ...value, extra: true })]) {
      expect(() => validateOriginal(suffix, raw)).toThrow();
    }
  });

  it("keeps foreign fingerprints inspectable without replay, but enforces the schema on both checkpoints", () => {
    const dispatch = vi.spyOn(engine, "dispatchCommand");
    for (const rulesVersion of ["rules-old", "rules-74eda14ad8885eba", "legacy-before-hotel"]) {
      const foreign = { ...run, rulesVersion };
      validateOriginal("archives.v1", JSON.stringify({ ...library, runs: [foreign] }));
      for (const field of ["initialState", "snapshot"]) {
        const bad = { ...foreign, [field]: { ...snapshot, schemaVersion: 3 } };
        expect(() => validateOriginal("archives.v1", JSON.stringify({ ...library, runs: [bad] }))).toThrow();
      }
    }
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("rejects corrupt indexes, duplicates, unknown fields, tampered logs and mismatched same-rule snapshots", () => {
    for (const change of [
      { activeId: "missing" }, { revision: Number.MAX_SAFE_INTEGER }, { favoriteSeeds: [3, 3] },
      { runs: [run, run] }, { runs: [{ ...run, rulesVersion: "" }] }, { runs: [{ ...run, schemaVersion: 9 }] },
      { runs: [{ ...run, entries: [entries[0]] }] }, { runs: [{ ...run, snapshot: initialState }] }
    ]) expect(() => validateOriginal("archives.v1", JSON.stringify({ ...library, ...change }))).toThrow();
  });

  it("does not treat another key's payload, unparseable cards or duplicate recipes as valid", () => {
    for (const [suffix, data] of [
      ["run.v1", snapshot], ["run.v2", legacy], ["chime.story.v1", emptyStory()],
      ["midnight-lucky-hotel.story.v1", emptyStory()], ["guestbook.v1", { ...emptyGuestbook(), roomCards: [7] }],
      ["story.v1", { ...emptyStory(), stage: 12 }], ["blueprints.v1", { version: 1, entries: [recipe, recipe] }]
    ] as const) expect(() => validateOriginal(suffix, JSON.stringify(data))).toThrow();
  });
});
