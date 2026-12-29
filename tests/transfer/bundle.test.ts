import { describe, expect, it } from "vitest";
import { dispatch, openStay, restore } from "@/chime/journal";
import { makeRecipe } from "@/chime/lab/recipes";
import { cloneSetup } from "@/chime/lab/trial";
import { beginMachineSpin, createMachine, settleMachineSpin } from "@/classic/machines";
import { createRun } from "@/core/run";
import { emptyGuestbook } from "@/meta/guestbook";
import { RULES_VERSION, parseArchiveLibrary, type ArchiveLibrary } from "@/persistence/archives";
import { emptyStory } from "@/story/story-journal";
import { exportDevice, previewDevice } from "@/transfer/bundle";
import { PREFIX, SUFFIXES } from "@/transfer/keys";
import type { Store } from "@/transfer/transaction";
import { captureBlueprint } from "@/workshop/blueprints";
import { createLegacyRun } from "../fixtures/legacy-run";

const other = ["unrelated.settings", PREFIX + "unlisted", PREFIX + "classic.v2"];
function device(records: Record<string, string> = {}) {
  const data = new Map(Object.entries(records).map(([key, value]) => [PREFIX + key, value]));
  for (const key of other) data.set(key, "do not touch");
  const reads = new Set<string>();
  const writes: string[] = [];
  const store: Store = {
    getItem(key) { reads.add(key); return data.get(key) ?? null; },
    setItem(key, value) { writes.push(key); data.set(key, value); },
    removeItem(key) { writes.push(key); data.delete(key); }
  };
  return { data, store, reads, writes };
}
const send = (records: Record<string, string>) => exportDevice(device(records).store);

function library(seed: number, revision: number): ArchiveLibrary {
  const snapshot = createRun(seed, true);
  const at = "2026-12-19T12:00:00.000Z";
  return {
    format: "midnight-lucky-hotel.archive", version: 1, activeId: "night", revision,
    discovered: [], favoriteUpgrades: [], favoriteSeeds: [seed],
    runs: [{ id: "night", name: "夜班", createdAt: at, updatedAt: at, rulesVersion: RULES_VERSION,
      coverage: "complete", origin: "new", parentId: null, favorite: true, initialState: snapshot,
      snapshot, entries: [] }]
  };
}

const legacy: Record<string, unknown> = { ...createLegacyRun(12), schemaVersion: 1 };
for (const field of ["hotel", "blockStartBankroll", "freeAfterHoursLevel", "workshop", "blockReelAdditions", "spinHistory", "nextSpinOrdinal"]) delete legacy[field];
const hotel = library(84, 7);
const run = hotel.runs[0]!.snapshot;
const chapel = dispatch(openStay(4, "chapel"), { type: "pull" });
const vault = beginMachineSpin(createMachine("vault", 2957), 1234);
const mix = JSON.stringify({ music: 0, sfx: 0.85, muted: false });
const all = {
  "chime.stay.v1": JSON.stringify(chapel.book),
  "chime.story.v1": JSON.stringify({ version: 1, step: 1, positions: {}, choices: {}, completed: [], bookmark: null }),
  "chime.lab.v1": JSON.stringify({ version: 1, recipes: [makeRecipe("试机", cloneSetup(chapel.stay.machine, 77))] }),
  "archives.v1": JSON.stringify(hotel), "run.v2": JSON.stringify(run), "run.v1": JSON.stringify(legacy),
  "guestbook.v1": JSON.stringify(emptyGuestbook()), "story.v1": JSON.stringify(emptyStory()),
  "blueprints.v1": JSON.stringify({ version: 1, entries: [captureBlueprint(run, "样机")] }),
  "discovered-parts-v1": JSON.stringify(["triple-blessing"]),
  "classic.v1": JSON.stringify(createMachine("original", 8)),
  "classic.diamond.v1": JSON.stringify(createMachine("diamond", 37)),
  "classic.wheel.v1": JSON.stringify(createMachine("wheel", 16)),
  "classic.vault.v1": JSON.stringify(vault),
  "audio.v1": mix, muted: "0", language: "en", "reduce-flash": "1", "chime.lightweight":"1",
  "classic.coins-3d": "0", "classic.tutorial.v1": "seen"
};

