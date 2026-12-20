import { describe, expect, it } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import type { StopSet } from "@/core/types";
import { CORES, type Ticket } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { score, type Rules } from "@/chime/score";
import { newMachine, type Action, type Core, type Machine } from "@/chime/types";
import { describeTake, invite } from "@/chime/lesson/encore-lines";

const zh=translateFor(false),en=translateFor(true);
const opening:StopSet=[0,1,0];
function take(core:Core,action:Action,patch:Partial<Machine>={},stops=opening,ordinal=1,gear=true,rules:Rules=10):Ticket{
  const before={...newMachine(core,BASE_REELS),...patch};
  const {machine:_,...slip}=score(before,stops,action,10,ordinal%3===0,null,gear,rules);
  return {...slip,before,ordinal,gear,action,stops,lamp:null};
}

describe("Encore · trial voices and actual receipts",()=>{
  it("invites through four current speakers with a short, playable tip",()=>{
    expect(CORES.map(c=>invite(c,zh).name)).toEqual(["铃音","赤音","莉卡","瑟蕾丝"]);
    expect(CORES.map(c=>invite(c,en).name)).toEqual(["Suzu","Akane","Rika","Celeste"]);
    for(const c of CORES){
      const cn=invite(c,zh),english=invite(c,en);
      expect(cn.line).toContain("三盘");
      expect(cn.line.length).toBeLessThanOrEqual(21);
      expect(cn.tip.length).toBeLessThanOrEqual(27);
      expect(english.line.length).toBeLessThanOrEqual(48);
      expect(english.tip.length).toBeLessThanOrEqual(58);
    }
  });

  it("distinguishes the scoop that opens the vat from the first scoop in a new one",()=>{
    expect(describeTake(take("kitchen",2),zh)).toContain("2/3");
    expect(describeTake(take("kitchen",2,{fruit:2}),zh)).toBe("开桶 +20");
    const cherry:StopSet=[0,1,1];
    expect(describeTake(take("kitchen","keep",{parts:["twins"]},cherry),en)).toBe("Twin stem opened the vat +20");
    expect(describeTake(take("kitchen","keep",{parts:["twins"],fruit:2},cherry),zh)).toBe("开桶 +20，新桶又添一勺");
    expect(describeTake(take("kitchen","keep"),en)).toBe("No base fruit line");
  });

  it("counts physical blanks even if a watchmaker later patches them",()=>{
    expect(describeTake(take("security","keep",{},[2,1,0]),zh)).toBe("空白攒一份料");
    expect(describeTake(take("security",0),en)).toBe("Nudge · one scrap saved");
    const patched=take("security",2,{parts:["watchmaker"]});
    expect(patched.grid.flat()).not.toContain("blank");
    expect(describeTake(patched,zh)).toBe("空白加拨齿回收 +6");
    expect(describeTake(take("security","keep",{},[2,4,1]),en)).toContain("salvage +6 · 1 left");
    expect(describeTake(take("security","keep",{parts:["rivet"],rivet:0},[2,1,0]),zh)).toContain("松钉拆出两份回收 +6");
  });

  it("distinguishes a physical bell line from a spot weld and a capped fee",()=>{
    expect(describeTake(take("repair",0),zh)).toBe("铃线焊成永久百搭");
    expect(describeTake(take("repair",0,{silver:2}),en)).toContain("bell fee +8");
    const temporary=take("repair",0,{},[0,0,0]);
    expect(describeTake(temporary,en)).toContain("one-spin Wild");
    expect(describeTake(temporary,zh)).toContain("只管这盘");
    expect(describeTake(take("repair","keep"),zh)).toBe("这盘没焊上");
  });

  it("distinguishes charging from ringing, including old-rule diagonals and saved notches",()=>{
    const diagonal:StopSet=[1,1,0];
    expect(describeTake(take("chapel","keep",{},diagonal),zh)).toBe("斜线留齿，蓄钟 1/2");
    expect(describeTake(take("chapel","keep",{},diagonal,1,true,9),en)).toBe("No charge this spin");
    expect(describeTake(take("chapel","keep",{},diagonal,3),zh)).toBe("末盘留齿，蓄钟 1/2");
    expect(describeTake(take("chapel","keep",{},opening,3),en)).toBe("Miss + saved notch · bell 2/2");
    expect(describeTake(take("chapel","keep",{},opening,3,false),zh)).toBe("没中基础线，蓄钟 1/2");
    expect(describeTake(take("chapel","keep",{omen:1},opening,3),zh)).toContain("2/2");
    expect(describeTake(take("chapel","keep",{omen:2},[5,0,0],2,false),en)).toBe("Bell full, no notch");
    expect(describeTake(take("chapel","chime",{omen:2},[5,0,0]),zh)).toBe("用齿敲钟 +45");
  });
});
