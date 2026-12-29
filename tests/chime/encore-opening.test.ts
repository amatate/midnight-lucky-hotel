import { expect, it } from "vitest";
import { begin, CORES, step, total, type Stay } from "@/chime/campaign";
import { encore } from "@/chime/lesson/encore";
import { demonstration, recommend, sameGesture } from "@/chime/lesson/encore-pick";
import type { Action } from "@/chime/types";

function round(s:Stay, first:Action="keep"){
  for(const action of [first,"keep","keep"] as const){
    s=step(step(s,{type:"pull"}),{type:"collect",action});
  }
  return s;
}

it("teaches the opening core's advantage over both banking and making the same move",()=>{
  const s=round(begin(2));
  expect(total(s)).toBe(6);
  const highest=encore(s,"security",0,0)!;
  expect([highest.total,sameGesture(s,highest,"kitchen")!.total]).toEqual([24,32]);
  const answer=recommend(s)!;
  expect(answer).toEqual(encore(s,"security",0,1));
  expect([answer.total,sameGesture(s,answer,"kitchen")!.total]).toEqual([18,6]);
  const changed=step(s,{type:"core",core:"repair"});
  expect(demonstration(changed,"security")).toEqual(answer);
});

it("falls back to the highest solving score when the cheaper move cannot beat the bank",()=>{
  const s=round(begin(2),0);
  expect(total(s)).toBe(32);
  expect(demonstration(s,"security")).toEqual(encore(s,"security",0,0));
});

it("retains every seed 6 practice answer regardless of the starting core",()=>{
  const scores={kitchen:9,security:12,repair:21,chapel:45};
  for(const original of CORES){
    const house=round(begin(6,original));
    for(const core of CORES)if(core!==original){
      expect(demonstration(house,core)?.total).toBe(scores[core]);
    }
  }
});

it("keeps Garden's original priority even when a lower-scoring nudge beats both comparisons",()=>{
  const standard=round(step(round(begin(1)),{type:"install",part:null}));
  const s=round(step(step(standard,{type:"pay",index:0}),{type:"next"}));
  expect(s.room).toBe(1);
  const alternative=encore(s,"security",0,0)!;
  expect([total(s),alternative.total,sameGesture(s,alternative,"kitchen")!.total]).toEqual([24,36,24]);
  expect(demonstration(s,"security")).toEqual(encore(s,"security",0,1));
});
