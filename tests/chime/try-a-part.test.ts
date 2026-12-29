import { expect,it } from "vitest";
import { preview,projectTicket,type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { fitReading,jarTrade,tryPart } from "@/chime/feedback/try-a-part";
import { openStay } from "@/chime/journal";
import type { Action } from "@/chime/types";
import { k, pass, play, pull, ring } from "./royal-route";

const zh=translateFor(false),en=translateFor(true);
const ticket=(s:Stay,action:Action=k)=>projectTicket(s,action,preview(s,action)).spins.at(-1)!;
const paint={type:"install",part:"lacquer",paint:"dab"} as const;
const treat={type:"install",part:"pastry"} as const;
const twins={type:"install",part:"twins"} as const;
const trade=(s:Stay,a:Action,t=zh)=>jarTrade(s,preview(s,k),projectTicket(s,a,preview(s,a)),t);

it("offers a dab without naming the reel; distinguishes the hold from the bare nudge",()=>{
  const s=play(openStay(37,"kitchen"),k,k,k,paint,pull).stay;
  const held=ticket(s),right=ticket(s,2);
  expect([held.payout,right.payout]).toEqual([6,15]);
  expect(tryPart(s,held,zh)).toBe("点漆能补铃线 · 点一列试拨");
  expect(tryPart(s,right,zh)).toBeNull();
  expect(fitReading(s,right,zh)).toBe("同拨 · 不装 0 → 点漆 15");
  expect(fitReading(s,right,en)).toBe("Same nudge · Without 0 → Dab 15");
  expect(fitReading(s,held,zh)).toBeNull();
  expect(trade(s,2)).toBe("原盘多攒1格果酱 · 拨多得9分");
  expect(trade(s,2,en)).toBe("Hold: 1 more jam · Nudge: +9 pts");
  expect(trade(s,k)).toBeNull();
});

it("compares the actual jam kept and both ways of opening a vat with Twin stem",()=>{
  const fourth=(seed:number)=>play(openStay(seed,"kitchen"),k,k,k,twins,pull).stay;
  expect(trade(fourth(4),0)).toBe("原盘多攒1格果酱 · 拨多得12分");
  expect(trade(fourth(4),1)).toBe("原盘多攒2格果酱 · 拨少得6分");
  expect(trade(fourth(47),0)).toBe("原盘开桶 · 拨少得29分");
  expect(trade(fourth(23),0)).toBe("原盘开桶留1格 · 拨少得26分");
  expect(trade(fourth(24),1)).toBe("原盘开桶后多留1格 · 拨多得3分");
});

it("does not displace the fitting proof when jam is unchanged or on another core",()=>{
  const fourth=(seed:number)=>play(openStay(seed,"kitchen"),k,k,k,paint,pull).stay;
  expect(trade(fourth(4),0)).toBeNull();
  expect(trade(fourth(25),0)).toBeNull();
  expect(trade(fourth(194),0)).toBe("原盘多攒1格果酱 · 得分相同");
  expect(trade(play(openStay(2,"chapel"),k,k,k,pass,k,pull).stay,ring)).toBeNull();
});

it("shows delayed gains and losses on the slip affected, not on the first trigger",()=>{
  const stem=play(openStay(4,"kitchen"),k,k,k,{type:"install",part:"twins"},k,k,pull).stay;
  expect(fitReading(stem,ticket(stem),zh)).toBe("这盘 · 不装 6 → 双生枝 26");
  const coat=play(openStay(37,"kitchen"),k,k,k,{...paint,paint:"coat"},k,k,pull).stay;
  expect(fitReading(coat,ticket(coat),zh)).toMatch(/不装 \d+ → 黄铜漆 \d+/);
  expect(tryPart(coat,ticket(coat),zh)).toBeNull();
});

it("offers the tart only when the visible fruit can make a win and never promises rivet money",()=>{
  const tart=play(openStay(3,"kitchen"),k,k,k,treat,k,k,pull).stay;
  expect(tryPart(tart,ticket(tart),zh)).toContain("点心能补线");
  const loose={type:"install",part:"rivet"} as const;
  const rivet=play(openStay(6,"security"),k,k,k,loose,k,pull).stay;
  expect(tryPart(rivet,ticket(rivet),zh)).toContain("下盘看同列空白");
  const last=play(openStay(6,"security"),k,k,k,loose,k,k,pull).stay;
  expect(tryPart(last,ticket(last),zh)).toBeNull();
});
