import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { playCoreCue } from "@/chime/feedback/cue";
import type { Core, Effect } from "@/chime/types";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";

const audio=vi.hoisted(()=>({
  stop:vi.fn(), play:vi.fn((_pcm:Float32Array):(()=>void)=>audio.stop),
  settings:{muted:false,sfx:.6}
}));
vi.mock("@/presentation/audio",()=>({playMechanicalBed:audio.play}));
vi.mock("@/presentation/audio-settings",()=>({getAudioSettings:()=>audio.settings}));

beforeEach(()=>{vi.spyOn(document,"hidden","get").mockReturnValue(false);});
afterEach(()=>{
  vi.restoreAllMocks(); vi.clearAllMocks();
  audio.settings={muted:false,sfx:.6};
});
function sound(core:Core, amount:number, extra:Effect[]=[]){
  const start=audio.play.mock.calls.length;
  const stop=playCoreCue(core,[{source:core,amount,cells:[[0,2]]},...extra]);
  expect(audio.play).toHaveBeenCalledTimes(start+1);
  stop();
  return audio.play.mock.calls[start]![0];
}
it("routes one short, distinct, peak-bounded voice per core event through the shared stoppable bus",()=>{
  const voices:Float32Array[]=[];
  for (const core of ["kitchen","security","repair","chapel"] as const) {
    const weak=sound(core,0), strong=sound(core,30);
    expect(sound(core,0)).toBe(weak);
    expect(strong.length).toBeGreaterThan(weak.length);
    const energy=(pcm:Float32Array)=>pcm.reduce((sum,x)=>sum+x*x,0);
    expect(energy(strong)).toBeGreaterThan(energy(weak));
    for (const voice of [weak,strong]){
      expect(voice.length).toBeLessThan(.45*SAMPLE_RATE);
      expect(voice[0]).toBe(0);
      expect(voice.at(-1)).toBe(0);
      const peak=voice.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
      expect(peak).toBeGreaterThan(.05);
      expect(peak).toBeLessThanOrEqual(.17);
      expect(voices.every(other=>voice.some((v,i)=>i<other.length && v!==other[i]))).toBe(true);
      voices.push(voice);
    }
  }
  expect(audio.stop).toHaveBeenCalledTimes(audio.play.mock.calls.length);
});
it("hears the last twin-fruit mark and only rechecks that actually touch the weld",()=>{
  expect(sound("kitchen",0,[{source:"twins",amount:20}])).toBe(sound("kitchen",20));
  expect(sound("repair",0,[{source:"recheck",amount:5,cells:[[0,2]]}])).toBe(sound("repair",8));
  expect(sound("repair",0,[{source:"recheck",amount:5,cells:[[0,0]]}])).toBe(sound("repair",0));
});
it("does not play other parts, inactive cores, muted, zero-volume or hidden events",()=>{
  const ring=[{source:"chapel",amount:45}] as const;
  playCoreCue("chapel",[])();
  playCoreCue("kitchen",[{source:"base",amount:10},{source:"twins",amount:20}])();
  playCoreCue("security",ring)();
  audio.settings.muted=true;
  playCoreCue("chapel",ring)();
  audio.settings={muted:false,sfx:0};
  playCoreCue("chapel",ring)();
  audio.settings.sfx=.5;
  vi.spyOn(document,"hidden","get").mockReturnValue(true);
  playCoreCue("chapel",ring)();
  expect(audio.play).not.toHaveBeenCalled();
});
