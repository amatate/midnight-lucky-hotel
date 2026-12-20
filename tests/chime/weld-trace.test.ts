import { expect, it } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import type { Action } from "@/chime/types";
import type { Command, Entry } from "@/chime/campaign";
import { dispatch, openStay, restore } from "@/chime/journal";
import { weldBook, weldTrace } from "@/chime/feedback/weld-trace";

function night(seed:number,start:Entry=0,legacy=false){
  let session=openStay(seed,"repair",start);
  if(legacy)session=restore(JSON.stringify({...session.book,rules:undefined}));
  function send(command:Command){
    const next=dispatch(session,command);
    expect(next,JSON.stringify(command)).not.toBe(session);
    session=next;
  }
  function play(...moves:Action[]){
    for(const action of moves){
      if(!session.stay.pending)send({type:"pull"});
      send({type:"collect",action});
    }
  }
  return {get session(){return session;},send,play,
    hold:()=>play("keep","keep","keep"),
    skip:()=>send({type:"install",part:null}),
    advance:()=>{send({type:"pay",index:0});send({type:"next"});}};
}
const left={room:0,ordinal:1,reel:0,index:9};

for(const rules of [9,10])it(`tracks both 913004 welds but not the stock Wild in Garden c${rules}`,()=>{
  const g=night(913004,0,rules===9);
  g.play("keep","keep",0);
  g.send({type:"install",part:"curtain"});
  g.play(0,"keep","keep");
  const expected=[{room:0,ordinal:3,reel:0,index:3},{room:0,ordinal:6,reel:1,index:11}];
  const opening=weldBook(g.session);
  expect(opening.live).toEqual(expected);
  expect(opening.before.get(g.session.stay.spins[2]!)??[]).toEqual([]);
  expect(opening.before.get(g.session.stay.spins[5]!)).toEqual(expected.slice(0,1));
  g.advance();
  g.play("keep","keep",2);
  g.send({type:"install",part:"supper"});
  g.send({type:"pull"});
  expect(g.session.stay.pending).toEqual([4,11,8]);
  expect(g.session.stay.machine.reels[2][8]).toBe("wild");
  expect(weldTrace(g.session)).toEqual(expected);
  g.play(0);
  const loaded=restore(JSON.stringify(g.session.book));
  const old=structuredClone(loaded);
  const {live,before}=weldBook(loaded);
  expect(loaded.stay.spins[3]!.payout).toBe(60);
  expect(live).toEqual(expected);
  expect(before.get(loaded.stay.spins[3]!)).toEqual(expected);
  expect(before.has(g.session.stay.spins[3]!)).toBe(false);
  expect(loaded).toEqual(old);
  expect(weldTrace(openStay(1,"repair",0,loaded.book))).toEqual([]);
});

it("skips replay without silver and ignores a temporary weld before a real one",()=>{
  const g=night(7);
  g.play(0);
  expect(g.session.stay.spins[0]!.effects.some(e=>e.source==="repair")).toBe(true);
  expect(g.session.stay.machine.silver).toBe(0);
  expect(weldTrace({stay:g.session.stay,get book():never{throw Error("read history");}})).toEqual([]);
  g.play("keep","keep");
  const {live,before}=weldBook(g.session);
  expect(live).toEqual([{room:0,ordinal:2,reel:1,index:11}]);
  expect(before.get(g.session.stay.spins[1]!)??[]).toEqual([]);
});

it("uses the nudged physical position even when the next pull is chained",()=>{
  const g=night(6);
  g.send({type:"pull"});
  g.send({type:"collect",action:0,again:true});
  expect(g.session.stay.pending).not.toBeNull();
  expect(weldTrace(g.session)).toEqual([left]);
});

for(const [edit,index] of [
  [{kind:"copy",reel:0,index:0},10],
  [{kind:"trim",reel:0,index:0},8],
  [{kind:"swap",reel:0,index:0,other:9},0],
  [{kind:"swap",reel:0,index:9,other:1},1],
  [{kind:"trim",reel:0,index:9},null],
  [{kind:"reset",reel:0},null],
  [{kind:"trim",reel:1,index:4},9]
] as const)it(`follows ${JSON.stringify(edit)} without rewriting the first round`,()=>{
  const g=night(1);
  g.hold();
  g.send({type:"tune",edit});
  g.play("keep");
  const {before}=weldBook(g.session);
  expect(before.get(g.session.stay.spins[1]!)).toEqual([left]);
  expect(before.get(g.session.stay.spins[3]!)??[]).toEqual(index===null?[]:[{...left,index}]);
  if(index===null)expect(weldTrace(g.session)).not.toContainEqual(left);
});

it("restores the entry star on retry and discards first-attempt welds and old ticket references",()=>{
  const g=night(7);
  g.hold();g.skip();g.hold();g.advance();
  g.hold();
  const oldTicket=g.session.stay.spins[1]!;
  g.send({type:"tune",edit:{kind:"trim",reel:1,index:11}});
  g.hold();g.skip();g.hold();
  expect(weldTrace(g.session)).toEqual([{...left,room:1}]);
  g.send({type:"retry"});
  const carried={room:0,ordinal:2,reel:1,index:11};
  expect(weldTrace(g.session)).toEqual([carried]);
  g.send({type:"core",core:"kitchen"});
  g.skip();g.play("keep");
  const {before,live}=weldBook(g.session);
  expect(before.has(oldTicket)).toBe(false);
  expect(before.get(g.session.stay.spins[0]!)).toEqual([carried]);
  expect(live).toEqual([carried]);
});

it("recognizes a bell painted on a cherry before the actual weld",()=>{
  const g=night(76);
  g.hold();
  g.send({type:"install",part:"lacquer"});
  g.hold();
  expect(BASE_REELS[1][3]).toBe("cherry");
  expect(g.session.stay.spins[5]!.before.reels[1][3]).toBe("bell");
  expect(weldTrace(g.session)).toEqual([{room:0,ordinal:6,reel:1,index:3}]);
});

it("starts short stays at their own room and ignores subsequent full-weld fees",()=>{
  const g=night(163,2);
  g.hold();g.skip();g.hold();
  expect(g.session.stay.spins[4]!.effects).toContainEqual(expect.objectContaining({source:"repair",amount:24}));
  expect(weldTrace(g.session)).toEqual([{...left,room:2},{room:2,ordinal:3,reel:1,index:11}]);
  const late=night(3,4);
  late.play("keep");
  expect(weldTrace(late.session)).toEqual([{room:4,ordinal:1,reel:0,index:3}]);
});
