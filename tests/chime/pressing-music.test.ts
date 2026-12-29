import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderPressing, usePressingMusic } from "@/chime/feedback/pressingMusic";
import { cutOf, dispatch, openStay } from "@/chime/journal";
import { durationMs } from "@/chime/keepsakes/melody";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";

const audio = vi.hoisted(() => ({
  play:vi.fn((_pcm:Float32Array):(()=>void)=>audio.stop), stop:vi.fn(), unlock:vi.fn(()=>true),
  mix:{muted:false,sfx:.7},
}));
vi.mock("@/presentation/audio",()=>({playMechanicalBed:audio.play,unlockAudio:audio.unlock}));
vi.mock("@/presentation/audio-settings",()=>({useAudioSettings:()=>audio.mix}));

// Real ticket #2 matched by #4. The paid key itself uses unrelated ticket #1.
function paidCut() {
  let run = openStay(838,"kitchen",4);
  for (let i=0; i<9; i++) {
    if (run.stay.phase==="rest") run = dispatch(run,{type:"install",part:null});
    run = dispatch(dispatch(run,{type:"pull"}),{type:"collect",action:"keep"});
    if (i===1) run = dispatch(run,{type:"record",index:i});
  }
  return cutOf(dispatch(run,{type:"pay",index:0}))!;
}
const cut = paidCut();
const sample = (ms:number) => Math.round(ms*SAMPLE_RATE/1000);
const wait = (ms:number) => act(()=>{vi.advanceTimersByTime(ms)});
beforeEach(()=>{
  vi.useFakeTimers();
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
});
afterEach(()=>{
  cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks();
  audio.mix = {muted:false,sfx:.7};
});

it("keeps the two real performances distinct, with a silver reply and a gold coda under four seconds",()=>{
  expect([cut.recorded.ordinal,cut.reply.ordinal]).toEqual([2,4]);
  const plain = renderPressing(cut,"plain");
  const silver = renderPressing(cut,"silver");
  const gold = renderPressing(cut,"gold");
  const different = (a:Float32Array,b:Float32Array)=>a.findIndex((x,i)=>x!==b[i]);
  const repeated = renderPressing({...cut,reply:cut.recorded},"plain");
  expect(different(plain,repeated)).toBeGreaterThanOrEqual(sample(1470));
  expect(different(plain,silver)).toBeGreaterThanOrEqual(sample(1470));
  expect(different(silver,gold)).toBeGreaterThan(sample(2600));
  expect(different(gold,renderPressing(cut,"gold"))).toBe(-1);
  for (const clip of [plain,silver,gold]) {
    expect(clip.length).toBe(sample(durationMs(1)));
    expect(clip.length).toBeLessThan(SAMPLE_RATE*4);
    expect(Math.abs(clip.at(-1)!)).toBe(0);
    const peak = clip.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
    expect(peak).toBeGreaterThan(.1);
    expect(peak).toBeLessThan(1);
  }
});

it("never autoplays and stops on request, on another player's click, on leaving and at the end",()=>{
  const ui = renderHook(active=>usePressingMusic(cut,"silver",active),{initialProps:true});
  const play = ()=>{act(ui.result.current.toggle); wait(32)};
  expect(audio.unlock).not.toHaveBeenCalled();
  play();
  expect(audio.play).toHaveBeenCalledOnce();
  expect(ui.result.current.answering).toBe(false);
  wait(1470);
  expect(ui.result.current.answering).toBe(true);
  act(ui.result.current.toggle);
  expect(audio.stop).toHaveBeenCalledOnce();
  play();
  const button = document.body.appendChild(document.createElement("button"));
  fireEvent.click(button); button.remove();
  expect(audio.stop).toHaveBeenCalledTimes(2);
  play(); ui.rerender(false); ui.rerender(true);
  expect(audio.stop).toHaveBeenCalledTimes(3);
  expect(ui.result.current.playing).toBe(false);
  play(); wait(durationMs(1)+1);
  expect(ui.result.current.playing).toBe(false);
  play(); ui.unmount();
  expect(audio.stop).toHaveBeenCalledTimes(5);
  expect(vi.getTimerCount()).toBe(0);
});

it("respects the SFX mix and cancels pending playback on page hide",()=>{
  audio.mix.sfx = 0;
  const ui = renderHook(()=>usePressingMusic(cut,"gold"));
  act(ui.result.current.toggle);
  expect(audio.unlock).not.toHaveBeenCalled();
  audio.mix.sfx = .8; ui.rerender();
  act(ui.result.current.toggle);
  fireEvent(window,new Event("pagehide")); wait(60);
  expect(audio.play).not.toHaveBeenCalled();
  act(ui.result.current.toggle); wait(60);
  audio.mix.muted = true; ui.rerender();
  expect(audio.stop).toHaveBeenCalledOnce();
  expect(ui.result.current.playing).toBe(false);
});
