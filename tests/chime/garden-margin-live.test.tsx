import {cleanup, fireEvent, render, screen} from "@testing-library/react";
import {afterEach, expect, it, vi} from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import {pair} from "@/chime/campaign";
import {CHIME_SAVE, chooseTake, openStay, playlist, readSession, type Book, type Session} from "@/chime/journal";
import {CHIME_STORY_KEY, parseChimeJournal} from "@/chime/story/journal";
import {getLanguage, setLanguage} from "@/i18n/language";
import {k, next, pass, pay, play} from "./royal-route";

const language=getLanguage();
afterEach(()=>{
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(language,false);
});

// Identical reels, different plates: #2 opens the vat, #1 is an untouched win.
const visit=(ordinal:1|2,previous?:Book)=>play(openStay(506,"kitchen",0,previous),
  k,k,k,pass,k,k,k,pay,next,k,k,k,pass,k,k,k,pass,k,k,k,{type:"pay",index:ordinal-1});
const click=(name:string|RegExp)=>fireEvent.click(screen.getByRole("button",{name}));

async function readMargin(session:Session,priorStory?:string){
  const store=new Map([[CHIME_SAVE,JSON.stringify(session.book)],["midnight-lucky-hotel.reduce-flash","1"]]);
  if(priorStory)store.set(CHIME_STORY_KEY,priorStory);
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>store.set(key,value),
    removeItem:(key:string)=>store.delete(key)
  });
  vi.stubGlobal("scrollTo",vi.fn());
  setLanguage("zh",false);
  const view=render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  click(/^读信 ·/);
  fireEvent.click(await screen.findByRole("button",{name:"‹ 目录"}));
  click(/赤音的第一条批注/);
  click("下一句 ›");
  expect(readSession()).toEqual(session);
  return {unmount:view.unmount, story:()=>store.get(CHIME_STORY_KEY)!};
}

it("first reads tonight's Garden print, not the selected recording or the double-light slip",async()=>{
  const previous=visit(2);
  const tonight=visit(1,previous.book);
  const recording=playlist(tonight.book)[1]!.spin;
  expect(recording.ordinal).toBe(2);
  expect(pair(recording)).toBe(true);
  expect(recording.effects).toContainEqual(expect.objectContaining({source:"kitchen",amount:40}));
  expect(tonight.stay.cards[1]!.spin).toMatchObject({ordinal:1,payout:82,action:k});

  const {story}=await readMargin(tonight);
  expect(screen.getByText(/我画了三根箭头/)).toBeVisible();
  expect(screen.queryByText(/这一盘开桶啦/)).toBeNull();
  expect(parseChimeJournal(story()).marginTag).toBe("natural");
  expect(playlist(readSession()!.book)[1]!.spin.ordinal).toBe(2);
});

it("keeps a completed margin note even when both the new print and the playlist change",async()=>{
  const previous=visit(2);
  const first=await readMargin(previous);
  expect(screen.getByText(/这一盘开桶啦/)).toBeVisible();
  click("下一句 ›");
  click("收好便笺");
  const saved=first.story();
  expect(parseChimeJournal(saved)).toMatchObject({completed:["margin"],marginTag:"vat"});
  first.unmount();

  const tonight=chooseTake(visit(1,previous.book),1,false);
  expect(playlist(tonight.book)[1]!.spin.ordinal).toBe(1);
  const replay=await readMargin(tonight,saved);
  expect(screen.getByText(/这一盘开桶啦/)).toBeVisible();
  expect(replay.story()).toBe(saved);
});
