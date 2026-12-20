import { afterEach, describe, expect, it } from "vitest";
import { begin, CORES } from "@/chime/campaign";
import { score } from "@/chime/score";
import {
  cloneSetup, startTrial, roll, settle, inspect, canChime, checkpoint, demonstrate, HISTORY, TICKET
} from "@/chime/lab/trial";
import {
  CAPACITY, STORAGE_LAB, makeRecipe, parseRecipe, parseShelf, writeShelf
} from "@/chime/lab/recipes";

const setup=()=>cloneSetup(begin(120,"security",4).machine,9876);

describe("Isolated machine lab",()=>{
  it.each(CORES)("reuses real %s scoring without transferring chips, charge, edits or draws",core=>{
    const stay=begin(120,core,4);
    const before=structuredClone(stay);
    const run=cloneSetup(stay.machine,90);
    expect(run.machine.reels[0]).not.toBe(stay.machine.reels[0]);
    let s=startTrial(run);
    let gross=0,hits=0,best=0,nudges=0;
    for(let i=0;i<127;i++){
      s=roll(s);
      const action=demonstrate(s);
      const expected=score(s.machine,s.pending!,action,TICKET,i%3===2,null,s.gear);
      expect(inspect(s,action)).toEqual(expected);
      expect(roll(s)).toBe(s);
      s=settle(s,action);
      gross+=expected.payout;
      hits+=Number(!!expected.payout);
      best=Math.max(best,expected.payout);
      nudges+=Number(action!=="keep");
      expect(s.machine).toEqual(expected.machine);
      expect(settle(s,action)).toBe(s);
    }
    expect(s).toMatchObject({spins:127,gross,hits,best,nudges,start:run});
    expect(s.recent).toHaveLength(HISTORY);
    expect(stay).toEqual(before);
  });
  it("spends a notch only on confirmation, and restores it after the third spin",()=>{
    const loaded=roll(startTrial(setup()));
    expect(()=>checkpoint(loaded)).toThrow();
    const preview=inspect(loaded,1)!;
    expect(loaded.gear).toBe(true);
    const second=roll(settle(loaded,1));
    expect(second.recent[0]?.payout).toBe(preview.payout);
    expect(second.gear).toBe(false);
    expect(inspect(second,2)).toBeNull();
    expect(settle(second,2)).toBe(second);
    const last=roll(settle(second,"keep"));
    expect(inspect(last,1)).toBeNull();
    expect(settle(last,"keep")).toMatchObject({gear:true,index:0,nudges:1});
  });
  it("rings a charged chapel only if the pending grid actually has a seven",()=>{
    const {machine}=begin(3,"chapel");
    const base=startTrial(cloneSetup({...machine,omen:2},0));
    const yes={...base,pending:[7,0,0] as const};
    expect(canChime(yes)).toBe(true);
    expect(inspect(yes,"chime")?.effects).toContainEqual(expect.objectContaining({source:"chapel",amount:45}));
    expect(settle(yes,"chime").machine.omen).toBe(0);
    expect(inspect({...yes,pending:[0,0,0]},"chime")).toBeNull();
    expect(inspect({...yes,gear:false},"chime")).toBeNull();
  });
});

describe("Versioned machine recipes",()=>{
  afterEach(()=>localStorage.removeItem(STORAGE_LAB));
  it("restores mid-round meters, the exact next stops and the actual payout",()=>{
    const s=settle(roll(startTrial(setup())),1);
    const saved=makeRecipe("night 01",checkpoint(s));
    const recipe=parseRecipe(JSON.stringify(saved));
    expect(recipe).toEqual(saved);
    const next=roll(startTrial(recipe.run));
    expect(next).toMatchObject({spins:0,index:1,gear:false,pending:roll(s).pending});
    expect(inspect(next,"keep")).toEqual(inspect(roll(s),"keep"));
  });
  it("rejects malformed, oversized, future or impossible imported states",()=>{
    const x=makeRecipe("demo",setup());
    const withSetup=(data:object)=>({...x,run:{...x.run,...data}});
    const withMachine=(data:object)=>withSetup({machine:{...x.run.machine,...data}});
    const strips=x.run.machine.reels.slice(1);
    for(const value of [null,{...x,version:2},{...x,name:" "},{...x,format:"stay"},{...x,money:10},
      withSetup({gear:false}),withSetup({index:3}),withSetup({seed:1.2}),withSetup({seed:2**32}),
      withMachine({core:"hotel"}),withMachine({parts:["sugar","sugar"]}),withMachine({parts:["arcade"]}),
      withMachine({used:["warmth"]}),withMachine({scrap:2}),withMachine({fruit:-1}),withMachine({reels:strips}),
      ...["wild","blank","crack","missing"].map(sym=>withMachine({reels:[Array(12).fill(sym),...strips]}))])
      expect(()=>parseRecipe(JSON.stringify(value))).toThrow();
    expect(()=>parseRecipe("broken")).toThrow();
    expect(()=>parseRecipe(JSON.stringify(x)+" ".repeat(4096))).toThrow();
  });
  it("caps unique local entries without erasing another tab or a damaged shelf",()=>{
    const entries=Array.from({length:CAPACITY},(_,i)=>makeRecipe("m"+i,setup()));
    const shelf=writeShelf(null,entries);
    expect(parseShelf(shelf.raw)).toEqual(entries);
    expect(()=>writeShelf(shelf.raw,[...entries,makeRecipe("extra",setup())])).toThrow();
    expect(()=>writeShelf(shelf.raw,[entries[0]!,entries[0]!])).toThrow();
    expect(()=>writeShelf(null,[])).toThrow();
    expect(localStorage.getItem(STORAGE_LAB)).toEqual(shelf.raw);
    const future=JSON.stringify({version:2,recipes:[]});
    localStorage.setItem(STORAGE_LAB,future);
    expect(()=>writeShelf(future,[])).toThrow();
    expect(localStorage.getItem(STORAGE_LAB)).toEqual(future);
  });
});
