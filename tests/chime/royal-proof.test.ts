import { expect, it } from "vitest";
import { met, windows } from "@/chime/campaign";
import { royalProof } from "@/chime/feedback/royalProof";
import { openStay } from "@/chime/journal";
import { infection, k, next, pass, pastry, pay, play, pull, record, twins } from "./royal-route";

function paidTwin(){
  return play(openStay(43,"kitchen",4),1,record,k,k,twins,k,k,2,infection,0,k,k,pay,next,
    0,k,k,pastry,k,k,0,pay);
}

it("credits the first garden and window wins, never the key print, preview or an omitted seal",()=>{
  const twin=paidTwin();
  expect(met(twin.stay,2)).toBe(true);
  expect(royalProof(twin.stay,2)).toBeUndefined();
  const opened=play(twin,next,pull);
  const before=structuredClone(opened);
  expect(royalProof(opened.stay,1)).toBeUndefined();
  expect(royalProof(opened.stay,2)).toBeUndefined();
  expect(opened).toEqual(before);
  const {stay:s}=play(opened,{type:"collect",action:0},k,k,pass,2,k,k);
  const snapshot=structuredClone(s);
  expect(s.spins[0]?.payout).toBe(390);
  expect(royalProof(s,1)).toBe(s.spins[0]);
  expect(royalProof(s,2)).toBe(s.spins[0]);
  expect(met(s,3)).toBe(true);
  expect(royalProof(s,3)).toBeUndefined();
  expect(s).toEqual(snapshot);
});

it("ignores duplicate lines until the first second window is actually banked",()=>{
  const opened=play(paidTwin(),next,k,k,k,pass,k,k,pull);
  expect(windows(opened.stay.spins)).toEqual(["bottom"]);
  expect(royalProof(opened.stay,1)).toBeUndefined();
  expect(royalProof(opened.stay,2)).toBeUndefined();
  const {stay:s}=play(opened,{type:"collect",action:k});
  expect(royalProof(s,2)).toBe(s.spins[5]);
  expect(royalProof(s,1)).toBe(s.spins[5]);
});

it("re-evaluates the current Skyline contract against banked prefixes when switched at a break",()=>{
  const burst=play(paidTwin(),next,{type:"omit",task:1},0,k,k);
  expect(royalProof(burst.stay,3)).toBe(burst.stay.spins[0]);
  const steady=play(burst,{type:"contract"});
  expect(steady.stay.contract).toBe("steady");
  expect(royalProof(steady.stay,3)).toBeUndefined();
  const {stay:s}=play(steady,pass,k,k,k);
  expect(s.spins.slice(0,4).map(t=>t.payout)).toEqual([390,0,260,120]);
  expect(royalProof(s,3)).toBe(s.spins[3]);
  expect(royalProof(s,2)).toBe(s.spins[0]);
  expect(royalProof(burst.stay,3)).toBe(burst.stay.spins[0]);
});
