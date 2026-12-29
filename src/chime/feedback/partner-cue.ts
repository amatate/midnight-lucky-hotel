import { playMechanicalBed } from "@/presentation/audio";
import { getAudioSettings } from "@/presentation/audio-settings";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import type { Core } from "../types";

// The hotel pays out on the downbeat. Answer *after* the last tally (472 ms)
// and finish all three attacks before the first reel brake of a chained spin.
// The brass stamp reads the same score: offset in ms, then MIDI pitch.
export const partnerMotifs = {
  kitchen:  [[480, 67], [605, 71], [730, 74]], // spoon on three glasses
  security: [[480, 74], [667, 67], [760, 67]], // a challenge and two quick taps
  repair:   [[480, 67], [556, 74], [655, 71]], // ratchet, spark, silver ring
  chapel:   [[480, 74], [605, 71], [793, 67]], // a falling vocal cadence
} as const satisfies Record<Core, readonly (readonly [number, number])[]>;

// Partial ratio, relative level, attack (ms), decay (ms). Separate the
// characters by their materials as well as their rhythms, even on mono.
const timbres = {
  kitchen:  [[1, .14, 2, 230], [2.74, .034, 1, 90], [4.1, .017, 1, 55]],
  security: [[.5, .15, 3, 170], [1, .09, 1, 100], [2.3, .043, 1, 63]],
  repair:   [[1, .12, 2, 290], [3.08, .034, 1, 160], [4.7, .022, 1, 65]],
  chapel:   [[1, .115, 24, 355], [1.009, .05, 29, 338], [.5, .07, 35, 355]],
} as const;
const cache = new Map<Core, Float32Array<ArrayBuffer>>();
const samples = (ms:number) => Math.round(ms * SAMPLE_RATE / 1000);

function motif(core:Core) {
  const cached = cache.get(core);
  if (cached) return cached;
  const mix = new Float32Array(samples(1150));
  for (const [ms, midi] of partnerMotifs[core]) {
    const start = samples(ms);
    const step = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) / SAMPLE_RATE;
    for (const [ratio, level, attack, duration] of timbres[core]) {
      const rise = samples(attack), count = samples(duration);
      for (let i = 0; i < count; i++) {
        const envelope = Math.min(1, i / rise, (count - i) / 96) * Math.exp(-4 * i / count);
        mix[start + i]! += level * Math.sin(i * step * ratio) * envelope;
      }
    }
  }
  for (let i = samples(partnerMotifs[core][0][0]); i < mix.length; i++) {
    mix[i] = .18 * Math.tanh(mix[i]! / .18);
  }
  cache.set(core, mix);
  return mix;
}

/** Called once by collect, after the ordinary prize unlocked the effects bus.
 * One stoppable buffer; no timers to fire after the guest leaves the page. */
export function playPartnerEncore(core:Core): () => void {
  const { muted, sfx } = getAudioSettings();
  if (muted || !sfx || typeof document === "undefined" || document.hidden) return () => {};
  return playMechanicalBed(motif(core));
}

// At the desk there's no payout to wait for. Start immediately, with each
// signature on a fresh beat of the lobby's 80 BPM waltz.
export const albumDuration = (count:number) => count * 750;
export function playPartnerAlbum(cores:readonly Core[]): () => void {
  const { muted, sfx } = getAudioSettings();
  if (!cores.length || muted || !sfx || typeof document === "undefined" || document.hidden) return () => {};
  const mix = new Float32Array(samples(albumDuration(cores.length)));
  cores.forEach((core,i) => {
    mix.set(motif(core).subarray(samples(partnerMotifs[core][0][0])), samples(albumDuration(i)));
  });
  return playMechanicalBed(mix);
}
