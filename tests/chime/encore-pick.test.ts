import { expect, it } from "vitest";
import { begin, CORES, step } from "@/chime/campaign";
import { encore, variations } from "@/chime/lesson/encore";
import { notch, recommend, sameGesture, solves } from "@/chime/lesson/encore-pick";
import type { Core } from "@/chime/types";

function firstBreak(seed:number,core:Core="kitchen") {
  let s=begin(seed,core);
  for(let i=0;i<3;i++)s=step(step(s,{type:"pull"}),{type:"collect",action:"keep"});
  return s;
}

it("offers an earned move, never an automatic trigger, across all four starting cores",()=>{
  const seen=new Set<Core>();
  for(const core of CORES)for(let seed=1;seed<=32;seed++){
    const s=firstBreak(seed,core), take=recommend(s);
    if(!take)continue;
    const held=encore(s,take.core)!;
    seen.add(take.core);
    expect(take.core).not.toBe(core);
    const i=notch(take);
    expect(i).toBeGreaterThanOrEqual(0);
    const prev=held.tickets[i]!.effects.find(e=>e.source===take.core);
    const now=take.tickets[i]!.effects.find(e=>e.source===take.core);
    expect(now).toBeTruthy();
    if(take.core==="security"||take.core==="chapel"){
      expect(prev?.amount??0).toEqual(0);
      expect(now!.amount).toBeGreaterThan(0);
    }else expect(prev).toBeUndefined();
    expect(solves(held,held)).toBe(false);
  }
  expect(seen).toEqual(new Set(CORES));
});

it("explains an impossible cross-core bell press as holding and leaves unsolvable rests alone",()=>{
  const s=firstBreak(16);
  const demo=recommend(s)!;
  expect(demo.core).toBe("chapel");
  expect(demo.total).toBe(60);
  expect(sameGesture(s,demo,"kitchen")).toEqual(encore(s,"kitchen"));
  expect(sameGesture(s,demo,"chapel")).toEqual(demo);
  expect(recommend(firstBreak(123))).toBeUndefined();
});

it("does not credit a nudge for a bell line that welded without it",()=>{
  const s=firstBreak(30);
  const [held,...takes]=variations(s,"repair");
  const alsoWelds=takes.filter(t=>notch(t)===1&&t.tickets[1]!.effects.some(e=>e.source==="repair"));
  expect(alsoWelds.length).toBeGreaterThan(0);
  expect(alsoWelds.every(t=>!solves(t,held!))).toBe(true);
});
