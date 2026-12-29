import { playMechanicalBed } from "@/presentation/audio";
import { getAudioSettings } from "@/presentation/audio-settings";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import { marqueeMs, type Headliner } from "./prize-tiers";

type Phrase=Headliner|"chain";
// The first three strikes match the tally's 170 ms escapement. Melody
// rises G–B–D before expanding to the same Gmaj9 as the hotel lobby.
const figures={
  chain:[71,74],
  big:[67,71,74,79],
  mega:[67,71,74,79,83,86],
  jackpot:[67,71,74,79,83,86,81,86,91]
} as const;
const cache=new Map<Phrase,Float32Array<ArrayBuffer>>();
const at=(ms:number)=>Math.round(ms*SAMPLE_RATE/1000);

function chime(phrase:Phrase) {
  const cached=cache.get(phrase);
  if(cached)return cached;
  const mix=new Float32Array(at(phrase==="chain"?380:marqueeMs[phrase]));
  const pitches=figures[phrase];
  for(const [i,midi] of pitches.entries()){
    const start=at(i<3?i*170:340+85*(i-2));
    const final=i===pitches.length-1;
    const duration=Math.min(mix.length-start,at(final?340:225));
    const fundamental=Math.PI*2*440*2**((midi-69)/12)/SAMPLE_RATE;
    for(let j=0;j<duration;j++){
      const t=j/duration,x=j*fundamental;
      const envelope=Math.min(1,j/at(2),(duration-j)/at(7))*Math.exp(-4*t);
      // Muted strike, glass partial and a rounded lower gong on the cadence.
      const note=.18*Math.sin(x)+.052*Math.sin(2.71*x)*Math.exp(-11*t);
      const foot=final&&phrase!=="chain"?.14*Math.sin(x/4):0;
      mix[start+j]!+=envelope*(note+foot);
    }
  }
  cache.set(phrase,mix);
  return mix;
}

// One cancellable buffer on the effects bus. No delayed playSfx calls
// can leak into the next spin, a paused tab or an interrupted handoff.
export function playPrizeChord(phrase:Phrase) {
  const {muted,sfx}=getAudioSettings();
  if(!muted&&sfx&&!document.hidden)return playMechanicalBed(chime(phrase));
}
