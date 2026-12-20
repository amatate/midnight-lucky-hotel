import { describe, expect, it } from "vitest";
import { begin, step, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { fieldNote } from "@/chime/lesson/encore-follow";
import type { Core, Action } from "@/chime/types";
import type { StopSet } from "@/core/types";

const zh=translateFor(false),en=translateFor(true);
const pass={type:"install",part:null} as const;
const switchTo=(s:Stay,core:Core)=>step(step(s,{type:"core",core}),pass);
type Spin=[stops:StopSet,action?:Action];
const quiet:Spin=[[0,1,0]];
function play(s:Stay,first=quiet,second=quiet,third=quiet){
  for(const [stops,action="keep"] of [first,second,third]){
    const draw=step(s,{type:"pull"});
    expect(draw.phase).toBe("choose");
    s=step({...draw,pending:stops},{type:"collect",action});
  }
  return s;
}

describe("First field note after a real core change",()=>{
  it("only credits the first full round and its salvage, despite a later fitting and other prizes",()=>{
    const start=play(begin(84,"kitchen",4));
    const fitted=switchTo(start,"security");
    const field=play(fitted,[[0,1,0],2]);
    expect(field.phase).toBe("rest");
    expect(field.spins[3]!.payout).toBeGreaterThan(36);
    expect(fieldNote(field,zh)).toBe("赤音：三盘光靠回收就拿了 36 分。记上！");
    expect(fieldNote(step(field,{type:"core",core:"repair"}),en)).toContain("Akane: Salvage alone: +36");
    for(const other of [start,fitted,step(field,pass),play(step(field,pass)),step(field,{type:"leave"})])
      expect(fieldNote(other,zh)).toBeUndefined();
  });

  it("separates a one-spin Wild and its recheck from permanent welds and fees",()=>{
    const fitted=switchTo(play(begin(11)),"repair");
    const spot=play(fitted,[[0,1,2],0]);
    expect(spot.phase).toBe("bill");
    expect(spot.spins[3]!.effects).toContainEqual(expect.objectContaining({source:"recheck",amount:6}));
    expect(fieldNote(spot,zh)).toContain("莉卡：只焊了临时百搭");
    expect(fieldNote(play(fitted,[[0,1,0],0]),en)).toContain("Rika: 1 new permanent Wild");
    expect(fieldNote(play(fitted),zh)).toContain("把铃拨进最底行");
  });

  it("names Twin stem when it opens the vat, and only quotes bell money if rung",()=>{
    const start=play(begin(9,"security"));
    const fit=switchTo(start,"kitchen");
    const twins=play({...fit,machine:{...fit.machine,parts:["twins"]}},[[0,1,1]]);
    expect(fieldNote(twins,en)).toBe("Suzu: Twin stem popped the lid! Vat total +20.");
    const chapel=switchTo(start,"chapel");
    expect(fieldNote(play(chapel),zh)).toContain("钟已满，还没响");
    expect(fieldNote(play(chapel,quiet,quiet,[[5,0,0],"chime"]),en)).toContain("Celeste: Three beats. A bell solo worth +45");
  });
});
