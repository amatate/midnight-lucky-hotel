import { describe, expect, it } from "vitest";
import { ROOMS, type KeyCard } from "@/chime/campaign";
import { BAR_MS, durationMs, INTRO_MS, renderKeys } from "@/chime/keepsakes/melody";
import { score } from "@/chime/score";
import { newMachine, type Action, type Core } from "@/chime/types";
import { BASE_REELS } from "@/content/base-machine";
import type { StopSet } from "@/core/types";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";

function key(room: number, stops: StopSet, action: Action, core: Core = "kitchen"): KeyCard {
  const machine = newMachine(core, BASE_REELS);
  if (action === "chime") machine.omen = 2;
  const { grid, payout, lines, effects } = score(machine, stops, action, ROOMS[room]!.bet, false, null);
  return { room, spin: { action, ordinal: 1, grid, payout, lines, effects }, total: ROOMS[room]!.fee + payout, topup: 0 };
}

const sample = (ms: number) => Math.round(ms * SAMPLE_RATE / 1000);
const second = sample(INTRO_MS + BAR_MS);
const peak = (clip: Float32Array) => clip.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
const subtract = (a: Float32Array, b: Float32Array) => a.map((v, i) => v - b[i]!);
function answer(lower: KeyCard, upper: KeyCard) {
  const keys = [lower, upper];
  return subtract(renderKeys(keys, "bell", true), renderKeys(keys, "bell")).subarray(second);
}

describe("The upstairs reply", () => {
  const floor = key(0, [1,1,0], "keep");
  const matching = key(1, [0,0,1], 1);
  const other = key(1, [0,2,1], 1);

  it("leaves the intro, first bar and all non-duets sample-identical", () => {
    for (const keys of [[], [floor], [floor, matching], [floor, matching, key(2, [1,0,0], "keep")]]) {
      const standard = renderKeys(keys, "click");
      const off = renderKeys(keys, "click", false);
      const duet = renderKeys(keys, "click", true);
      expect(duet.length).toBe(Math.ceil(durationMs(keys.length) * SAMPLE_RATE / 1000));
      expect(standard.every((v, i) => v === off[i])).toBe(true);
      const fixed = keys.length === 2 ? second : standard.length;
      expect(standard.subarray(0, fixed).every((v, i) => v === duet[i])).toBe(true);
    }
  });

  it("answers all three reels with the actual lower print, even if it won nothing", () => {
    const miss = key(0, [0,1,0], "keep");
    expect(miss.spin.payout).toBe(0);
    expect(other.spin.payout).toBeGreaterThan(0);
    const quiet = answer(miss, other);
    const alternate = answer(key(0, [1,0,0], "keep"), other);
    const beat = sample(BAR_MS / 3);
    for (const i of [0,1,2]) {
      expect(peak(quiet.subarray(i * beat, (i + 1) * beat))).toBeGreaterThan(.015);
    }
    expect(peak(quiet)).toBeLessThan(.15);
    expect(peak(subtract(quiet, alternate))).toBeGreaterThan(.025);
  });

  it("rings briefly on the centre note only for the same final centre symbol", () => {
    // Both replies nudge the middle reel. Remove each unaltered lead and then
    // the common lower part: only the centre bell should remain above roundoff.
    expect(matching.spin.grid[1][1]).toBe(floor.spin.grid[1][1]);
    expect(other.spin.grid[1][1]).not.toBe(floor.spin.grid[1][1]);
    const ring = subtract(answer(floor, matching), answer(floor, other));
    const centre = sample(BAR_MS * 4 / 9);
    expect(peak(ring.subarray(0, centre))).toBeLessThan(1e-6);
    expect(peak(ring.subarray(centre, centre + sample(200)))).toBeGreaterThan(.1);
    expect(peak(ring.subarray(centre + sample(500)))).toBeLessThan(1e-6);
  });

  it("keeps headroom in both directions across all six room transitions", () => {
    for (let room = 0; room < ROOMS.length - 1; room++) {
      const pairs = [
        [key(room, [1,1,0], "keep", "repair"), key(room+1, [0,1,0], 2, "security")],
        [key(room, [7,1,0], "chime", "chapel"), key(room+1, [1,1,0], "keep")],
        [key(room, [1,1,0], "keep"), key(room+1, [7,1,0], "chime", "chapel")]
      ];
      for (const pair of pairs) {
        expect(pair.every(k => k.spin.payout > 0)).toBe(true);
        expect(peak(renderKeys(pair, "bell", true))).toBeLessThan(.95);
      }
    }
  });
});