describe("device backup through the real validators, preview, and storage transaction", () => {
  it("round-trips the 21 unique keys in 18 groups; never even reads unrelated keys", () => {
    const source = device(all), target = device();
    const file = exportDevice(source.store);
    const rows: [string, string][] = JSON.parse(file).records;
    expect(SUFFIXES).toHaveLength(21);
    expect([...SUFFIXES].sort()).toEqual(Object.keys(all).sort());
    expect(rows).toHaveLength(21);
    expect(Object.fromEntries(rows)).toEqual(all);
    const plan = previewDevice(file, false, target.store);
    expect(plan.rows).toHaveLength(18);
    expect(plan.rows.every(row => row.status === "add")).toBe(true);
    expect(source.writes).toEqual([]);
    expect(target.writes).toEqual([]);
    plan.apply(plan.rows.map(r => r.id));
    expect(target.data).toEqual(source.data);
    expect(exportDevice(target.store)).toBe(file);
    expect(previewDevice(file, true, target.store).rows.every(r => r.status === "keep")).toBe(true);
    for (const key of other) {
      expect(source.reads.has(key)).toBe(false);
      expect(target.reads.has(key)).toBe(false);
      expect(target.writes).not.toContain(key);
    }
  });

  it("shows branch and unbanked ticket details without changing the device payload",()=>{
    const pending=dispatch(openStay(1,"repair"),{type:"pull"});
    const target=device({"chime.stay.v1":JSON.stringify(dispatch(pending,{type:"collect",action:"keep"}).book)});
    const file=send({"chime.stay.v1":JSON.stringify(dispatch(pending,{type:"collect",action:2}).book)});
    const preview=previewDevice(file,true,target.store);
    expect(preview.rows[0]?.current).toMatch(/Repair.*Room total 15.*held.*Notch ready/);
    expect(preview.rows[0]?.file).toMatch(/Repair.*Room total 21.*nudged reel 3.*Notch used/);
    const pendingFile=send({"chime.stay.v1":JSON.stringify(pending.book)});
    expect(previewDevice(pendingFile,true,target.store).rows[0]?.file).toContain("Spin 1 pending");
    expect(target.writes).toEqual([]);
    preview.apply(["stay"]);
    expect(exportDevice(target.store)).toBe(file);
  });

  it("selectively replaces only the pending Vault cabinet and leaves settlement to the game", () => {
    const target = device({ language: "zh", "classic.vault.v1": JSON.stringify(createMachine("vault", 1)) });
    const plan = previewDevice(send(all), true, target.store);
    expect(plan.rows.find(r => r.id === "vault")).toMatchObject({
      status: "replace", file: expect.stringContaining("pending")
    });
    const expected = new Map(target.data);
    expected.set(PREFIX + "classic.vault.v1", JSON.stringify(vault));
    plan.apply(["vault"]);
    expect(target.data).toEqual(expected);
    const pending = JSON.parse(target.data.get(PREFIX + "classic.vault.v1")!);
    expect(pending.pending).toMatchObject({ ordinal: 1, at: 1234 });
    expect(settleMachineSpin(pending)).toEqual(settleMachineSpin(vault));
    expect(() => plan.apply(["language"])).toThrow(expect.objectContaining({ code: "stale" }));
  });

  it.each([9, 10])("keeps the exact c%d journal and its next charge rule", rules => {
    const raw = JSON.stringify({ ...chapel.book, rules: rules === 9 ? undefined : rules });
    const target = device();
    previewDevice(send({ "chime.stay.v1": raw }), false, target.store).apply(["stay"]);
    const saved = target.data.get(PREFIX + "chime.stay.v1")!;
    expect(saved).toBe(raw);
    const session = restore(saved);
    expect(session.stay.rules).toBe(rules);
    const next = dispatch(session, { type: "collect", action: "keep" });
    expect(next.stay.machine.omen).toBe(rules === 9 ? 0 : 1);
  });

  it("invalidates a confirmation if even an unselected local record changed", () => {
    const target = device({ language: "zh" });
    const plan = previewDevice(send({ language: "en" }), false, target.store);
    target.data.set(PREFIX + "chime.stay.v1", all["chime.stay.v1"]);
    expect(() => plan.apply(["language"])).toThrow(expect.objectContaining({ code: "stale" }));
    expect(target.writes).toEqual([]);
  });

  it("carries effective audio-only settings through an existing legacy mute override", () => {
    const target = device({ language: "zh", muted: "1", "audio.v1": mix });
    const plan = previewDevice(send({ "audio.v1": mix }), false, target.store);
    expect(plan.rows.find(r => r.id === "sound")?.status).toBe("replace");
    expect(plan.rows.find(r => r.id === "language")?.status).toBe("keep");
    plan.apply(["sound"]);
    expect(target.data).toEqual(device({ language: "zh", muted: "0", "audio.v1": mix }).data);
  });

  it("ignores revision-only changes; replacing an archive advances the local revision once", () => {
    const target = device({ "archives.v1": all["archives.v1"] });
    const preview = (remote: ArchiveLibrary) =>
      previewDevice(send({ "archives.v1": JSON.stringify(remote) }), false, target.store);
    const unchanged = preview({ ...hotel, revision: 400 });
    expect(unchanged.rows[0]?.status).toBe("keep");
    expect(() => unchanged.apply(["hotel"])).toThrow(expect.objectContaining({ code: "invalid" }));
    expect(target.writes).toEqual([]);
    const remote = library(17, 2);
    const next = preview(remote);
    expect(next.rows[0]?.status).toBe("replace");
    next.apply(["hotel"]);
    const imported = parseArchiveLibrary(target.data.get(PREFIX + "archives.v1")!);
    expect(imported).toEqual({ ...remote, revision: hotel.revision + 1 });
  });

  it("refuses a legacy checkpoint hidden behind a newer local storage format", () => {
    for (const [local, incoming] of [
      ["archives.v1", "run.v2"], ["archives.v1", "run.v1"], ["run.v2", "run.v1"]
    ] as const) {
      const target = device({ [local]: all[local] });
      const plan = previewDevice(send({ [incoming]: all[incoming] }), false, target.store);
      expect(plan.rows[0]).toMatchObject({ id: "hotel", status: "shadowed" });
      expect(() => plan.apply(["hotel"])).toThrow(expect.objectContaining({ code: "invalid" }));
      expect(target.writes).toEqual([]);
    }
  });

  it("rejects malformed or unsupported data before reading the target, even alongside valid choices", () => {
    const target = device();
    const good = JSON.parse(send({ language: "zh" }));
    const row = (key: string, value: unknown) => JSON.stringify({ ...good, records: [...good.records, [key, value]] });
    for (const raw of [
      "{", "null", JSON.stringify({ ...good, format: "other" }), JSON.stringify({ ...good, version: 2 }),
      JSON.stringify({ ...good, records: [] }), JSON.stringify({ ...good, unknown: true }),
      row("language", "en"), row("muted", true), row("classic.v2", "{}"), row("other", "data"),
      row("transfer.pending.v1", "{}"), row("chime.stay.v1", JSON.stringify({ ...chapel.book, rules: 11 })),
      row("classic.vault.v1", JSON.stringify({ ...vault, credits: 123 }))
    ]) expect(() => previewDevice(raw, false, target.store)).toThrow(expect.objectContaining({ issue: "invalid" }));
    expect(target.reads.size).toBe(0);
    expect(target.writes).toEqual([]);
  });

  it("does not normalize or replace a damaged local save or an interrupted transaction", () => {
    const file = send({ language: "en" });
    const target = device({ "run.v2": "{" });
    expect(() => exportDevice(target.store)).toThrow(expect.objectContaining({ issue: "local" }));
    expect(() => previewDevice(file, false, target.store)).toThrow(expect.objectContaining({ issue: "local" }));
    expect(target.writes).toEqual([]);
    const busy = device({ "transfer.pending.v1": "busy" });
    expect(() => previewDevice(file, false, busy.store)).toThrow(expect.objectContaining({ code: "rollback" }));
    expect(busy.writes).toEqual([]);
    expect(() => exportDevice(device().store)).toThrow(expect.objectContaining({ issue: "empty" }));
  });
});
