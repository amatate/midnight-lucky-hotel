import {expect,it} from "vitest";
import {translateFor} from "@/chime/copy";
import {receiptLine,recheckName} from "@/chime/feedback/status";
import {openStay,restore} from "@/chime/journal";
import {inscription} from "@/chime/keepsakes/inscription";
import {describeTake} from "@/chime/lesson/encore-lines";
import {rivetSpots} from "@/chime/rivet";
import {k,pass,play,record} from "./royal-route";

const zh=translateFor(false), en=translateFor(true);
const fit={type:"install",part:"rivet",rivetMode:"pin",slot:0} as const;

it("separates the new line from salvage on a re-pinned ticket and its saved key",()=>{
  const ready=play(openStay(11,"security"),k,k,k,fit);
  const left=play(ready,0);
  const ticket=left.stay.spins[3]!, mid=play(ready,1).stay.spins[3]!;
  expect([play(ready,k).stay.spins[3]!.payout,ticket.payout,mid.payout]).toEqual([12,27,18]);
  expect(receiptLine(ticket.effects,zh,ticket.before.paint,ticket.grid)).toBe("连线 6 · 回收 +6 · 回钉 +15");
  expect(receiptLine(mid.effects,en,mid.before.paint,mid.grid)).toBe("Lines 6 · Scrap +6 · Re-pin +6");
  expect(recheckName(ticket.effects,zh)).toBe("重验");
  const paid=play(left,k,k,{type:"pay",index:3});
  const card=restore(JSON.stringify(paid.book)).book.collection[0]!;
  expect(inscription(card,zh).heading).toBe("拨左轮 · 回钉补线");
  expect(inscription(card,zh).text).not.toMatch(/裂纹|两份/);
  expect(inscription(card,en).heading).toContain("Re-pin");
});

it("does not invent an extra scrap when a single blank and a nudge just cover salvage",()=>{
  const s=play(openStay(16,"security",4),k,k,k,fit,0).stay;
  const ticket=s.spins[3]!;
  expect([ticket.before.scrap,s.machine.scrap]).toEqual([0,0]);
  expect(describeTake(ticket,zh)).toBe("空白加拨齿回收 +36 · 回钉补线");
  expect(describeTake(ticket,en)).not.toMatch(/Split|1 left/);
});

it("keeps both a carried loose mark and the new pin on one Gramophone print",()=>{
  const s=play(openStay(1068,"security",4),k,record,k,k,{type:"install",part:"rivet",slot:0},
    k,k,0,{type:"rivetMode",rivetMode:"pin"},pass,1,k,k,{type:"pay",index:6});
  const card=restore(JSON.stringify(s.book)).book.collection[0]!;
  expect(rivetSpots(card.spin)).toEqual({split:[0,0],pin:[1,1]});
  expect(inscription(card,zh).heading).toContain("松钉与回钉");
  expect(describeTake(s.stay.spins[6]!,zh)).toMatch(/松钉拆出两份.*回钉补线/);
});

it("names the shared recheck only once when Watchmaker and Re-pin build the same line",()=>{
  const s=play(openStay(61,"security",4),k,k,k,{type:"install",part:"watchmaker",slot:0},
    k,k,k,{...fit,slot:1},0).stay;
  const ticket=s.spins[6]!;
  expect(ticket.payout).toBe(246);
  expect(receiptLine(ticket.effects,zh,ticket.before.paint,ticket.grid)).toBe("连线 36 · 加成 +120 · 重验 +90");
  expect(recheckName(ticket.effects,en,ticket.before.paint,ticket.grid)).toBe("Recheck");
});
