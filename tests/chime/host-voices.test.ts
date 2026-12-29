import { afterEach, expect, it } from "vitest";
import { pair, total } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { CHIME_SAVE, dispatch, openStay, type Session } from "@/chime/journal";
import { chimeWelcome } from "@/chime/reception";
import { greeting } from "@/chime/story/Host";
import { CHIME_STORY_KEY, parseChimeJournal } from "@/chime/story/journal";
import type { Action, Core } from "@/chime/types";

const zh=translateFor(false), en=translateFor(true);
const play=(s:Session,action:Action="keep")=>dispatch(dispatch(s,{type:"pull"}),{type:"collect",action});
const round=(s:Session,first:Action="keep")=>play(play(play(s,first)));
const select=(s:Session,core:Core)=>dispatch(s,{type:"core",core});
const skip=(s:Session)=>dispatch(s,{type:"install",part:null});
const pay=(s:Session,index:number)=>dispatch(s,{type:"pay",index});
const display=(s:Session)=>{
  const raw=JSON.stringify(s.book);
  localStorage.setItem(CHIME_SAVE,raw);
  const chinese=chimeWelcome(false), english=chimeWelcome(true);
  expect(localStorage.getItem(CHIME_SAVE)).toBe(raw);
  return {chinese,english};
};
afterEach(()=>{
  localStorage.removeItem(CHIME_SAVE);
  localStorage.removeItem(CHIME_STORY_KEY);
});

it("keeps the signed slip with the partner who played it, even after a refit",()=>{
  const rika=round(openStay(1,"repair"),2);
  expect(total(rika.stay)).toBe(30);
  const switched=select(rika,"kitchen").stay;
  expect(greeting(switched,zh)).toEqual(greeting(rika.stay,zh));
  expect(greeting(switched,zh)).toMatchObject({actor:"rika",text:expect.stringMatching(/第 1 盘签.*还差 2 分.*试装/)});
  expect(greeting(switched,en).text).toMatch(/signed #1.*2 short/);
  const unsigned=round(openStay(1,"chapel")).stay;
  expect(greeting(unsigned,zh).actor).toBe("celeste");
  expect(greeting(unsigned,en).text).not.toMatch(/name|signed/);
  const akane=round(openStay(4,"security"),0).stay;
  expect(greeting(akane,zh)).toMatchObject({actor:"akane",text:expect.stringContaining("第 1 盘我签了")});
  const suzu=round(openStay(4,"kitchen")).stay;
  expect(greeting(suzu,en)).toMatchObject({actor:"suzu",text:expect.stringContaining("my name on #1")});
  const passive=round(openStay(4,"security")).stay;
  expect(greeting(passive,zh).text).not.toContain("签");
});

it("hands unsigned Standard slips to the new voice for advice, not a retroactive score",()=>{
  const kitchen=round(openStay(16,"kitchen"));
  expect(total(kitchen.stay)).toBe(15);
  const original=greeting(kitchen.stay,zh);
  expect(original.actor).toBe("suzu");
  const chapel=select(kitchen,"chapel");
  expect(chapel.stay.machine.omen).toBe(0);
  expect(greeting(chapel.stay,zh)).toMatchObject({actor:"celeste",text:expect.stringMatching(/17 分.*空盘蓄一格.*留着齿.*满两格见 7/)});
  expect(greeting(chapel.stay,en).text).toMatch(/17 points short.*miss.*notch.*two.*7/);
  expect(greeting(select(chapel,"kitchen").stay,zh)).toEqual(original);
  expect(total(chapel.stay)).toBe(15);
});

it("teaches each incoming partner’s own move and keeps Mio when the fee is covered",()=>{
  const base=round(openStay(16,"chapel"));
  for(const [core,actor,tip,enTip] of [
    ["kitchen","suzu",/水果连线.*2 格/,/fruit lines.*2 more marks/],
    ["security","akane",/拨齿.*空白.*两份/,/nudge.*blank.*two scraps/],
    ["repair","rika",/拨进.*铃.*没连.*百搭/,/Nudge.*bell.*Wild/]
  ] as const){
    const next=select(base,core).stay;
    expect(greeting(next,zh)).toMatchObject({actor,text:expect.stringMatching(tip)});
    expect(greeting(next,en).text).toMatch(enTip);
  }
  const covered=select(round(openStay(4,"chapel")),"security").stay;
  expect(greeting(covered,zh)).toMatchObject({actor:"mio",text:expect.stringMatching(/房费够啦.*4 分/)});
});

it("distinguishes the double-light ticket from the chosen Garden print",()=>{
  const standard=round(skip(select(round(openStay(1,"repair"),2),"kitchen")));
  const garden=select(dispatch(pay(standard,2),{type:"next"}),"security");
  const break1=round(garden,0);
  const break2=round(skip(select(break1,"chapel")));
  const bill=round(skip(break2),"chime");
  expect(bill.stay.spins.find(pair)?.ordinal).toBe(1);
  expect(bill.stay.spins[6]?.action).toBe("chime");
  expect(greeting(pay(bill,0).stay,zh)).toMatchObject({actor:"akane",text:expect.stringMatching(/第 1 盘，双灯/)});
  const chosen=pay(bill,6);
  expect(greeting(chosen.stay,zh).text).toMatch(/第 1 盘.*选了第 7 盘/);
  expect(greeting(chosen.stay,en).text).toMatch(/#1.*#7/);
  expect(display(chosen).english?.greeting).toContain("Spin #7");
});

it("greets a pending final ticket before discussing the bill or rebooking",()=>{
  const fresh=openStay(1,"chapel");
  const almost=play(play(skip(round(fresh))));
  const pending=dispatch(almost,{type:"pull"});
  expect(display(pending).chinese?.greeting).toMatch(/第 6 盘还没收下.*瑟蕾丝/);
  expect(display(pending).english?.greeting).toMatch(/#6.*ready to bank.*Celeste/);
  const retry=dispatch(play(almost),{type:"retry"});
  expect(display(retry).chinese?.greeting).toMatch(/改签.*旧票/);
});

it("does not mistake collected keys or a prior ending for tonight's handover",()=>{
  const previous=pay(round(skip(round(openStay(22,"kitchen")))),0);
  const next=dispatch(openStay(1,"repair",0,previous.book),{type:"leave"});
  const story=JSON.stringify({version:1,step:14,completed:["desk","epilogue"],
    choices:{greeting:"ask",ending:"night"},positions:{},bookmark:null});
  expect(parseChimeJournal(story).choices.ending).toBe("night");
  localStorage.setItem(CHIME_STORY_KEY,story);
  const {chinese,english}=display(next);
  expect(chinese).toMatchObject({keys:1,checkout:true,greeting:expect.stringContaining("房间已经退了")});
  expect(english?.greeting).toContain("All checked out");
});
