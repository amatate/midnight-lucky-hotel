/**
 * node scripts/chime-slot-audit.ts [seedsPerCore=32] [firstSeed=1]
 * JSONL: pooled counts, one row per room, then up to two replayable examples.
 * Replay in memory: example.commands.reduce(dispatch, openStay(example.seed, example.core)).
 * Slot and room indices are zero-based. Examples stop at the workshop BEFORE
 * the skipped install; the listed slot commands are alternatives, not a sequence.
 *
 * Same Standard-start "task" policy as chime-audit, fixed core, no requests,
 * no tuning, no redraw. First visits only (prior rooms may have been retried).
 * Count workshops, not players or permutations. Inspect skipped full workshops
 * only. Each part uses the UI's initial settings and exactly the previous three
 * paid slips with their original gestures, never a future draw. Positive does
 * not mean a better future build, a higher win rate or a player preference.
 * No core swaps, alternate modes, bench costs, phone UI or save IO tested here.
 */
import assert from "node:assert/strict";
import { run, statistics } from "./chime-audit.ts";
import type { Command, Stay } from "../src/chime/campaign.ts";
import type { Part } from "../src/chime/types.ts";

const { CORES, ROOMS, capacity, offers, step } = await import("../src/chime/campaign.ts");
const { partWarning, translateFor } = await import("../src/chime/copy.ts");
const { roundFit } = await import("../src/chime/feedback/round-fit.ts");
const { dispatch, openStay, restore } = await import("../src/chime/journal.ts");
const n = Number(process.argv[2] ?? 32), first = Number(process.argv[3] ?? 1);
if (process.argv.length > 4 || !Number.isSafeInteger(n) || n < 1 || n > 64 ||
    !Number.isSafeInteger(first) || first < 1 || first + n > 2 ** 32) {
  throw Error("Expected seedsPerCore (1..64), firstSeed (>=1), last seed <= 4294967295");
}

const t = translateFor(false);
function slots(s: Stay, part: Part) {
  return s.machine.parts.map((old, slot) => {
    const cmd: Command = { type: "install", part, slot };
    if (part === "rivet") cmd.rivetMode = s.machine.core === "security" ? "pin" : "loose";
    if (part === "lacquer") cmd.paint = s.machine.core === "kitchen" ? "dab" : "coat";
    const fitted = step(s, cmd);
    assert(fitted.phase === "ready" && fitted.machine.parts[slot] === part);
    const warning = fitted.machine.parts.some(p => !!partWarning(fitted.machine, p, t));
    const fit = roundFit(s, fitted.machine);
    // A zero-value event still counts as a trigger on both sides.
    const idle = s.spins.slice(-3).every(ticket => !ticket.effects.some(e => e.source === old));
    const fired = !!fit?.to.tickets.some(ticket => ticket.effects.some(e => e.source === part));
    const delta = fit ? fit.to.total - fit.from.total : null;
    return { cmd, old, warning, idle, fired, delta };
  });
}

function inspect(s: Stay) {
  let gain = false, idleGain = false;
  for (const part of offers(s)) {
    const rows = slots(s, part);
    // Baseline: first warning-free replacement, NOT the best retrospective score.
    const initial = rows.find(row => !row.warning);
    if (!initial) continue;
    const positive = rows.filter(row => !row.warning && row.delta !== null && row.delta > 0);
    if (positive.length) gain = true;
    const alternative = positive.find(row => row.idle && row.fired);
    if (!alternative) continue;
    idleGain = true;
    if (initial.delta !== null && initial.delta <= 0) {
      return { gain, idleGain, hidden: { part, initial: initial.cmd.slot, alternative: alternative.cmd.slot, rows } };
    }
  }
  return { gain, idleGain, hidden: null };
}

const counts = () => ({ visits: 0, full: 0, skippedFull: 0, gain: 0, idleGain: 0, hidden: 0 });
const all = counts(), byRoom = ROOMS.map(counts);
const examples = new Map<number, object>();
const stats = statistics();
for (const core of CORES) for (let seed = first; seed < first + n; seed++) {
  const commands: Command[] = [];
  run(seed, core, "task", 0, stats, { observe(s, cmd) {
    const visit = cmd.type === "install" && s.retry !== s.room && s.spins.length >= 3;
    const full = visit && s.machine.parts.length === capacity(s);
    const skippedFull = full && cmd.type === "install" && cmd.part === null;
    if (visit) {
      const result = skippedFull ? inspect(s) : null;
      for (const c of [all, byRoom[s.room]!]) {
        c.visits++;
        if (full) c.full++;
        if (skippedFull) c.skippedFull++;
        if (result?.gain) c.gain++;
        if (result?.idleGain) c.idleGain++;
        if (result?.hidden) c.hidden++;
      }
      if (result?.hidden && !examples.has(s.room)) {
        const session = commands.reduce(dispatch, openStay(seed, core));
        assert.deepEqual(session.stay, s);
        const restored = restore(JSON.stringify(session.book));
        assert.deepEqual(restored.stay, s);
        assert.deepEqual(inspect(restored.stay), result);
        examples.set(s.room, {
          type: "example", seed, core, room: s.room, name: ROOMS[s.room]!.zh,
          after: s.spins.length, commands: [...commands], ...result.hidden
        });
      }
    }
    commands.push(cmd);
  } });
}

const report = (row: object) => console.log(JSON.stringify(row));
report({ type: "pooled", policy: "task", entry: 0, seedsPerCore: n, firstSeed: first,
  cores: CORES, stays: CORES.length * n, ...all });
byRoom.forEach((c, room) => report({ type: "room", room, name: ROOMS[room]!.zh, ...c }));
const rooms = [...examples.keys()].sort((a, b) => a - b);
for (const room of new Set([rooms[0], rooms.at(-1)])) {
  if (room !== undefined) report(examples.get(room)!);
}
