import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import type { KeyCard } from "../campaign";
import type { Choices } from "../story/script";
import { BAR_MS, INTRO_MS, renderKeys, scoreKey } from "./melody";

type Voice = ReturnType<typeof scoreKey>["instrument"];
const sample = (ms:number) => Math.round(ms * SAMPLE_RATE / 1000);
const offbeat = BAR_MS / 18;

// A different chair on each subdivision of the waltz. Iron plays bass
// with a strong second harmonic so its pulse survives a phone speaker.
// Bronze is already written an octave down in scoreKey.
const chairs = {
  glass:  {shift:-12, late:92,  weights:[.3,1,.3],    attack:2, tail:340, partial:2.72, level:.23},
  iron:   {shift:-24, late:32,  weights:[1,.24,.43],  attack:2, tail:205, partial:2,    level:.65},
  silver: {shift:0,   late:144, weights:[.27,.32,.9], attack:1, tail:270, partial:3.08, level:.26},
  bronze: {shift:0,   late:55,  weights:[.9,.2,.24],  attack:9, tail:525, partial:2.65, level:.2},
  felt:   {shift:-12, late:80,  weights:[.7,.3,.3],   attack:7, tail:375, partial:2,    level:.15},
} as const;

/** One to four chairs, in the order selected by lineup(). The ordinary
 * player owns the count-in, all lead notes, the clock and the release. */
export function renderBand(cards:readonly KeyCard[], sound?:Choices["sound"], echo=false) {
  const mix = renderKeys(cards,sound,echo);
  const scores = cards.map(scoreKey);
  const strokes = new Map<string,Float32Array>();

  function answer(ms:number, voice:Voice, midi:number, gain:number) {
    const id = voice + midi;
    let stroke = strokes.get(id);
    if (!stroke) {
      const {shift,attack,tail,partial,level} = chairs[voice];
      const step = 2 * Math.PI * 440 * 2 ** ((midi + shift - 69) / 12) / SAMPLE_RATE;
      const rise = sample(attack);
      stroke = new Float32Array(sample(tail));
      // Advance the two sine waves by recurrence: sin(n+1) = 2cos(step)
      // * sin(n) - sin(n-1). No per-sample trig while the phone waits.
      const main = 2*Math.cos(step), overtone = 2*Math.cos(step*partial);
      const fall = Math.exp(-5/stroke.length);
      let a = 0, prevA = -Math.sin(step);
      let b = 0, prevB = -Math.sin(step*partial);
      let decay = 1;
      for (let i=0; i<stroke.length; i++) {
        const weight = Math.min(1,i/rise,(stroke.length-i)/96) * decay;
        stroke[i] = weight * (a + level*decay*b);
        const nextA = main*a-prevA, nextB = overtone*b-prevB;
        prevA=a; a=nextA;
        prevB=b; b=nextB;
        decay*=fall;
      }
      strokes.set(id,stroke);
    }
    const start = sample(ms);
    for (let i=0; i<stroke.length && start+i<mix.length; i++) mix[start+i]! += gain*stroke[i]!;
  }

  scores.forEach((lead,bar) => {
    const start = INTRO_MS + bar * BAR_MS;
    // Even a solo rehearsal has a second stroke on each reel's middle tile.
    for (const note of lead.notes) if (note.y===1)
      answer(start+note.at+offbeat,lead.instrument,note.midi,.56*note.gain);

    // Once introduced, each partner keeps playing their own nine notes and
    // payline accents, never the new soloist's grid. Stagger the attacks.
    for (const {notes,instrument} of scores.slice(0,bar)) {
      const {late,weights} = chairs[instrument];
      const level = .63/Math.sqrt(bar);
      notes.forEach(({at,midi,gain},i) =>
        answer(start+at+late,instrument,midi,level*weights[i%3]!*gain));
    }
  });

  // The quartet alone gets a four-note bow inside the existing one-second
  // release. The centre stays note five even when a reel is read backwards.
  if (scores.length===4) scores.forEach(({notes,instrument},i) =>
    answer(INTRO_MS+4*BAR_MS+i*offbeat,instrument,notes[4]!.midi,.16));

  // Leave the lead and its intro untouched; soften only coincident peaks.
  for (let i=sample(INTRO_MS); i<mix.length; i++) {
    const x = mix[i]!;
    if (Math.abs(x)>.62) mix[i] = Math.sign(x)*(.62+.2*Math.tanh((Math.abs(x)-.62)/.2));
  }
  return mix;
}
