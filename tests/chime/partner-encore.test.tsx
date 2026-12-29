/** @jsxImportSource react */
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { begin, CORES, step } from "@/chime/campaign";
import { PartnerEncore } from "@/chime/feedback/PartnerEncore";
import { albumDuration, playPartnerAlbum, playPartnerEncore } from "@/chime/feedback/partner-cue";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";

const bus = vi.hoisted(() => ({
  stop: vi.fn(), play: vi.fn((_pcm:Float32Array): (()=>void) => bus.stop),
  mix: {muted:false, sfx:.6},
}));
vi.mock("@/presentation/audio", () => ({playMechanicalBed:bus.play}));
vi.mock("@/presentation/audio-settings", () => ({getAudioSettings:()=>bus.mix}));
beforeEach(()=>{vi.spyOn(document,"hidden","get").mockReturnValue(false)});
afterEach(()=>{
  cleanup(); vi.restoreAllMocks(); vi.clearAllMocks();
  bus.mix = {muted:false, sfx:.6};
});

it("shows the partner of the banked slip opposite a top win, without triggering sound on render", () => {
  const slip = step(step(begin(160),{type:"pull"}),{type:"collect",action:"keep"}).spins[0]!;
  const top = {...slip, effects:[], lines:[{lineId:"top", symbol:"cherry", multiplier:1, cells:[[0,0],[1,0],[2,0]]}]} as const;
  const ui = render(<PartnerEncore slip={top} english={false} reduce/>);
  expect(ui.getByRole("status",{name:/铃音已签名/})).toHaveAttribute("data-bottom");
  expect(ui.getByRole("status")).toHaveAttribute("data-quiet");
  expect(ui.container.querySelectorAll(".cp-ink")).toHaveLength(3);
  ui.rerender(<PartnerEncore slip={top} english reduce={false}/>);
  expect(ui.getByRole("status",{name:/Suzu signed/})).not.toHaveAttribute("data-quiet");
  expect(bus.play).not.toHaveBeenCalled();
});

it("plays four distinct bounded signatures, then the same four without the bank delay in one stoppable buffer", () => {
  const voices = CORES.map(core=>{
    playPartnerEncore(core)();
    const pcm = bus.play.mock.calls.at(-1)![0];
    const onset = pcm.findIndex(x=>x!==0);
    expect(onset/SAMPLE_RATE).toBeGreaterThan(.472);
    const peak = pcm.reduce((max,x)=>Math.max(max,Math.abs(x)),0);
    expect(peak).toBeGreaterThan(.05);
    expect(peak).toBeLessThanOrEqual(.18);
    return pcm.slice(onset-1);
  });
  playPartnerAlbum(CORES)();
  const album = bus.play.mock.calls.at(-1)![0];
  expect(album.length).toBe(SAMPLE_RATE * 3);
  voices.forEach((voice,i)=>{
    const offset = Math.round(albumDuration(i) * SAMPLE_RATE / 1000);
    expect(voice.every((x,j)=>album[offset+j]===x)).toBe(true);
    expect(voices.every(other=>other===voice||other.some((x,j)=>voice[j]!==x))).toBe(true);
  });
  expect(bus.play).toHaveBeenCalledTimes(5);
  expect(bus.stop).toHaveBeenCalledTimes(5);
});

it("stays silent for muted, zero-volume, background and empty requests", () => {
  const tryBoth = ()=>{playPartnerEncore("chapel")(); playPartnerAlbum(CORES)()};
  playPartnerAlbum([])();
  bus.mix.muted = true; tryBoth();
  bus.mix = {muted:false,sfx:0}; tryBoth();
  bus.mix.sfx = .5;
  vi.spyOn(document,"hidden","get").mockReturnValue(true);
  tryBoth();
  expect(bus.play).not.toHaveBeenCalled();
});
