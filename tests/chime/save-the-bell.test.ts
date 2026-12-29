import { expect, it } from "vitest";
import { begin, canRing, cleared, met, preview, projectTicket, step, type Entry, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { saveTheBell } from "@/chime/feedback/save-the-bell";
import type { Action } from "@/chime/types";

const zh=translateFor(false),en=translateFor(true);
const project=(s:Stay,action:Action)=>projectTicket(s,action,preview(s,action));
const tip=(s:Stay,action:Action)=>saveTheBell(s,project(s,action),zh);
function opened(seed:number,ordinal:number,start:Entry=0){
  let s=begin(seed,"chapel",start);
  for(let i=1;i<=ordinal;i++){
    if(s.phase==="rest")s=step(s,{type:"install",part:null});
    s=step(s,{type:"pull"});
    if(i<ordinal)s=step(s,{type:"collect",action:"keep"});
  }
  return s;
}

it("compares the real one- and two-charge holds with a nudge on this glass",()=>{
  const first=opened(4,1),before=structuredClone(first);
  expect(tip(first,1)).toContain("原盘少 3 分 · 蓄钟 1/2");
  expect(tip(first,0)).toContain("原盘多 9 分 · 蓄钟 1/2");
  expect(tip(first,2)).toBeNull(); // 41 vs 15 is not a small trade.
  expect(first).toEqual(before);
  const double=opened(56,3);
  expect([double.machine.omen,project(double,"keep").machine.omen]).toEqual([0,2]);
  expect(tip(double,0)).toMatch(/少 9 分.*蓄满钟/);
  expect(tip(opened(1,3),2)).toContain("同分");
});

it("separates filling the bell from keeping this round's notch for a possible 7",()=>{
  const third=opened(2,3);
  expect(tip(third,0)).toMatch(/少 6 分.*蓄满钟/);
  expect(saveTheBell(third,project(third,0),en)).toMatch(/−6.*fill bell/);
  const fourth=opened(2,4);
  expect(fourth.machine.omen).toBe(2);
  expect(canRing(fourth)).toBe(false);
  expect(tip(fourth,1)).toMatch(/少 6 分.*留齿等 7/);
  expect(tip(opened(3,3),0)).toBeNull(); // Both moves refill the notch.
  const ring=opened(1,5,2);
  expect(canRing(ring)).toBe(true);
  expect(tip(ring,1)).toBeNull();
  expect(tip(ring,"chime")).toBeNull();
});

it("stays silent for a commission, payable room, recording chance or last slip",()=>{
  const window=opened(2,2,2);
  expect([met(project(window,"keep")),met(project(window,0))]).toEqual([false,true]);
  expect(tip(window,0)).toBeNull();
  const rent=opened(1,3);
  expect([cleared(project(rent,"keep")),cleared(project(rent,0))]).toEqual([false,true]);
  expect(tip(rent,0)).toBeNull();
  expect(tip(opened(2,1,4),2)).toBeNull();
  expect(tip(opened(352,6,2),0)).toBeNull();
});

it("accepts only an unbanked, legal Chapel nudge, not a stale slip or normal hold",()=>{
  const s=opened(4,1);
  expect(saveTheBell(s,s,zh)).toBeNull();
  expect(tip(s,"keep")).toBeNull();
  expect(saveTheBell(s,project(opened(2,1),1),zh)).toBeNull();
  const spent=step(step(s,{type:"collect",action:1}),{type:"pull"});
  expect(tip(spent,1)).toBeNull();
  expect(tip(step(begin(4,"kitchen"),{type:"pull"}),1)).toBeNull();
});
