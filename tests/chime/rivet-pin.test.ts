import {expect,it} from "vitest";
import {BASE_REELS} from "@/content/base-machine";
import {preview,projectTicket,type Stay} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {flightOf,pinCue} from "@/chime/feedback/PinFlight";
import {fitReading} from "@/chime/feedback/try-a-part";
import {openStay} from "@/chime/journal";
import {rivetSpots} from "@/chime/rivet";
import {score} from "@/chime/score";
import {newMachine,type Action,type Machine} from "@/chime/types";
import {k,play,pull} from "./royal-route";

const zh=translateFor(false);
const rivet={type:"install",part:"rivet",rivetMode:"pin"} as const;
const fourth=(seed:number)=>play(openStay(seed,"security"),k,k,k,rivet,pull);
const ticket=(s:Stay,a:Action)=>projectTicket(s,a,preview(s,a)).spins.at(-1)!;
const pin:Machine={...newMachine("security",BASE_REELS),parts:["rivet"],rivetMode:"pin"};

it("previews the departing reel, then commits exactly that move without changing the strip",()=>{
  const pending=fourth(11),s=pending.stay;
  const [keep,left,middle,right]=([k,0,1,2] as const).map(a=>ticket(s,a));
  expect([keep!.payout,left!.payout,middle!.payout,right!.payout]).toEqual([12,27,18,6]);
  expect(pinCue(s,keep!,zh)).toContain("哪颗顶格");
  expect(flightOf(left)).toEqual({from:0,to:[2,1]});
  expect(flightOf(middle)).toEqual({from:1,to:[2,1]});
  expect([left!.grid[2][1],middle!.grid[2][1]]).toEqual(["bell","cherry"]);
  expect(flightOf(right)).toBeUndefined();
  expect(fitReading(s,left!,zh)).toBe("同拨 · 不装 12 → 回钉 27");
  const result=play(pending,{type:"collect",action:0}).stay;
  expect(result.spins.at(-1)).toEqual(left);
  expect(result.machine.reels).toEqual(s.machine.reels);
  expect(result.machine.rivet).toBeNull();
  expect(s.gear).toBe(true);
  expect(result.gear).toBe(false);
});

it("doesn't prompt a nudge that loses points or reach past the open ticket",()=>{
  const s=fourth(175).stay;
  expect(ticket(s,k).payout).toBe(35);
  expect(([0,1,2] as const).some(a=>flightOf(ticket(s,a)))).toBe(true);
  expect(pinCue(s,ticket(s,k),zh)).toBeNull();
  const good=fourth(11).stay;
  expect(pinCue({...good,gear:false},ticket(good,k),zh)).toBeNull();
  expect(pinCue({...good,pending:null},ticket(good,k),zh)).toBeNull();
});

it("counts the new line just once, with normal Echo and Encore bonuses and no legacy pin",()=>{
  const m:Machine={...pin,parts:["rivet","echo","curtain"]};
  const x=score(m,[9,1,2],0,10,false,null);
  expect(x.effects.map(e=>[e.source,e.amount])).toEqual([
    ["base",6],["security",6],["rivet",0],["recheck",15],["echo",10],["curtain",6]
  ]);
  expect(x.payout).toBe(43);
  expect(score(m,[9,1,2],0,10,false,null,true,9).payout).toBe(12);
  expect(rivetSpots(score({...m,core:"chapel"},[9,1,2],0,10,false,null)).pin).toBeUndefined();
});

it("resolves an old crack and a re-pin separately; Watchmaker uses its socket first",()=>{
  const cracked=score({...pin,rivet:1},[0,6,2],0,10,false,null);
  expect(rivetSpots(cracked)).toEqual({split:[1,0],pin:[2,1]});
  expect(cracked.machine.rivet).toBeNull();
  const patched=score({...pin,parts:["rivet","watchmaker"]},[9,1,2],0,10,false,null);
  expect(patched.payout).toBe(27);
  expect(patched.effects.some(e=>e.source==="watchmaker")).toBe(true);
  expect(patched.effects.some(e=>e.source==="rivet")).toBe(false);
});
