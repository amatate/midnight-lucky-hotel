import { expect, it } from "vitest";
import { begin, offers, step, total, type Stay } from "@/chime/campaign";
import { alternateFit, reassignNotch } from "@/chime/feedback/alternate-fit";
import { comparison } from "@/chime/feedback/ledger";
import type { Action, Machine, Part } from "@/chime/types";

function bank(s:Stay, moves:Action[]=["keep","keep","keep"]){
  for(const action of moves)s=step(step(s,{type:"pull"}),{type:"collect",action});
  expect(s.phase).toBe("rest");
  return s;
}
function tryOn(s:Stay,part:Part,meal?:Machine["meal"]){
  const trial=step(s,{type:"install",part,...(meal?{meal}:{})});
  expect(trial.phase).toBe("ready");
  return trial.machine;
}

it("reclaims the old notch, comparing like moves rather than crediting the move to the part",()=>{
  const s=bank(begin(1),["keep",0,"keep"]);
  const m=tryOn(s,"curtain"),saved=structuredClone([s,m]);
  expect(total(s)).toBe(15);
  const alt=alternateFit(s,m,"curtain")!;
  expect(alt).toEqual({previous:{ordinal:2,action:0},move:{ordinal:3,action:1},
    fromTotal:59,toTotal:65,delta:6,firedAt:3,gainAt:3});
  const demo=comparison(reassignNotch(s,alt.move),m,"curtain")!;
  const fresh=begin(1);
  const moves:Action[]=["keep","keep",1];
  expect(demo.rows.map(r=>r.from)).toEqual(bank(fresh,moves).spins);
  expect(demo.rows.map(r=>r.to)).toEqual(bank({...fresh,machine:{...fresh.machine,parts:["curtain"]}},moves).spins);
  expect(alternateFit({...s,seed:777},m,"curtain")).toEqual(alt);
  expect([s,m]).toEqual(saved);
});

it("can return the spent notch entirely, without using the jam levels at the break",()=>{
  const s=bank(begin(2),["keep",0,"keep"]);
  const m=tryOn(s,"twins");
  const alt=alternateFit(s,m,"twins")!;
  expect(alt).toMatchObject({previous:{ordinal:2,action:0},move:null,fromTotal:6,toTotal:26,delta:20});
  const demo=comparison(reassignNotch(s,alt.move),m,"twins")!;
  expect(demo.rows.every(r=>r.from.gear&&r.to.gear&&r.to.action==="keep")).toBe(true);
  expect(demo.rows[0]!.to.before.fruit).toBe(1);
});

it("separates a delayed trigger and a menu override on the same three stops",()=>{
  const s=bank(begin(13,"security"));
  expect(alternateFit(s,tryOn(s,"rivet"),"rivet")).toEqual({
    previous:null,move:{ordinal:1,action:0},fromTotal:6,toTotal:12,delta:6,firedAt:1,gainAt:2
  });
  const meal=tryOn(s,"supper","fruit");
  expect(alternateFit(s,meal,"supper")).toMatchObject({fromTotal:18,toTotal:24,delta:6});
  expect(alternateFit(s,tryOn(s,"supper","other"),"supper")).toBeUndefined();
  const old=bank(begin(13,"security",0,9));
  expect(alternateFit(old,tryOn(old,"supper"),"supper")?.delta).toBe(6);
  expect(alternateFit(old,{...meal,meal:"other"},"supper")).toBeUndefined();
});

it("requires a legal ring on both hands, then restores it after switching to Repair",()=>{
  const s=bank(begin(36,"chapel"),["keep",0,"keep"]);
  const alt=alternateFit(s,tryOn(s,"warmth"),"warmth")!;
  expect(alt).toMatchObject({move:{ordinal:3,action:"chime"},fromTotal:54,toTotal:58});
  const rang=bank(begin(36,"chapel"),["keep","keep","chime"]);
  const next=step(rang,{type:"core",core:"repair"});
  const m=tryOn(next,"echo");
  expect(comparison(next,m,"echo")).toBeUndefined();
  expect(alternateFit(next,m,"echo")).toMatchObject({
    previous:{ordinal:3,action:"chime"},move:{ordinal:3,action:0},fromTotal:15,toTotal:25
  });
});

it("does not fabricate a teaching example for a dead draw, a bad loadout or another room",()=>{
  const s=bank(begin(222,"repair"),["keep",2,"keep"]);
  for(const p of offers(s))expect(alternateFit(s,tryOn(s,p),p)).toBeUndefined();
  const first=bank(begin(1));
  const m=tryOn(first,"curtain");
  expect(alternateFit(first,m,"twins")).toBeUndefined();
  expect(alternateFit(first,{...m,core:"repair"},"curtain")).toBeUndefined();
  expect(alternateFit({...first,room:1},m,"curtain")).toBeUndefined();
  expect(alternateFit(step(first,{type:"install",part:null}),m,"curtain")).toBeUndefined();
  expect(alternateFit({...first,spins:[]},m,"curtain")).toBeUndefined();
});
