import { expect, it } from "vitest";
import { canRing, cleared, deficit, met, step, total, type Stay } from "@/chime/campaign";
import { bellFinish, savesRoom } from "@/chime/feedback/last-slip";
import { openStay } from "@/chime/journal";
import type { Action } from "@/chime/types";
import { k, next, pass, pay, play, pull, record, ring } from "./royal-route";

const collect = (s:Stay,action:Action) => step(s,{type:"collect",action});
const garden = (seed:number) => play(openStay(seed,"kitchen"),
  k,k,k,pass,k,k,k,pay,next,k,k,k,pass,k,k,k,pass,k,k,pull);

it.each([
  {seed:23, room:1, held:212, due:8, nudged:112},
  {seed:5, room:2, held:228, due:12, nudged:150}
])("guards the payable original against a losing swipe in room $room",({seed,room,held,due,nudged})=>{
  const last=garden(seed);
  const {stay:s}=room===1?last:play(last,{type:"collect",action:k},pay,next,k,k,k,pass,k,k,pull);
  const before=structuredClone(s);
  expect(s.room).toBe(room);
  expect(met(s)).toBe(true);
  expect(total(collect(s,k))).toBe(held);
  expect(deficit(collect(s,k))).toBe(due);
  expect(cleared(collect(s,k))).toBe(true);
  expect(total(collect(s,0))).toBe(nudged);
  expect(cleared(collect(s,0))).toBe(false);
  expect(savesRoom(s,0)).toBe(true);
  expect(savesRoom(s,k)).toBe(false);
  expect(savesRoom(s,ring)).toBe(false); // No bell in the Kitchen.
  expect(s).toEqual(before);
});

it("checks the task too: ringing pays more but loses the last natural star",()=>{
  const {stay:s}=play(openStay(2431,"chapel",4),
    k,record,k,k,pass,k,k,k,pass,k,k,k,pay,next,ring,k,k,pass,k,k,pull);
  expect(canRing(s)).toBe(true);
  expect(total(collect(s,ring))).toBeGreaterThan(total(collect(s,k)));
  expect(cleared(collect(s,k))).toBe(true);
  expect(met(collect(s,ring))).toBe(false);
  expect(savesRoom(s,ring)).toBe(true);
  expect(bellFinish(s,k)).toBe(false);
  expect(bellFinish(s,2)).toBe(false);
});

it.each([20,40])("points back to the only payable bell on seed %d, without calling any other hand payable",seed=>{
  const s=play(openStay(seed,"chapel"),k,k,k,pass,k,k,pull).stay;
  expect(canRing(s)).toBe(true);
  for(const action of [k,0,1,2] as const){
    expect(cleared(collect(s,action))).toBe(false);
    expect(bellFinish(s,action)).toBe(true);
    expect(bellFinish({...s,gear:false},action)).toBe(false);
  }
  expect(bellFinish(s,ring)).toBe(false);
  expect(cleared(collect(s,ring))).toBe(true);
});

it("leaves ordinary trades, failed holds, earlier tickets and spent notches alone",()=>{
  const last=(seed:number)=>play(openStay(seed,"kitchen"),k,k,k,pass,k,k,pull).stay;
  const safe=last(4), poor=last(20);
  expect(total(collect(safe,0))).toBeLessThan(total(collect(safe,k)));
  expect(cleared(collect(safe,0))).toBe(true);
  expect(savesRoom(safe,0)).toBe(false);
  expect(cleared(collect(poor,k))).toBe(false);
  expect(savesRoom(poor,0)).toBe(false);
  const s=garden(23).stay;
  expect(savesRoom({...s,gear:false},0)).toBe(false);
  expect(savesRoom({...s,spins:s.spins.slice(1)},0)).toBe(false);
  expect(savesRoom(collect(s,k),0)).toBe(false);
});
