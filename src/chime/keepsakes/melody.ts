import type { SymbolId } from "@/core/types";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import type { KeyCard } from "../campaign";
import type { Choices } from "../story/script";

// Three reels in waltz time, at the same 80 bpm and in G as the lobby.
// The roll reads top to bottom. A nudge reverses its own reel's triplet.
const STEP_MS = 250;
export const BAR_MS = STEP_MS * 9;
export const INTRO_MS = 220;
export const durationMs = (bars: number) => INTRO_MS + bars * BAR_MS + 1000;
const chords = [
  [55, 59, 62, 66, 69], [52, 55, 59, 62, 66], [48, 52, 55, 59, 62],
  [50, 54, 57, 60, 64], [47, 50, 54, 57, 62], [45, 48, 52, 55, 59],
  [50, 55, 59, 64, 69]
] as const;
const interval: Record<SymbolId, number> = {
  blank: 0, crack: 1, cherry: 2, lemon: 3, bell: 4, seven: 5, wild: 6, food: 7
};

export function scoreKey(card: KeyCard) {
  const { action, effects, lines, grid } = card.spin;
  const chord = chords[card.room]!;
  const instrument = action === "chime" ? "bronze" :
    effects.some(e => e.source === "repair") ? "silver" :
    effects.some(e => e.source === "security") ? "iron" :
    effects.some(e => e.source === "kitchen" || e.source === "twins" || e.source === "sugar") ? "glass" : "felt";
  const notes = grid.flatMap((reel, x) => [0, 1, 2].map(i => {
    const y = action === x ? 2 - i : i;
    const symbol = reel[y]!;
    const degree = interval[symbol];
    const accent = lines.some(line => line.cells.some(([col, row]) => col === x && row === y));
    return {
      x, y, symbol, accent,
      midi: chord[degree % chord.length]! + (degree < chord.length ? 12 : 24) - (instrument === "bronze" ? 12 : 0),
      at: (x * 3 + i) * STEP_MS,
      gain: (accent ? .23 : .13) + (i === 0 ? .03 : 0) + (action === x ? .05 : 0)
    };
  }));
  return { chord, notes, instrument } as const;
}

export function noteName(midi: number) {
  return ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][midi % 12]! +
    (Math.floor(midi / 12) - 1);
}

type Voice = keyof typeof partials;
// First overtone, amplitude, decay (seconds). The smaller props die away quickly.
const partials = {
  felt: [2, .17, .84], glass: [2.72, .18, .74], iron: [2.30, .32, .36],
  silver: [3.08, .24, .96], bronze: [2.65, .20, 1.2], pin: [3.4, .57, .056],
  chink: [2.71, .28, .38]
} as const;

/** One gapless, bounded buffer. Never touches the game RNG or audio settings. */
export function renderKeys(cards: readonly KeyCard[], sound?: Choices["sound"], echo = false) {
  const buffer = new Float32Array(Math.ceil(durationMs(cards.length) * SAMPLE_RATE / 1000));
  if (!cards.length) return buffer;
  const samples = new Map<string, Float32Array>();
  function strike(ms: number, midi: number, voice: Voice, gain: number) {
    const key = voice + midi;
    let sample = samples.get(key);
    if (!sample) {
      const [partial, level, length] = partials[voice];
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      sample = new Float32Array(Math.round(length * SAMPLE_RATE));
      for (let i = 0; i < sample.length; i++) {
        const phase = i * 2 * Math.PI * frequency / SAMPLE_RATE;
        const fade = Math.exp(-6 * i / sample.length);
        const attack = Math.min(1, i / (voice === "pin" ? 6 : 66), (sample.length - i) / 128);
        sample[i] = attack * fade * (Math.sin(phase) + level * fade * Math.sin(phase * partial));
      }
      samples.set(key, sample);
    }
    const start = Math.round(ms * SAMPLE_RATE / 1000);
    for (let i = 0; i < sample.length; i++) buffer[start + i] = buffer[start + i]! + gain * sample[i]!;
  }
  if (sound === "bell") strike(0, 86, "bronze", .21);
  else if (sound === "click") {
    strike(0, 82, "pin", .27);
    strike(76, 70, "pin", .25);
  } else strike(0, 43, "iron", .095);
  cards.forEach((card, index) => {
    const at = INTRO_MS + BAR_MS * index;
    const { notes, chord, instrument } = scoreKey(card);
    const royal = card.room === chords.length - 1;
    strike(at, royal ? 43 : chord[0] - 12, "felt", .23);
    for (const beat of [1, 2]) {
      strike(at + STEP_MS * 3 * beat, chord[1], "felt", .12);
      strike(at + STEP_MS * 3 * beat + 21, chord[2], "felt", .105);
    }
    for (const note of notes) strike(at + note.at, note.midi, instrument, note.gain);
    // The penthouse resolves to the lobby's G, even on nine identical stops.
    if (royal) strike(at + 8 * STEP_MS, 55, "felt", .16);
  });
  if (echo && cards.length === 2) {
    const lower = cards[0]!, upper = cards[1]!;
    const { notes, instrument } = scoreKey(lower);
    const answer = INTRO_MS + BAR_MS;
    // Keep the first take's timbre, reel order and accents. Let it answer just
    // behind the lead, an octave lower (bronze already sounds in that register).
    const octave = instrument === "bronze" ? 0 : 12;
    for (const [i, note] of notes.entries()) {
      const weight = i % 3 === 1 ? .34 : .23;
      strike(answer + note.at + 24, note.midi - octave, instrument, note.gain * weight);
    }
    // The centre tile is always note five, even after a middle-reel nudge.
    if (lower.spin.grid[1][1] === upper.spin.grid[1][1]) {
      strike(answer + STEP_MS * 4 + 55, chords[upper.room]![0] + 36, "chink", .16);
    }
  }
  return buffer;
}

export function cursorAt(elapsed: number, count: number) {
  const ms = Math.max(0, elapsed - INTRO_MS);
  return {
    bar: Math.min(count - 1, Math.floor(ms / BAR_MS)),
    note: elapsed < INTRO_MS || ms >= count * BAR_MS ? -1 : Math.floor((ms % BAR_MS) / STEP_MS),
    next: elapsed < INTRO_MS ? INTRO_MS : ms >= count * BAR_MS
      ? durationMs(count) : INTRO_MS + (Math.floor(ms / STEP_MS) + 1) * STEP_MS
  };
}
