import { CORES, type KeyCard, type Print } from "../campaign";
import { signatureMove } from "../duo/duo";
import type { Book } from "../journal";
import type { Core } from "../types";

// Old prints have no machine snapshot. The scored core event is evidence;
// neither the card's narrator nor its payout identifies a performer.
export function voiceOf(spin:Print):Core|undefined {
  const sources=spin.effects.map(e=>e.source).filter((id):id is Core=>CORES.some(core=>core===id));
  const core=sources[0];
  return core && sources.length===1 && signatureMove(core,spin) ? core : undefined;
}

const byRoom=(a:KeyCard,b:KeyCard)=>a.room-b.room;

export function lineup(song:readonly KeyCard[]):KeyCard[] {
  const heard=new Set<Core>();
  return [...song].sort(byRoom).filter(card=>{
    const voice=voiceOf(card.spin);
    if(!voice || heard.has(voice))return false;
    heard.add(voice);
    return true;
  });
}

type Change={room:number; earlier:boolean; voice:Core};
type Plan={mask:number; voices:(Core|undefined)[]; changes:Change[]};

export function arrange(cards:readonly KeyCard[],duets:Book["duets"]) {
  const song:KeyCard[]=[];
  const options:{slot:number; change:Change}[]=[];
  for(const card of [...cards].sort(byRoom)) {
    const room=card.room;
    const duet=duets?.find(d=>d.earlier.room===room);
    const current=duet?.useEarlier?duet.earlier:card;
    const slot=song.push(current)-1;
    if(!duet)continue;
    const other=duet.useEarlier?card:duet.earlier;
    const voice=voiceOf(other.spin);
    if(voice && voice!==voiceOf(current.spin))options.push({slot,change:{room,earlier:!duet.useEarlier,voice}});
  }
  const band=lineup(song);
  let best=band.length;
  let changes:Change[]=[];
  // Breadth first over at most 2^7 selections. A change may first need to
  // double an existing voice on another floor. Never drop its last copy.
  // A shortest solution cannot contain a cycle of swaps: deleting the cycle
  // keeps the same voices. The remaining swaps can start at spare slots.
  const queue:Plan[]=[{mask:0,voices:song.map(card=>voiceOf(card.spin)),changes:[]}];
  const seen=new Set([0]);
  for(const plan of queue) {
    const voices=new Set(plan.voices.filter(voice=>voice!==undefined));
    if(voices.size>best) {
      best=voices.size;
      changes=plan.changes;
    }
    if(best===CORES.length)break;
    for(const {slot,change} of options) {
      const mask=plan.mask|(1<<slot);
      if(seen.has(mask))continue;
      const old=plan.voices[slot];
      if(old && !plan.voices.some((voice,i)=>i!==slot && voice===old))continue;
      const next=[...plan.voices];
      next[slot]=change.voice;
      seen.add(mask);
      queue.push({mask,voices:next,changes:[...plan.changes,change]});
    }
  }
  return {song,band,changes};
}
