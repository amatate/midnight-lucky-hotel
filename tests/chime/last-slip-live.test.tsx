import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { resume } from "./resume-screen";
import { cleared, total } from "@/chime/campaign";
import { openStay, readSession } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";
import { k, next, pass, pay, play, pull, record, ring } from "./royal-route";

const language=getLanguage();
afterEach(()=>{
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setLanguage(language,false);
});

const garden=(seed:number)=>play(openStay(seed,"kitchen"),
  k,k,k,pass,k,k,k,pay,next,k,k,k,pass,k,k,k,pass,k,k,pull);
const button=(name:RegExp)=>screen.getByRole("button",{name});

function swipeReel(name=/^第1轮:/){
  const reel=button(name);
  const pointer={pointerId:7,pointerType:"touch",isPrimary:true,button:0,clientX:50};
  fireEvent.pointerDown(reel,{...pointer,clientY:162});
  fireEvent.pointerMove(reel,{...pointer,clientY:112});
  fireEvent.pointerUp(reel,{...pointer,clientY:66});
  // The compatibility click following a touch must not confirm this preview.
  fireEvent.click(reel,{detail:1});
}

it("pauses a small swipe against a full bell, but an intentional second swipe still commits once",()=>{
  const open=play(openStay(2,"chapel"),k,k,k,pass,pull);
  const writes=resume(open);
  swipeReel(/^第2轮:/);
  expect(document.querySelector(".c-strip")).toHaveTextContent("原盘少 6 分 · 留齿等 7");
  expect(writes).toHaveLength(0);
  fireEvent.click(button(/复原/));
  expect(readSession()).toEqual(open);
  swipeReel(/^第2轮:/);
  swipeReel(/^第2轮:/);
  expect(writes).toHaveLength(1);
  expect(readSession()).toEqual(play(open,{type:"collect",action:1}));
});

it("does not hold up a winning swipe that already secures the room fee",()=>{
  const writes=resume(play(openStay(2,"chapel"),k,k,k,pass,pull));
  swipeReel();
  expect(writes).toHaveLength(1);
  expect(readSession()!.stay.spins.at(-1)).toMatchObject({ordinal:4,action:0,payout:33});
});

it("keeps Ring discoverable after a losing swipe hides the button on the final ticket",()=>{
  const open=play(openStay(20,"chapel"),k,k,k,pass,k,k,pull);
  const writes=resume(open);
  expect(document.querySelector(".c-strip")).toHaveTextContent("原盘过不了 · 敲钟能过");
  swipeReel();
  expect(document.querySelector(".c-strip")).toHaveTextContent("这手过不了 · 复原再敲钟");
  expect(screen.queryByRole("button",{name:/敲钟 \+45/})).toBeNull();
  fireEvent.click(button(/^× 复原$/));
  fireEvent.click(button(/敲钟 \+45/));
  expect(writes).toHaveLength(0);
  expect(document.querySelector(".c-strip")).not.toHaveTextContent("过不了");
  fireEvent.click(button(/^敲钟$/));
  expect(writes).toHaveLength(1);
  expect(readSession()!.stay.spins.at(-1)).toMatchObject({action:"chime",payout:45});
  expect(cleared(readSession()!.stay)).toBe(true);
});

it("offers a lasting weld without naming the one reel that pays the bill",()=>{
  const writes=resume(play(openStay(52,"repair"),k,1,k,pass,k,k,pull));
  expect(document.querySelector(".c-strip")).toHaveTextContent("试拨让盘里的铃连线");
  fireEvent.click(button(/↑ 右/));
  expect(button(/预览.*61/)).toBeEnabled();
  expect(document.querySelector(".c-strip")).toHaveTextContent("焊进轮带");
  expect(writes).toHaveLength(0);
});

it("lets a guest choose the signature over the lasting weld without guiding them into it",()=>{
  const writes=resume(play(openStay(16,"repair"),pull));
  expect(button(/↑ 右/)).not.toHaveAttribute("data-note");
  expect(button(/↑ 右/)).not.toHaveAttribute("data-bell");
  swipeReel(/^第3轮:/);
  expect(button(/合拍册.*永久焊/)).toBeEnabled();
  expect(writes).toHaveLength(0);
  fireEvent.click(button(/^× 复原$/));
  expect(button(/原盘.*21/)).toBeEnabled();
  expect(writes).toHaveLength(0);
});

it("shows the jam lost on this nudge in place of a second comparison between point totals",()=>{
  const writes=resume(play(openStay(37,"kitchen"),k,k,k,{type:"install",part:"lacquer",paint:"dab"},pull));
  fireEvent.click(button(/↑ 右/));
  expect(button(/预览.*6.*15/)).toBeEnabled();
  expect(document.querySelector(".c-strip")).toHaveTextContent("原盘多攒1格果酱 · 拨多得9分");
  expect(writes).toHaveLength(0);
});

