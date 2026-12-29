import { expect, it } from "vitest";
import type { KeyCard } from "@/chime/campaign";
import { lineup } from "@/chime/keepsakes/band";
import { renderBand } from "@/chime/keepsakes/bandMusic";
import { BAR_MS, INTRO_MS, durationMs, renderKeys, scoreKey } from "@/chime/keepsakes/melody";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";

const instruments = ["kitchen","security","repair","chapel"] as const;
const cards = lineup(instruments.map((source,room):KeyCard=>({
  room, topup:0, total:1000,
  spin:{
    action:(["keep",0,1,"chime"] as const)[room]!,
    grid:[["cherry","crack","lemon"],["cherry","bell","wild"],["cherry","seven","blank"]],
    lines:[{lineId:"top",cells:[[0,0],[1,0],[2,0]],symbol:"cherry",multiplier:.6}],
    ordinal:room+1,payout:84,effects:[{source,amount:source==="repair"?0:12}],
  }
})));
const bar = (i:number) => Math.round((INTRO_MS+BAR_MS*i)*SAMPLE_RATE/1000);
const mix:typeof renderKeys = renderBand;

it("retains the selected count-in, real lead and exact cursor clock for solo through quartet",()=>{
  expect(cards.map(c=>scoreKey(c).instrument)).toEqual(["glass","iron","silver","bronze"]);
  for (let count=1; count<=4; count++) {
    const keys=cards.slice(0,count);
    const sound=count%2 ? "click" : "bell";
    const lead=renderKeys(keys,sound), band=mix(keys,sound);
    expect(band.length).toBe(Math.ceil(durationMs(count)*SAMPLE_RATE/1000));
    expect(band.subarray(0,bar(0)+1000).every((v,i)=>lead[i]===v)).toBe(true);
    expect(band.subarray(bar(0),bar(1)).some((v,i)=>Math.abs(v-lead[bar(0)+i]!)>.03)).toBe(true);
    expect(band.reduce((peak,v)=>Math.max(peak,Math.abs(v)),0)).toBeLessThan(.83);
    // Only the quartet bows in the one-second release after the fourth bar.
    expect(band.subarray(bar(count)).some((v,i)=>Math.abs(v-lead[bar(count)+i]!)>.05)).toBe(count===4);
  }
});

it("keeps each earlier partner audible in the final bar without anticipating a later print",()=>{
  const initial=structuredClone(cards);
  const full=renderBand(cards);
  for (let chair=0; chair<4; chair++) {
    const changed=structuredClone(cards);
    const spin=changed[chair]!.spin;
    spin.grid=[spin.grid[0],["cherry","lemon","wild"],spin.grid[2]];
    const take=renderBand(changed);
    expect(take.subarray(0,bar(chair)).every((v,i)=>v===full[i])).toBe(true);
    expect(take.subarray(bar(3),bar(4)).some((v,i)=>Math.abs(v-full[bar(3)+i]!)>.004)).toBe(true);
    expect(take.subarray(bar(4)).some((v,i)=>Math.abs(v-full[bar(4)+i]!)>.03)).toBe(true);
  }
  expect(renderBand(cards).every((v,i)=>v===full[i])).toBe(true);
  expect(cards).toEqual(initial);
});
