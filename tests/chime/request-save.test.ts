import {expect,it} from "vitest";
import {offers,requestOptions,type Command} from "@/chime/campaign";
import {dispatch,openStay,restore,type Session} from "@/chime/journal";
import type {ReelIndex} from "@/core/types";
import {k,pass,play,pull} from "./royal-route";

const keep={type:"collect",action:k} as const;
const ask=(request:ReelIndex)=>({type:"pull",request} as const);
const ready=(seed:number)=>play(openStay(seed,"kitchen"),0);
const reload=({book}:Session)=>restore(JSON.stringify(book));
function forged({book}:Session,command:unknown){
  return ()=>restore(JSON.stringify({...book,revision:book.revision+1,commands:[...book.commands,command]}));
}
function reject(s:Session,command:unknown){
  expect(dispatch(s,command as Command)).toBe(s);
  expect(forged(s,command)).toThrow();
}

it("saves just the reel, restores a pending request and consumes it once without changing the print",()=>{
  const first=ready(42);
  const note=requestOptions(first.stay).find(o=>o.reel===0);
  expect(note).toMatchObject({reel:0,symbol:"bell"});
  const bare=play(first,pull), pending=play(first,ask(0));
  expect(pending.book.commands.at(-1)).toEqual({type:"pull",request:0});
  expect(pending.stay).toEqual({...bare.stay,request:note});
  const restored=reload(pending);
  expect(restored).toEqual(pending);
  reject(restored,ask(0));
  const left=play(restored,{type:"leave"});
  expect(left.stay).not.toHaveProperty("request");
  expect(reload(left)).toEqual(left);
  const hit=reload(play(restored,keep));
  expect(hit.stay).not.toHaveProperty("request");
  expect(hit.stay.spins[1]).toEqual({...play(bare,keep).stay.spins[1],request:note});
  expect(hit.stay.spins[1]!.grid[0]).toContain("bell");
  expect(requestOptions(hit.stay)).toEqual([]);
  reject(hit,ask(2));
  const pay={type:"pay",index:1} as const;
  const paid=play(hit,k,pass,k,k,k,pay);
  expect(paid.book.collection).toEqual(play(first,k,k,pass,k,k,k,pay).book.collection);
  expect(paid.book.collection[0]!.spin).not.toHaveProperty("request");
  expect(reload(paid)).toEqual(paid);
});

it("permits another request after a miss, not substituting a Wild or the next reel's fruit",()=>{
  const first=ready(4);
  const second=reload(play(first,ask(0),keep));
  const ticket=second.stay.spins[1]!;
  expect(ticket.request).toMatchObject({reel:0,symbol:"lemon"});
  expect(ticket.grid[0]).toEqual(["bell","cherry","wild"]);
  expect(ticket.grid[2]).toContain("lemon");
  const third=reload(play(second,ask(2),keep));
  expect(third.stay.phase).toBe("rest");
  expect(third.stay.spins[2]!.request).toMatchObject({reel:2,symbol:"cherry"});
  expect(third.stay.spins[2]!.grid[2][0]).toBe("cherry");
  expect(third.stay).not.toHaveProperty("request");
});

it("banks a resumed request once on Bank & spin and verifies the extra offer against its draw",()=>{
  const first=ready(42);
  const third=reload(play(reload(play(first,ask(1))),{...keep,again:true}));
  expect(third.stay.phase).toBe("choose");
  expect(third.stay).not.toHaveProperty("request");
  expect(third.stay.spins[1]!.request).toEqual({reel:1,symbol:"blank",part:"warmth"});
  const workshop=reload(play(third,keep));
  expect(workshop.stay.spins[2]).not.toHaveProperty("request");
  const plain=play(first,k,k);
  expect(offers(workshop.stay)).toEqual([...offers(plain.stay),"warmth"]);
  const fit={type:"install",part:"warmth"} as const;
  reject(plain,fit);
  const installed=play(workshop,fit);
  expect(reload(installed)).toEqual(installed);
  const {book}=installed;
  const commands=book.commands.map(c=>"request" in c?ask(2):c);
  expect(()=>restore(JSON.stringify({...book,commands}))).toThrow();
});

it("leaves untargeted pulls and old journals untouched and rejects mistimed requests",()=>{
  const first=ready(42);
  for(const rules of [undefined,9,10]){
    const raw=JSON.stringify({...first.book,rules});
    const old=restore(raw);
    expect(JSON.stringify(old.book)).toBe(raw);
    const plain=play(old,pull);
    expect(plain.stay).not.toHaveProperty("request");
    expect(reload(play(plain,keep)).stay.spins[1]).not.toHaveProperty("request");
    if(rules!==10)reject(old,ask(0));
  }
  reject(openStay(42,"kitchen"),ask(0));
  reject(play(openStay(42,"kitchen",4),0),ask(0));
  reject(play(first,k,k,pass,0),ask(0));
  reject(play(first,pull),{...keep,request:1});
});

it("rejects invalid reel numbers and forged symbols, parts, results or printed requests",()=>{
  const first=ready(42);
  // JSON omits undefined: check this invalid input at dispatch, before serialization.
  expect(dispatch(first,{type:"pull",request:undefined} as unknown as Command)).toBe(first);
  for(const request of [null,false,-1,3,0.5,"0",[0],{reel:0,symbol:"bell",part:"twins"}])
    reject(first,{type:"pull",request});
  for(const fields of [{symbol:"bell"},{part:"twins"},{hit:true},{requestNote:{reel:0}}])
    reject(first,{...ask(0),...fields});
  const {book}=play(first,ask(0),keep,k,pass,k,k,k,{type:"pay",index:1});
  const card=book.collection[0]!;
  const fake={...card,spin:{...card.spin,request:{reel:0,symbol:"bell",part:"twins"}}};
  expect(()=>restore(JSON.stringify({...book,collection:[fake]}))).toThrow();
});