it("lets the guest cancel a losing Garden swipe and pay with the original ticket",()=>{
  const open=garden(23);
  const writes=resume(open);
  swipeReel();
  expect(screen.getByText(/复原可过关/)).toBeVisible();
  expect(button(/^第1轮:/)).toHaveAttribute("aria-pressed","true");
  expect(button(/预览\s*100\s*→\s*0/)).toBeEnabled();
  fireEvent.click(button(/复原/));
  expect(button(/^第1轮:/)).toHaveAttribute("aria-pressed","false");
  expect(screen.queryByText(/复原可过关/)).toBeNull();
  expect(readSession()).toEqual(open);
  expect(writes).toHaveLength(0);
  fireEvent.click(button(/^收下这一盘$/));
  act(()=>vi.advanceTimersByTime(200));
  expect(writes).toHaveLength(1);
  fireEvent.click(button(/交房费 · 烫印/));
  expect(writes).toHaveLength(2);
  expect(readSession()?.stay.cards.at(-1)).toMatchObject({room:1,total:212,topup:8});
});

it("requires a second deliberate swipe to give up a payable Panorama bill",()=>{
  const open=play(garden(5),{type:"collect",action:k},pay,next,k,k,k,pass,k,k,pull);
  const writes=resume(open);
  swipeReel();
  expect(screen.getByText(/复原可过关/)).toBeVisible();
  expect(writes).toHaveLength(0);
  expect(readSession()).toEqual(open);
  swipeReel();
  expect(writes).toHaveLength(1);
  const bill=readSession()!.stay;
  expect(bill.phase).toBe("bill");
  expect(bill.spins.at(-1)).toMatchObject({ordinal:6,action:0,payout:0});
  expect(total(bill)).toBe(150);
  expect(cleared(bill)).toBe(false);
});

it("banks a lower but still payable Standard ticket on the first swipe",()=>{
  const writes=resume(play(openStay(4,"kitchen"),k,k,k,pass,k,k,pull));
  swipeReel();
  expect(writes).toHaveLength(1);
  const bill=readSession()!.stay;
  expect(bill.phase).toBe("bill");
  expect(bill.spins.at(-1)?.action).toBe(0);
  expect(total(bill)).toBe(62);
  expect(cleared(bill)).toBe(true);
});

it("previews a swipe that would discard the last recordable slip, then lets #8 answer on #9",()=>{
  const open=play(openStay(190,"kitchen",4),k,k,k,pass,k,k,k,pass,k,pull);
  const writes=resume(open);
  swipeReel(/^第3轮:/);
  expect(writes).toHaveLength(0);
  expect(readSession()).toEqual(open);
  expect(button(/预览\s*72\s*→\s*0/)).toBeEnabled();
  fireEvent.click(button(/复原/));
  fireEvent.click(button(/^收下这一盘$/));
  act(()=>vi.advanceTimersByTime(200));
  expect(readSession()!.stay.recording).toBeNull();
  fireEvent.click(button(/录下这一盘.*72/));
  expect(readSession()!.stay.recording).toBe(7);
  fireEvent.click(button(/^拉动一转$/));
  act(()=>vi.advanceTimersByTime(200));
  fireEvent.click(button(/^收下这一盘$/));
  const bill=readSession()!.stay;
  expect(bill.spins.at(-1)).toMatchObject({ordinal:9,action:k,payout:210});
  expect(total(bill)).toBe(1032);
  expect(cleared(bill)).toBe(true);
});

it("does not block the same eighth swipe when the recording is already matched",()=>{
  const open=play(openStay(190,"kitchen",4),k,record,k,k,pass,k,k,k,pass,k,pull);
  const writes=resume(open);
  swipeReel(/^第3轮:/);
  expect(writes).toHaveLength(1);
  expect(readSession()!.stay.spins.at(-1)).toMatchObject({ordinal:8,action:2,payout:0});
});

it("warns before ringing away Twin Star's natural star even though Ring pays more",()=>{
  const open=play(openStay(2431,"chapel",4),
    k,record,k,k,pass,k,k,k,pass,k,k,k,pay,next,ring,k,k,pass,k,k,pull);
  const writes=resume(open,"en");
  fireEvent.click(button(/^Ring \+/));
  expect(screen.getByText(/Cancel to clear/)).toBeVisible();
  expect(button(/^Ring bell$/)).toBeEnabled();
  fireEvent.click(button(/Cancel/));
  expect(writes).toHaveLength(0);
  fireEvent.click(button(/^Bank prize$/));
  expect(writes).toHaveLength(1);
  const bill=readSession()!.stay;
  expect(total(bill)).toBe(688);
  expect(cleared(bill)).toBe(true);
});
