/** @jsxImportSource react */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import type { Action, Core } from "@/chime/types";
import { duoState } from "@/chime/duo/duo";
import { DuoPage } from "@/chime/duo/DuoPage";
import * as audio from "@/presentation/audio";
import * as cue from "@/chime/feedback/partner-cue";

afterEach(()=>{cleanup();vi.restoreAllMocks();vi.useRealTimers();});
const pull=(s:Session)=>dispatch(s,{type:"pull"});
const play=(s:Session,action:Action="keep")=>dispatch(pull(s),{type:"collect",action});
const fit=(s:Session,core:Core)=>dispatch(s,{type:"core",core});
const pass=(s:Session)=>dispatch(s,{type:"install",part:null});
const round=(s:Session,action:Action="keep")=>play(play(play(s,action)));

function quartet(seed:number) {
  const repair=round(openStay(seed,"repair"),2);
  const standard=round(pass(fit(repair,"kitchen")));
  // Pay with a different print. The album alone cannot reconstruct the duo.
  const garden=dispatch(dispatch(standard,{type:"pay",index:2}),{type:"next"});
  const security=round(fit(garden,"security"),0);
  const chapel=round(pass(fit(security,"chapel")));
  return play(pass(chapel),"chime");
}

it("keeps the earliest real signature in each core across floors, but not across stays",()=>{
  const s=quartet(1);
  const snapshot=JSON.stringify(s.book);
  const {stamps,count,latest}=duoState(s);
  expect(count).toBe(4);
  expect(latest?.ticket).toBe(s.stay.spins[6]);
  expect(stamps.repair).toMatchObject({room:0,ticket:{ordinal:1,action:2}});
  expect(stamps.kitchen).toMatchObject({room:0,ticket:{ordinal:6,action:"keep"}});
  expect(stamps.security).toMatchObject({room:1,ticket:{ordinal:1,action:0}});
  expect(stamps.chapel).toMatchObject({room:1,ticket:{ordinal:7,action:"chime"}});
  expect(duoState(restore(snapshot))).toEqual(duoState(s));
  expect(duoState(pull(s)).latest).toBeUndefined();
  expect(duoState(openStay(1,"repair",0,s.book)).count).toBe(0);
  expect(JSON.stringify(s.book)).toBe(snapshot);
});

it("counts even a zero-payout weld but drops rebooked signatures on replay",()=>{
  const s=quartet(12);
  expect(duoState(s).stamps.repair?.ticket.payout).toBe(0);
  const retry=dispatch(play(play(s)),{type:"retry"});
  expect(retry.stay.retry).toBe(1);
  expect(duoState(retry).count).toBe(2);
  expect(duoState(restore(JSON.stringify(retry.book))).stamps).toEqual(duoState(retry).stamps);
  expect(duoState(retry).stamps.security).toBeUndefined();
  expect(duoState(retry).stamps.chapel).toBeUndefined();
});

it("does not sign previews or passive scrap and allows changing cores only between rounds",()=>{
  const s=openStay(4,"security");
  expect(duoState(pull(s)).count).toBe(0);
  expect(duoState(play(s)).count).toBe(0);
  const onCore=vi.fn(),close=vi.fn();
  const {rerender}=render(<DuoPage session={pull(s)} english={true} onCore={onCore} close={close}/>);
  fireEvent.click(screen.getByRole("button",{name:/Rika · Repair/}));
  expect(screen.queryByRole("button",{name:"Fit Repair core"})).toBeNull();
  rerender(<DuoPage session={round(s)} english={true} onCore={onCore} close={close}/>);
  fireEvent.click(screen.getByRole("button",{name:"Fit Repair core"}));
  expect(onCore).toHaveBeenCalledExactlyOnceWith("repair");
  expect(close).toHaveBeenCalledOnce();
});

it("flips real grids and plays in signing order only on request, stopping on blur and close",()=>{
  vi.useFakeTimers();
  vi.spyOn(audio,"unlockAudio").mockReturnValue(true);
  const stop=vi.fn(),listen=vi.spyOn(cue,"playPartnerAlbum").mockReturnValue(stop);
  const {unmount}=render(<DuoPage session={quartet(1)} english={false} close={()=>{}}/>);
  expect(listen).not.toHaveBeenCalled();
  expect(screen.getByText("花园房 · 第 7 盘")).toBeVisible();
  fireEvent.click(screen.getByRole("button",{name:/莉卡 · 维修间/}));
  expect(screen.getByText("标准房 · 第 1 盘")).toBeVisible();
  const final=screen.getByRole("img").getAttribute("aria-label");
  fireEvent.click(screen.getByRole("button",{name:/看原盘/}));
  expect(screen.getByRole("img").getAttribute("aria-label")?.split("：")[1]).not.toBe(final?.split("：")[1]);
  fireEvent.click(screen.getByRole("button",{name:"听四重奏"}));
  act(()=>{vi.advanceTimersByTime(50);});
  expect(listen).toHaveBeenCalledExactlyOnceWith(["repair","kitchen","security","chapel"]);
  fireEvent.click(screen.getByRole("button",{name:/第五个签名/}));
  fireEvent.click(screen.getByRole("button",{name:"跳过 · 返回合拍册"}));
  expect(stop).not.toHaveBeenCalled();
  fireEvent(window,new Event("blur"));
  expect(stop).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button",{name:/重听 · 莉卡/}));
  act(()=>{vi.advanceTimersByTime(50);});
  expect(listen).toHaveBeenLastCalledWith(["repair"]);
  unmount();
  expect(stop).toHaveBeenCalledTimes(2);
});

it("opens the fifth signature only for a complete quartet, with two replayable endings",()=>{
  const s=quartet(1),snapshot=JSON.stringify(s);
  const close=vi.fn();
  const {rerender}=render(<DuoPage session={round(openStay(1,"repair"),2)} english={false} close={close}/>);
  expect(screen.queryByRole("button",{name:/第五个签名/})).toBeNull();
  rerender(<DuoPage session={s} english={false} close={close}/>);
  const click=(name:string|RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
  click(/第五个签名/);
  expect(screen.getByRole("article")).toHaveTextContent("莉卡我头一个签");
  click("跳过 · 返回合拍册");
  for(const together of [false,true]){
    click(/第五个签名/);
    for(const actor of ["铃音","赤音","瑟蕾丝","澪"]){
      click("下一句");
      expect(screen.getByRole("article")).toHaveTextContent(actor);
    }
    click(together?/写「我们」/:/写我的名字/);
    expect(screen.getByRole("article")).toHaveTextContent(together?/我也在里面/:/我就念你的名字/);
    click("返回合拍册");
  }
  expect(close).not.toHaveBeenCalled();
  expect(JSON.stringify(s)).toEqual(snapshot);
});
