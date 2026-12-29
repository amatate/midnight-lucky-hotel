import { expect, it } from "vitest";
import { allowance, cleared, deficit, met, royalNotchOptions, royalNotchTrial, step, total, type Command, type Stay } from "@/chime/campaign";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import type { Action } from "@/chime/types";

import {play, kitchen, chapel, k, ring, pull, pay, next, pass, twins, infection, pastry, hymn, record} from "./royal-route";
const buy=(action:Exclude<Action,"keep">)=>({type:"collect",action,royalNotch:true} as const);
const options=(s:Stay)=>[...royalNotchOptions(s)].map(([action,bill])=>[action,total(bill)]);
function refuse(s:Session,c:unknown){
  expect(dispatch(s,c as Command)).toBe(s);
  expect(()=>restore(JSON.stringify({...s.book,revision:s.book.revision+1,commands:[...s.book.commands,c]}))).toThrow();
}

it("quotes only the winning moves, commits one receipt and charges exactly once across reload and payment",()=>{
  const open=play(kitchen(),pass,0,k,pull);
  const {stay:s}=open, original=structuredClone(open);
  expect(s).toMatchObject({bag:1156,gear:false,pending:[9,5,1]});
  const hold=step(s,{type:"collect",action:k});
  expect(total(hold)).toBe(1570);
  expect(cleared(hold)).toBe(false);
  expect(hold.royalNotch).toBeUndefined();
  expect(hold.bag).toBe(1156);
  expect(royalNotchTrial(s)).toMatchObject({phase:"choose",pending:s.pending,gear:true,royalNotch:true,bag:1056});
  expect(options(s)).toEqual([[1,1830],[2,1830]]);
  expect(open).toEqual(original);
  const command=buy(1);
  const drawn=restore(JSON.stringify(open.book));
  const billed=play(drawn,command);
  expect(billed.stay).toEqual(royalNotchOptions(s).get(1));
  expect(billed.book.commands).toEqual([...open.book.commands,command]);
  expect(billed.stay).toMatchObject({phase:"bill",bag:1056,exchanged:false,redrawAt:null,retry:null,royalNotch:true,pending:null});
  expect(allowance(billed.stay)).toBe(0);
  expect(billed.stay.spins).toHaveLength(9);
  expect(billed.stay.spins[8]).toMatchObject({ordinal:9,gear:true,stops:s.pending,action:1,payout:260});
  const resumed=restore(JSON.stringify(billed.book));
  expect(resumed).toEqual(billed);
  refuse(resumed,command);
  refuse(resumed,{type:"retry"});
  const paid=play(resumed,{type:"pay",index:8});
  expect(paid.stay.bag).toBe(1156-100+1830-1750);
  expect(paid.book.collection.at(-1)).toMatchObject({room:6,topup:0,total:1830,spin:{ordinal:9,action:1}});
  expect(restore(JSON.stringify(paid.book))).toEqual(paid);
  refuse(paid,command);
  refuse(paid,pay);
});

it("keeps the normal allowance when holding already works, and respects a real redraw, ticket and bag limits",()=>{
  const enough=play(openStay(2,"kitchen",4),2,record,k,k,twins,0,k,k,infection,k,k,2,pay,next,
    0,k,k,pastry,k,k,1,pay,next,2,k,k,pass,2,k,k,pass,1,k,pull);
  const ordinary=play(enough,{type:"collect",action:k});
  expect(deficit(ordinary.stay)).toBe(60);
  expect(cleared(ordinary.stay)).toBe(true);
  expect(royalNotchTrial(enough.stay)).toBeUndefined();
  expect(play(ordinary,pay).stay.bag).toBe(enough.stay.bag-60);
  refuse(enough,buy(1));
  const breakRoom=kitchen();
  // Security exposes a fourth candidate; Kitchen's three spares alone cannot redraw.
  const redraw=play(breakRoom,{type:"core",core:"security"},{type:"exchange"},
    {type:"core",core:"kitchen"},pass,0,k,pull);
  const early=play(breakRoom,pass,0,pull);
  const unused=play(breakRoom,pass,k,k,pull);
  const live=play(breakRoom,pass,0,k,pull);
  expect(redraw.stay.pending).toEqual(live.stay.pending);
  expect(redraw.stay.bag).toBe(live.stay.bag-100);
  for(const s of [breakRoom,redraw,early,unused]){
    expect(royalNotchTrial(s.stay)).toBeUndefined();
    refuse(s,buy(1));
  }
  for(const s of [{...live.stay,bag:99},{...live.stay,room:4},{...live.stay,royalNotch:true as const}]){
    expect(options(s)).toEqual([]);
    expect(step(s,buy(1))).toBe(s);
  }
  expect(royalNotchOptions({...live.stay,bag:100}).get(1)?.bag).toBe(0);
});

it("permits a rebooked Royal but does not pay a second top-up even when plenty remains in the bag",()=>{
  const s=play(openStay(31,"kitchen",4),k,record,1,k,twins,k,1,k,infection,k,1,k,pay,next,
    k,k,1,{type:"star",used:true},pastry,k,k,1,pay,next,2,k,k,pass,2,k,k,pass,0,k,k,
    {type:"retry"},pass,0,k,k,pass,2,k,k,pass,0,k,pull);
  expect(s.stay).toMatchObject({bag:820,retry:6});
  expect(options(s.stay)).toEqual([[0,1800],[2,1890]]);
  const short=step(royalNotchTrial(s.stay)!,{type:"collect",action:1});
  expect(met(short)).toBe(true);
  expect(deficit(short)).toBe(100);
  expect(cleared(short)).toBe(false);
  refuse(s,buy(1));
  const win=play(s,{...buy(2),again:false});
  expect(win.stay).toMatchObject({bag:720,retry:6,royalNotch:true,phase:"bill"});
  expect(restore(JSON.stringify(win.book))).toEqual(win);
});

it("excludes an equal-paying move which still misses a commission",()=>{
  const s=play(openStay(95,"chapel",4),0,record,k,k,hymn,0,k,k,pass,k,ring,k,pay,next,
    2,k,k,pass,0,k,k,pay,next,k,ring,k,pass,k,0,k,pass,k,ring,pull);
  const missed=step(royalNotchTrial(s.stay)!,{type:"collect",action:2});
  expect(total(missed)).toBe(1900);
  expect(met(missed)).toBe(false);
  expect(options(s.stay)).toEqual([[1,1900]]);
  refuse(s,buy(2));
});

it("can ring only a legal bell and never enables the purchase on c9 or with forged flags",()=>{
  const s=chapel();
  expect(options(s.stay)).toEqual([[ring,1820]]);
  const paid=play(s,buy(ring),pay);
  expect(paid.stay.bag).toBe(740);
  expect(restore(JSON.stringify(paid.book))).toEqual(paid);
  const old=restore(JSON.stringify({...s.book,rules:undefined}));
  expect(old.stay.rules).toBe(9);
  expect(options(old.stay)).toEqual([]);
  refuse(old,buy(ring));
  const disabled=play(kitchen(),pass,0,k,pull);
  refuse(disabled,buy(ring));
  refuse(disabled,buy(0));
  for(const c of [{...buy(ring),again:true},{...buy(ring),again:null},{...buy(ring),cost:0},
    {...buy(ring),action:"keep"},{...buy(ring),action:3},{...buy(ring),royalNotch:"true"},
    ...[false,null,0,1].map(royalNotch=>({type:"collect",action:"keep",royalNotch}))])refuse(s,c);
  expect(()=>restore(JSON.stringify({...s.book,royalNotch:true}))).toThrow();
});
