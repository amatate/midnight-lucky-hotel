/** @jsxImportSource react */
import {cleanup,render} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {begin,cleared,met,step,total,type Stay} from "@/chime/campaign";
import {roomOpportunity,opportunityCue} from "@/chime/feedback/decision";
import {MissionPlate} from "@/chime/feedback/MissionPlate";
import {translateFor} from "@/chime/copy";

afterEach(cleanup);
const zh=translateFor(false),en=translateFor(true);
const hold={type:"collect",action:"keep"} as const;
function draw(room:number,seed:number,n:number){
  let s:Stay={...begin(seed),room,bag:100};
  for(let i=1;i<=n;i++){
    if(s.phase==="rest")s=step(s,{type:"install",part:null});
    s=step(s,{type:"pull"});
    if(i<n)s=step(s,hold);
  }
  expect(s.phase).toBe("choose");
  return s;
}

it("hints at a possible pair but never names the reel or spends a notch",()=>{
  const s=draw(1,4,2);
  const raw=JSON.stringify(s);
  expect(roomOpportunity(s,"keep")).toBe("pair");
  expect(opportunityCue(roomOpportunity(s,1),1,en)).toBe("Try another reel for both");
  expect(roomOpportunity(s,0)).toBeNull();
  expect(roomOpportunity({...s,gear:false},"keep")).toBeNull();
  expect(met(step(s,hold))).toBe(false);
  expect(met(step(s,{type:"collect",action:0}))).toBe(true);
  expect(JSON.stringify(s)).toEqual(raw);
});

it("does not steer a Royal guest into giving up rent or a free notch just for a seal",()=>{
  for(const seed of [16,25]){
    const s=draw(6,seed,1);
    const nudge=step(s,{type:"collect",action:1});
    expect(met(nudge,1)).toBe(true);
    expect(total(nudge)).toBe(60);
    expect(total(step(s,hold))).toBe(seed===16?60:90);
    expect(roomOpportunity(s,"keep")).toBeNull();
  }
});

it("checks both commissions AND the actual allowance on the Royal last slip",()=>{
  const s=draw(6,107,9);
  expect(total(s)).toBe(1530);
  expect(cleared(step(s,hold))).toBe(false);
  expect(roomOpportunity(s,"keep")).toBe("finish");
  expect(roomOpportunity(s,1)).toBe("finish");
  expect(roomOpportunity(s,0)).toBeNull();
  expect(cleared(step(s,{type:"collect",action:0}))).toBe(true);
  const poor={...s,spins:s.spins.map(ticket=>({...ticket,payout:0}))};
  expect(roomOpportunity(poor,"keep")).toBeNull();
});

it("replaces spent seal slots with the unbanked gap; a redraw removes the allowance",()=>{
  const s=draw(6,45,8);
  const projected=step(s,hold);
  expect(total(projected)).toBe(1380);
  const view=render(<MissionPlate s={s} next={projected} t={zh}/>);
  expect(view.container).toHaveTextContent("收下：补后差 270 · 余 1 盘");
  view.rerender(<MissionPlate s={s} next={{...projected,exchanged:true}} t={en}/>);
  expect(view.container).toHaveTextContent("Bank: Short 370 · 1 left");
  expect(view.container.textContent).not.toMatch(/\p{Script=Han}/u);
  expect(s.bag).toBe(100);
});
