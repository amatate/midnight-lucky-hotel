import { expect, it } from "vitest";
import { begin, CORES } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { practice } from "@/chime/feedback/ledger";
import { PARTS, type Part } from "@/chime/types";

const zh=translateFor(false), en=translateFor(true);
const specialist:Partial<Record<Part,"kitchen"|"security">>={
  twins:"kitchen",pastry:"kitchen",sugar:"security",watchmaker:"security",rivet:"security"
};

for(const rules of [9,10] as const) for(const core of CORES) {
  it(`explains every eligible first fitting in ${core} c${rules} without changing the stay`,()=>{
    const s=begin(42,core,0,rules);
    const old=structuredClone(s);
    for(const id of PARTS){
      const sample=practice(zh,s,id);
      if(specialist[id] && specialist[id]!==core){
        expect(sample).toBeNull();
        continue;
      }
      expect(sample,id).not.toBeNull();
      const {from,to,caption}=sample!;
      expect(caption).toMatch(/\p{Script=Han}/u);
      expect(practice(en,s,id)!.caption).not.toMatch(/\p{Script=Han}/u);
      expect(to.machine.parts).toEqual([...from.machine.parts,id]);
      expect(to.machine.core).toBe(core);
      expect(to.payout,id).toBeGreaterThan(from.payout);
      expect(to.payout).toBe(to.effects.reduce((n,e)=>n+e.amount,0));
      if(id==="lacquer"){
        // The paint was applied on the previous spin, not a cash bonus now.
        expect(from.machine.reels[1][1]).toBe("cherry");
        expect(to.machine.reels[1][1]).toBe("bell");
        expect(to.lines.map(l=>l.symbol)).toEqual(["bell"]);
      }else expect(to.effects.some(e=>e.source===id),id).toBe(true);
    }
    expect(s).toEqual(old);
  });
}

it("keeps the three original demonstrations and the chosen menu",()=>{
  const s=begin(42);
  const pair=(id:Part,meal?:"fruit"|"other")=>{
    const {from,to}=practice(zh,s,id,meal)!;
    return [from.payout,to.payout];
  };
  expect(pair("twins")).toEqual([6,26]);
  expect(pair("curtain")).toEqual([24,30]);
  expect(pair("pastry")).toEqual([0,15]);
  expect(pair("supper")).toEqual([6,12]);
  expect(pair("supper","other")).toEqual([15,21]);
});

it("makes the source of the extra line explicit on both sides of Second voice",()=>{
  for(const core of CORES){
    const {from,to,caption}=practice(en,begin(42,core),"echo")!;
    expect(from.machine.parts).toEqual(core==="repair"?[]:["infection"]);
    expect(caption).toContain(core==="repair"?"weld":"Lemon zest");
    expect(from.grid).toEqual(to.grid);
    expect(from.lines).toEqual(to.lines);
    expect(to.payout-from.payout).toBe(10);
  }
});

it("uses the active diagonal rule but ignores real meters, tickets and pending stops",()=>{
  const c9=begin(1,"chapel",0,9);
  expect(practice(zh,c9,"infection")!.to.machine.omen).toBe(0);
  const s=begin(42,"chapel");
  const sample=practice(zh,s,"infection")!;
  expect(sample.to.machine.omen).toBe(1);
  expect(practice(zh,{...s,machine:{...s.machine,omen:2,rooted:true},
    get pending():never {throw Error("read pending");},
    get spins():never {throw Error("read spins");}
  },"infection")).toEqual(sample);
  expect(practice(zh,{...s,room:1},"infection")).toBeNull();
});
