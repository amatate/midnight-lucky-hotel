import { playMechanicalBed } from "@/presentation/audio";
import { getAudioSettings } from "@/presentation/audio-settings";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import type { Core, Effect } from "../types";

// One mono buffer per gesture: no delayed Web Audio calls on a suspended tab.
// Keep the main pitches in the lobby's G/D palette and reserve the loudest
// transients for the actual prize, not the machinery that delivered it.
type PCM = Float32Array<ArrayBuffer>;
const cache = new Map<string, PCM>();
const silent = () => {};

function instrument(core: Core, strong: boolean): PCM {
  const key = core + (strong ? "+" : "-");
  const ready = cache.get(key);
  if (ready) return ready;

  const mix = new Float32Array(Math.ceil(.45 * SAMPLE_RATE));
  let end = 0;
  function tone(atMs: number, ms: number, hz: number, gain: number, toHz = hz, attackMs = 1.2) {
    const start = Math.round(atMs * .001 * SAMPLE_RATE);
    const count = Math.round(ms * .001 * SAMPLE_RATE);
    const attack = attackMs * .001 * SAMPLE_RATE;
    let phase = 0;
    for (let i=0; i<count; i++) {
      const p = i / count;
      const envelope = Math.min(1, i/attack) * Math.exp(-3.8*p) * Math.min(1, (1-p)*8);
      mix[start+i]! += Math.sin(phase) * gain * envelope;
      phase += Math.PI * 2 * (hz + p*(toHz-hz)) / SAMPLE_RATE;
    }
    end = Math.max(end, start + count);
  }

  switch (core) {
    case "kitchen":
      // Spoon on the glass rim; a vacuum lid pops and the neck whistles.
      tone(0, 137, 1175, .075);
      tone(0, 52, 2783, .026);
      if (strong) {
        tone(51, 38, 326, .16, 905);
        tone(56, 78, 677, .082, 345);
        tone(98, 158, 1568, .072);
        tone(98, 46, 3560, .022);
      }
      break;
    case "security":
      // Scrap skipping down the chute, then the recycler's heavy latch.
      tone(0, 59, 447, .075, 355);
      tone(1, 45, 927, .042);
      tone(1, 22, 2410, .033);
      tone(27, 38, 715, .055, 590);
      if (strong) {
        tone(62, 46, 536, .082, 447);
        tone(64, 24, 1552, .048);
        tone(116, 114, 303, .149, 183);
        tone(117, 49, 717, .066, 672);
        tone(120, 62, 1114, .044);
      }
      break;
    case "repair":
      // Shortening tooth intervals, arc sparks, then a silver star.
      for (const at of [0,23,40]) {
        tone(at, 17, 805, .065, 480);
        tone(at+1, 12, 1890, .026, 3190);
      }
      tone(46, 123, 1568, .064);
      if (strong) {
        tone(45, 49, 854, .092, 1568);
        tone(84, 220, 1175, .111);
        tone(86, 122, 2356, .041);
        tone(135, 170, 1760, .048);
      }
      break;
    case "chapel":
      if (!strong) {
        // A breath drawn in, intentionally without a percussive attack.
        tone(0, 213, 382, .18, 399, 47);
        tone(14, 191, 579, .105, 589, 36);
      } else {
        // Bronze: a low hum, two slightly beating modes and a short strike.
        tone(0, 414, 293.66, .056, 293.66, 12);
        tone(0, 438, 587.33, .108);
        tone(1, 370, 592, .055);
        tone(0, 227, 1396, .045);
        tone(0, 93, 2327, .033);
      }
      break;
  }
  // A soft ceiling leaves room for a simultaneous bank or spin sound.
  const pcm = mix.slice(0,end+1);
  for (let i=0; i<pcm.length; i++) pcm[i] = .17 * Math.tanh(pcm[i]!/.17);
  cache.set(key,pcm);
  return pcm;
}

function accent(core: Core, event: Effect, effects: readonly Effect[]) {
  if (event.amount>0) return true;
  // Twins can supply the last mark; only one jar opens for both effects.
  if (core==="kitchen") return effects.some(e=>e.source==="twins" && e.amount>0);
  if (core==="repair") {
    // Rechecks caused by other parts do not turn an ordinary weld into a win.
    const extra = effects.find(e=>e.source==="recheck" && e.amount>0);
    return !!event.cells?.some(([x,y])=>extra?.cells?.some(([a,b])=>a===x && b===y));
  }
  return false;
}

/** Commit only. The caller owns the returned stop handle, including on unmount. */
export function playCoreCue(core: Core, effects: readonly Effect[]): () => void {
  const trigger = effects.find(e=>e.source===core);
  if (!trigger) return silent;
  const {muted,sfx} = getAudioSettings();
  if (muted || sfx===0 || (typeof document!=="undefined" && document.hidden)) return silent;
  return playMechanicalBed(instrument(core,accent(core,trigger,effects)));
}
