import {expect,it} from "vitest";
import {BASE_REELS} from "@/content/base-machine";
import {translateFor} from "@/chime/copy";
import {spareRisk} from "@/chime/feedback/spare-risk";
import {score} from "@/chime/score";
import {newMachine,type Machine} from "@/chime/types";

const zh=translateFor(false),en=translateFor(true);

it("warns only for the outgoing part with a one-spin Wild ready",()=>{
  const m:Machine={...newMachine("kitchen",BASE_REELS),parts:["hymn","pastry","sugar","warmth"],fruit:2};
  const bells=score(m,[1,1,0],"keep",10,true,null).machine;
  expect(spareRisk(bells,"hymn",zh)).toContain("首个 7");
  expect(spareRisk(bells,"pastry",en)).toBeUndefined();
  const tart=score(m,[1,0,0],"keep",10,true,null).machine;
  // Switching cores can stop another tart baking, not the one already ready.
  const switched:Machine={...tart,core:"chapel"};
  expect(spareRisk(switched,"pastry",en)).toContain("nudged fruit");
  expect(score(switched,[2,1,0],0,10,false,null).grid[0][2]).toBe("wild");
  const benched=score({...switched,parts:["hymn","sugar","warmth","echo"]},[2,1,0],0,10,false,null);
  expect(benched.grid[0][2]).not.toBe("wild");
  expect(benched.machine.pastry).toBe(false);
  expect(spareRisk({...tart,warmth:true},"warmth",zh)).toBeUndefined();
  expect(spareRisk({...tart,sugar:2},"sugar",zh)).toBeUndefined();
});

it("counts a leftmost loose mark even after switching to Re-pin, only on Security",()=>{
  const m:Machine={...newMachine("security",BASE_REELS),parts:["rivet","warmth","echo","supper"]};
  expect(spareRisk(m,"rivet",zh)).toBeUndefined();
  const marked=score(m,[0,0,1],0,10,true,null).machine;
  const pin:Machine={...marked,rivetMode:"pin"};
  expect(spareRisk(pin,"rivet",zh)).toContain("第 1 列");
  expect(spareRisk(pin,"rivet",en)).toContain("reel 1");
  expect(spareRisk({...pin,core:"repair"},"rivet",en)).toBeUndefined();
  const next=score(pin,[2,0,0],"keep",10,false,null);
  expect(next.effects.some(e=>e.source==="rivet")).toBe(true);
  expect(spareRisk(next.machine,"rivet",en)).toBeUndefined();
});
