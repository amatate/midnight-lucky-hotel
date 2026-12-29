import { expect, it } from "vitest";
import type { Command } from "@/chime/campaign";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import { encore } from "@/chime/lesson/encore";
import { gardenTake, recommend, sameGesture, solves } from "@/chime/lesson/encore-pick";
import type { Action } from "@/chime/types";

const k="keep", pass={type:"install",part:null} as const;
const pay={type:"pay",index:0} as const, next={type:"next"} as const;
const kitchen={type:"core",core:"kitchen"} as const;
function play(s:Session,...moves:(Action|Command)[]){
  for(const move of moves){
    const commands:Command[]=typeof move==="object"?[move]:[{type:"pull"},{type:"collect",action:move}];
    for(const cmd of commands){
      const result=dispatch(s,cmd);
      expect(result,JSON.stringify(cmd)).not.toBe(s);
      s=result;
    }
  }
  return s;
}

it("accepts a new spot weld when holding only paid bell wages, without carrying trial points into a refit",()=>{
  // A real rebooked Twin Star route. Both permanent welds have been spent
  // by the first Royal break; Suzu then takes over for tickets #4–6.
  const prior=play(openStay(74,"repair",4),
    0,{type:"record",index:0},k,{type:"record",index:1},k,{type:"install",part:"hymn",slot:3},
    0,{type:"record",index:3},k,k,{type:"install",part:"lacquer",slot:1},0,k,k,pay,next,
    2,k,k,pass,2,k,k,{type:"retry"},pass,2,k,k,pass,k,0,k,pay,next,1,k,k);
  const banked=play(prior,kitchen,pass,k,k,k);
  const saved=JSON.stringify(banked.book);
  const restored=restore(saved);
  const s=restored.stay;
  expect(s).toMatchObject({room:6,retry:5,phase:"rest",machine:{core:"kitchen",silver:2}});
  const answer=recommend(s)!;
  expect(answer.core).toBe("repair");
  expect(gardenTake(s,answer)).toBe(false);

  const held=encore(s,"repair")!, take=encore(s,"repair",0,1)!;
  expect(held.tickets[0]?.effects).toContainEqual({source:"repair",amount:80,cells:[[1,0]]});
  expect(take.tickets[0]?.effects).toContainEqual({source:"repair",amount:0,cells:[[1,2]]});
  expect(take.tickets[0]?.grid[1][2]).toBe("wild");
  expect(take.tickets[0]?.effects).toContainEqual(expect.objectContaining({source:"recheck",amount:90}));
  expect(take.after.silver).toBe(2);
  expect(take.tickets).toEqual(play(prior,pass,1,k,k).stay.spins.slice(-3));
  expect(sameGesture(s,take,"kitchen")?.tickets).toEqual(play(prior,kitchen,pass,1,k,k).stay.spins.slice(-3));
  expect(solves(take,held)).toBe(true);
  expect(restored).toEqual(banked);
  const refit=play(restored,{type:"core",core:"repair"});
  expect(refit.stay).toEqual({...s,machine:{...s.machine,core:"repair"}});
  expect(restore(JSON.stringify(refit.book))).toEqual(refit);
});
