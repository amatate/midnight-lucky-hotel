import { expect, it } from "vitest";
import { begin, preview, step, type Stay } from "@/chime/campaign";
import { gridAt, nudgeStops, score } from "@/chime/score";
import type { Action, Machine, Part } from "@/chime/types";

const dab=(...extras:Part[]):Machine=>({
  ...begin(1,"kitchen").machine,parts:["lacquer",...extras],paint:"dab"
});

it("rechecks the final grid after Lemon zest, not a transient bell line (147, Garden #5)",()=>{
  function bank(s:Stay,...moves:Action[]){
    for(const action of moves){
      s=step(step(s,{type:"pull"}),{type:"collect",action});
      expect(s.phase).not.toBe("choose");
    }
    return s;
  }
  let s=bank(begin(147,"kitchen"),0,"keep","keep");
  s=bank(step(s,{type:"install",part:"lacquer",paint:"dab"}),0,"keep","keep");
  s=bank(step(step(s,{type:"pay",index:0}),{type:"next"}),"keep","keep",2);
  s=bank(step(s,{type:"install",part:"infection"}),"keep");
  const draw=step(s,{type:"pull"});
  expect(draw.pending).toEqual([3,10,11]);
  expect(draw.machine.parts).toEqual(["lacquer","infection"]);
  expect(draw.machine.paint).toBe("dab");
  // Zest takes the center bell away. A right nudge no longer completes ↘.
  const result=preview(draw,2);
  expect(result.grid[1][1]).toBe("lemon");
  expect(result.grid[2][2]).toBe("lemon");
  expect(result.effects.map(e=>e.source)).toEqual(["base","kitchen","infection"]);
  expect(result.payout).toBe(18);
  expect(result.machine.used).not.toContain("lacquer");
  const paid=step(draw,{type:"collect",action:2});
  expect(paid.spins[4]).toMatchObject({effects:result.effects,payout:18,grid:result.grid});
});

for(const [stops,reel,lineId] of [
  [[2,1,0],0,"diagonal-up"],[[1,0,6],1,"bottom"],[[3,1,1],2,"diagonal-down"]
] as const)it("turns only the incoming fruit into a bell for "+lineId,()=>{
  const m=dab(),old=structuredClone(m);
  const physical=gridAt(m.reels,nudgeStops(m.reels,stops,reel));
  expect(["cherry","lemon"]).toContain(physical[reel][2]);
  const result=score(m,stops,reel,10,false,null);
  expect(result.grid[reel][2]).toBe("bell");
  expect(result.effects).toEqual([
    {source:"lacquer",amount:0,cells:[[reel,2]]},
    {source:"recheck",amount:15,cells:result.lines[0]!.cells}
  ]);
  expect(result.lines).toMatchObject([{lineId,symbol:"bell"}]);
  expect(result.payout).toBe(15);
  expect(result.machine.used).toContain("lacquer");
  expect(result.machine.reels).toEqual(old.reels);
  expect(m).toEqual(old);
});

it("does not repaint a paid fruit line with two Wilds or spend a dab on a miss",()=>{
  const m=dab();
  const paid=score(m,[2,2,6],0,10,false,null);
  expect(paid.lines).toMatchObject([{lineId:"bottom",symbol:"lemon"}]);
  expect(paid.grid.map(c=>c[2])).toEqual(["lemon","wild","wild"]);
  expect(paid.payout).toBe(9);
  for(const row of [paid,score(m,[0,0,0],1,10,false,null),score(m,[1,0,0],"keep",10,false,null)]){
    expect(row.effects.some(e=>e.source==="lacquer")).toBe(false);
    expect(row.machine.used).not.toContain("lacquer");
    expect(row.machine.reels).toEqual(m.reels);
  }
});

it("keeps the physical lemon win and counts the new bell diagonal once for both listeners",()=>{
  const result=score(dab("echo","curtain","hymn"),[2,3,0],0,10,true,"diagonal-up");
  expect(result.lines).toMatchObject([{lineId:"bottom",symbol:"lemon"},{lineId:"diagonal-up",symbol:"bell"}]);
  expect(result.effects.map(e=>[e.source,e.amount])).toEqual([
    ["base",9],["kitchen",0],["lacquer",0],["recheck",15],["echo",10],["curtain",6],["lamp",0]
  ]);
  expect(result.payout).toBe(40);
  expect(result.machine.fruit).toBe(2);
  expect(result.machine.hymn).toBe(false); // New bell lines are not natural.
  expect(result.machine.used).toEqual([]);
});

it("leaves the incoming cell to a primed tart even when the dab occupies the earlier slot",()=>{
  const ready={...dab("pastry"),pastry:true};
  const result=score(ready,[2,1,0],0,10,false,null);
  expect(result.grid[0][2]).toBe("wild");
  expect(result.effects.map(e=>e.source)).toEqual(["pastry","recheck"]);
  expect(result.lines).toMatchObject([{lineId:"diagonal-up",symbol:"bell"}]);
  expect(result.payout).toBe(15);
  expect(result.machine.pastry).toBe(false);
  expect(result.machine.used).not.toContain("lacquer");
});
