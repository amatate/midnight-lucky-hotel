import {cleanup,render} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {CashRail} from "@/chime/feedback/CashRail";
import {cashBeats,chimes,counterAt,MOTOR_LEAD_MS} from "@/chime/feedback/cash-beats";
import {begin,step,type Stay} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";

afterEach(cleanup);
const bank=(s:Stay)=>step(step(s,{type:"pull"}),{type:"collect",action:"keep"});
function rail(s:Stay,english=false){
  const ticket=s.spins.at(-1)!;
  return render(<CashRail ticket={ticket} machine={s.machine} t={translateFor(english)} beats={cashBeats(ticket)}/>).container;
}

it("stamps a real second-round encore in receipt order at the notes of the chime",()=>{
  const first=bank(bank(bank(begin(33))));
  const s=bank(step(first,{type:"install",part:"curtain"}));
  const slip=s.spins.at(-1)!;
  const beats=cashBeats(slip);
  expect(beats.map(b=>b.to)).toEqual([30,50,56]);
  expect(chimes(slip,10)).toBe(true);
  expect([0,170,285,340,MOTOR_LEAD_MS].map(ms=>counterAt(beats,ms))).toEqual([30,30,50,50,56]);
  const text=Array.from(rail(s,true).querySelectorAll(".cr-tape>span"),el=>el.textContent);
  expect(text).toEqual(["Lines+30","Jam+20","Encore+6"]);
});

it("excludes noncash markings and still counts every extra in the three windows",()=>{
  const ticket=bank(begin(33)).spins[0]!;
  const beats=cashBeats({...ticket,payout:47,effects:[
    {source:"security",amount:6},{source:"watchmaker",amount:0},{source:"recheck",amount:15},
    {source:"sugar",amount:20},{source:"curtain",amount:6}
  ]});
  expect(beats.map(b=>b.entries.length)).toEqual([1,1,2]);
  expect(counterAt(beats,0)).toBe(0);
  let prior=0;
  for(let ms=0;ms<=MOTOR_LEAD_MS;ms+=10){
    const amount=counterAt(beats,ms);
    expect(amount).toBeGreaterThanOrEqual(prior);
    prior=amount;
  }
  expect(prior).toBe(47);
});

it("distinguishes a banked charge from an empty kitchen draw without inventing a prize",()=>{
  const s=bank(begin(2,"chapel"));
  expect(s.spins[0]?.payout).toBe(0);
  expect(rail(s)).toHaveTextContent("钟声0 → 1");
  expect(rail(bank(begin(2)))).toHaveTextContent("本盘未得分");
});
