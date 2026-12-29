import { expect, it } from "vitest";
import { cutOf, dispatch, openStay, restore, type Session } from "@/chime/journal";
import { paidPressing, pressing, pressingTier } from "@/chime/feedback/pressing";

function through(s:Session,ordinal:number){
  while(s.stay.spins.length<ordinal){
    if(s.stay.phase==="rest")s=dispatch(s,{type:"install",part:null});
    const next=dispatch(dispatch(s,{type:"pull"}),{type:"collect",action:"keep"});
    expect(next.stay.spins.length).toBe(s.stay.spins.length+1);
    s=next;
  }
  return s;
}
const record=(s:Session)=>dispatch(s,{type:"record",index:s.stay.spins.length-1});

it("starts at the recording minimum and grades the recorded take, not the answer",()=>{
  expect([59,60,119,120,179,180,360].map(pressingTier)).toEqual(
    [undefined,"plain","plain","silver","silver","gold","gold"]);
  const cut=through(record(through(openStay(6,"kitchen",4),8)),9);
  expect(pressing(cut.stay)).toMatchObject({tier:"plain",status:"matched",
    recorded:{ordinal:8,payout:96},reply:{ordinal:9,payout:174}});
  expect(dispatch(cut,{type:"pay",index:8})).toBe(cut);
  expect(paidPressing(cutOf(cut))).toBeUndefined();
});

it("tracks explicit replacements and accepts a later tie without fabricating a paid record",()=>{
  const second=through(openStay(2,"kitchen",4),2);
  expect(pressing(second.stay)).toBeUndefined();
  const gold=record(second);
  expect(pressing(gold.stay)).toMatchObject({tier:"gold",status:"recorded",reply:undefined});
  const silver=record(through(gold,3));
  expect(pressing(silver.stay)).toMatchObject({tier:"silver",recorded:{ordinal:3,payout:156}});
  const plain=record(through(silver,5));
  const bill=through(plain,9);
  expect(pressing(bill.stay)).toMatchObject({tier:"plain",status:"matched",
    recorded:{ordinal:5,payout:96},reply:{ordinal:7,payout:96}});
  expect(pressing(dispatch(bill,{type:"retry"}).stay)).toBeUndefined();
});

it("separates the first reply, later bigger prize, arbitrary key print and saved cut",()=>{
  const recorded=record(through(openStay(838,"kitchen",4),2));
  const bill=through(recorded,9);
  const pair={tier:"gold",recorded:{ordinal:2,payout:204},reply:{ordinal:4,payout:234}};
  expect(bill.stay.spins[8]?.payout).toBe(342);
  expect(pressing(bill.stay)).toMatchObject({...pair,status:"matched"});
  const paid=dispatch(bill,{type:"pay",index:0});
  expect(paid.stay.cards[0]?.spin.payout).toBe(0);
  expect(pressing(paid.stay)).toMatchObject({...pair,status:"paid"});
  const next=restore(JSON.stringify(dispatch(paid,{type:"next"}).book));
  const before=structuredClone(next);
  expect(pressing(next.stay)).toBeUndefined();
  expect(paidPressing(cutOf(next))).toMatchObject({...pair,status:"paid"});
  expect(next).toEqual(before);
});
