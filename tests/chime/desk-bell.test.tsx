import {act, cleanup, fireEvent, render, screen} from "@testing-library/react";
import {afterEach, beforeEach, expect, it, vi} from "vitest";
import {Chimes, renderChimes, windowNotes} from "@/chime/story/Chimes";
import {RecordedBar} from "@/chime/story/StoryMusic";
import type {KeyCard} from "@/chime/campaign";
import {playMechanicalBed} from "@/presentation/audio";
import {BAR_MS,INTRO_MS} from "@/chime/keepsakes/melody";

vi.mock("@/presentation/audio",()=>({playMechanicalBed:vi.fn(()=>vi.fn()),unlockAudio:()=>true}));
vi.mock("@/presentation/audio-settings",()=>({useAudioSettings:()=>({sfx:1,muted:false})}));
const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
const tick=(ms:number)=>act(()=>{vi.advanceTimersByTime(ms);});
function key(room:number,ordinal=2,payout=204):KeyCard{
  return {room,total:payout,topup:0,spin:{ordinal,payout,action:"keep",effects:[],lines:[],
    grid:[["blank","cherry","lemon"],["bell","wild","cherry"],["lemon","blank","seven"]]}};
}
beforeEach(()=>{vi.useFakeTimers();vi.clearAllMocks();});
afterEach(()=>{cleanup();vi.useRealTimers();});

it("voices the two seals, substituting Royal notes only for absent keys",()=>{
  const royal=key(6);
  const loans=windowNotes([royal],[1,2]);
  const real=windowNotes([key(1),royal],[1,2]);
  expect(loans.slice(0,3)).toEqual(loans.slice(3,6));
  expect(real.slice(0,3)).not.toEqual(loans.slice(0,3));
  expect(real.slice(3)).toEqual(loans.slice(3));
  expect(real).toHaveLength(12);
  expect(renderChimes(real).every(n=>Math.abs(n)<1)).toBe(true);
  expect(windowNotes(undefined,[1,2])).toEqual(windowNotes());
});

it("lets Mio ring alone or in harmony; restarting and leaving cancel every voice",()=>{
  const change=vi.fn();
  const view=render(<Chimes english={false} onPlaying={change} reduced/>);
  tick(3900);
  expect(screen.getByText("澪")).toBeVisible();
  expect(playMechanicalBed).toHaveBeenCalledTimes(1);
  click("重听钟声");
  click("一起按铃");
  expect(screen.getByText("等最后一拍")).toBeVisible();
  tick(3900);
  expect(screen.getByText("客人和澪")).toBeVisible();
  expect(playMechanicalBed).toHaveBeenCalledTimes(3);
  view.unmount();
  for(const call of vi.mocked(playMechanicalBed).mock.results)expect(call.value).toHaveBeenCalledOnce();
});

it("does not ring in the background after arming a note",()=>{
  const change=vi.fn();
  render(<Chimes english onPlaying={change}/>);
  click("Join Mio");
  act(()=>{window.dispatchEvent(new Event("pagehide"));});
  tick(6000);
  expect(screen.getByText("Paused")).toBeVisible();
  expect(playMechanicalBed).toHaveBeenCalledOnce();
  expect(change).toHaveBeenLastCalledWith(false);
});

it("switches from Celeste’s rest to two complete takes and tracks the answering spin",()=>{
  render(<RecordedBar english={false} sound="bell" spin={key(4).spin} reply={key(4,4,234).spin} recorded/>);
  click("听这一转");
  tick(100);
  expect(screen.getByText("空拍")).toBeVisible();
  click("听两盘");
  expect(vi.mocked(playMechanicalBed).mock.results[0]!.value).toHaveBeenCalledOnce();
  expect(screen.queryByText("空拍")).toBeNull();
  tick(32+INTRO_MS+BAR_MS);
  expect(screen.getByText("追上 #4 · +234")).toHaveAttribute("data-on","true");
  click("停止");
  expect(screen.getByText("空拍")).toBeVisible();
});
