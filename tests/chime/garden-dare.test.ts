import { expect, it } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import { CORES, canRing, pair } from "@/chime/campaign";
import { gardenDare } from "@/chime/lesson/garden-dare";
import { score, type Rules } from "@/chime/score";
import { newMachine, type Lamp, type Machine } from "@/chime/types";

const directions=["diagonal-up","diagonal-down"] as const;
function check(m:Machine,lamp:Lamp,rules:Rules,sample=false){
  const original=structuredClone(m);
  const dare=gardenDare(m,lamp,rules);
  const {tickets,answer,rival}=dare;
  expect(dare.sample).toBe(sample);
  const {before,stops}=answer;
  expect(before).toEqual(sample?newMachine(m.core,BASE_REELS):original);
  expect(before).not.toBe(m);
  expect(before.parts).not.toBe(m.parts);
  expect(before.used).not.toBe(m.used);
  before.reels.forEach((strip,i)=>{
    expect(strip).not.toBe(m.reels[i]);
    expect(stops[i]).toBeLessThan(strip.length);
  });
  const ring=canRing({machine:before,pending:stops,gear:true});
  expect(tickets.map(t=>t.action)).toEqual(["keep",0,1,2,...(ring?["chime"]:[])]);
  const last=rules===9&&m.core==="chapel";
  for(const t of tickets){
    const {machine:_,...actual}=score(before,stops,t.action,20,last,lamp,true,rules);
    expect(t).toEqual({...actual,stops,before,action:t.action,ordinal:last?3:1,gear:true,lamp});
    if(pair(t))expect(t.payout).toBeLessThan(rival.payout);
  }
  expect(rival).toBe(tickets.reduce((a,b)=>b.payout>a.payout?b:a));
  expect(pair(rival)).toBe(false);
  expect(tickets.filter(pair)).toContain(answer);
  expect(gardenDare(m,lamp,rules)).toEqual(dare);
  expect(m).toEqual(original);
  return dare;
}

for(const rules of [9,10] as const)for(const lamp of directions){
  it(`gives every stock core a different winning move · ${lamp} c${rules}`,()=>{
    const actions=CORES.map(core=>{
      const {tickets,answer,rival}=check(newMachine(core,BASE_REELS),lamp,rules);
      expect(tickets.filter(pair)).toHaveLength(1);
      expect(answer.effects.some(e=>e.source===core)).toBe(true);
      expect(rival.payout-answer.payout).toBeGreaterThanOrEqual(20);
      return answer.action;
    });
    expect(new Set(actions).size).toBe(4);
  });
  it(`falls back explicitly on an unwinnable edited tape · ${lamp} c${rules}`,()=>{
    const blank=Array<"blank">(10).fill("blank");
    for(const core of CORES)check({...newMachine(core,[blank,blank,blank]),parts:["echo"]},lamp,rules,true);
  });
}

it("includes a legal ring when full and keeps an accessory solution on the real machine",()=>{
  const m={...newMachine("chapel",BASE_REELS),omen:2};
  expect(check(m,"diagonal-down",10).answer.action).toBe("chime");
  const fitted=check({...m,parts:["supper"]},"diagonal-up",10);
  expect(fitted.answer.effects.some(e=>e.source==="supper")).toBe(true);
  expect(fitted.rival.action).toBe("chime");
  // No stock ↗ win can ring a full bell and still score less than the rival.
  expect(check(m,"diagonal-up",10,true).answer.before.omen).toBe(0);
});

it("retains fitted state, existing welds and a shortened strip without mutating them",()=>{
  const m=newMachine("repair",BASE_REELS);
  const [a,b,c]=m.reels;
  check({...m,reels:[["wild",...a.slice(1,10)],b,c],silver:1,parts:["hymn","echo"],
    used:["echo"],hymn:true,rooted:true},"diagonal-up",10);
});
