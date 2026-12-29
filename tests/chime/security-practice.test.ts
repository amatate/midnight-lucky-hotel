import {expect,it} from "vitest";
import {begin,offers,step,type Stay} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {comparison,practice} from "@/chime/feedback/ledger";
import type {StopSet} from "@/core/types";

function hold(s:Stay) {
  for(let i=0;i<3;i++)s=step(step(s,{type:"pull"}),{type:"collect",action:"keep"});
  return s;
}
function fixed(s:Stay,stops:StopSet,action:0|"keep"="keep") {
  expect(s.phase).toBe("ready");
  const next=step({...s,phase:"choose",pending:stops},{type:"collect",action});
  expect(next.spins.length).toBe(s.spins.length+1);
  return next;
}

for(const rules of [9,10] as const)it(`demonstrates a real Sugar jar → Tart rebooking on c${rules}`,()=>{
  const t=translateFor(false);
  const first=hold(begin(65,"security",0,rules));
  expect(practice(t,first,"pastry")).toBeNull();
  const bill=hold(step(first,{type:"install",part:null}));
  const restart=step(bill,{type:"retry"});
  const jar=step(restart,{type:"install",part:"sugar"});
  const s=hold(jar);
  expect(offers(s)).toContain("pastry");
  expect(comparison(s,step(s,{type:"install",part:"pastry"}).machine,"pastry")?.useful).toBe(false);
  const old=structuredClone(s);
  const {from,to,caption}=practice(t,s,"pastry")!;
  expect(s).toEqual(old);
  expect(caption).toContain("糖罐");
  expect(practice(translateFor(true),s,"pastry")?.caption).toContain("sugar jar");
  expect([from.payout,to.payout]).toEqual([6,21]);
  // Bank two salvage events before fitting, then use the new round's notch
  // only after an opening while the tart is actually installed.
  const salvage:StopSet=[0,4,2];
  const rest=fixed(fixed(fixed(jar,salvage),salvage),[0,0,0],0);
  expect(rest.machine.sugar).toBe(2);
  expect(rest.gear).toBe(true);
  for(const result of [from,to]){
    const fitted=result===to;
    const opened=fixed(step(rest,{type:"install",part:fitted?"pastry":null}),salvage);
    expect(opened.machine.pastry).toBe(fitted);
    expect(opened.machine.sugar).toBe(0);
    const served=fixed(opened,[2,1,0],0);
    const {grid,effects,lines,payout}=served.spins[4]!;
    expect(result).toEqual({grid,effects,lines,payout,machine:served.machine});
  }
});
