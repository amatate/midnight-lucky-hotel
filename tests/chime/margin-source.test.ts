import {expect,it} from "vitest";
import {cleared,pair,total} from "@/chime/campaign";
import {openStay,playlist,type Book,type Session} from "@/chime/journal";
import {marginSource} from "@/chime/story/marginSource";
import {k,next,pass,pay,play} from "./royal-route";

const garden=(seed:number,previous?:Book)=>play(openStay(seed,"kitchen",0,previous),k,k,k,pass,k,k,k,pay,next);
const bill=(s:Session)=>play(s,k,k,k,pass,k,k,k,pass,k,k,k);
const leave=(s:Session)=>play(s,{type:"leave"});
const oldNight=()=>leave(play(bill(garden(506)),{type:"pay",index:1}));
const source=({stay,book}:Session)=>marginSource(stay,playlist(book));

it("keeps the same unpaid Garden slip through checkout even if the old song has the same ordinal",()=>{
  const old=oldNight();
  expect(source(old)).toMatchObject({tag:"vat",spin:{ordinal:2,payout:52}});
  const current=bill(garden(1,old.book));
  expect(total(current.stay)).toBe(172);
  expect(cleared(current.stay)).toBe(false);
  const evidence=source(current);
  expect(evidence).toMatchObject({tag:"natural",spin:{ordinal:2,payout:12}});
  expect(evidence.spin).toBe(current.stay.spins.find(pair));
  const departed=leave(current);
  expect(source(departed)).toEqual(evidence);
  expect(playlist(departed.book).find(card=>card.room===1)?.spin.payout).toBe(52);
});

it("prefers tonight’s actual print over its double light, the old take and later rooms",()=>{
  const current=bill(garden(506,oldNight().book));
  expect(source(current).tag).toBe("vat");
  const paid=play(current,pay);
  expect(source(paid)).toMatchObject({tag:"natural",spin:{ordinal:1,payout:82}});
  expect(source(leave(paid))).toEqual(source(paid));
  expect(source(play(paid,next))).toEqual(source(paid));
  expect(source(play(current,{type:"pay",index:2}))).toMatchObject({tag:"other",spin:{ordinal:3,payout:0}});
});

it("uses a banked prize before the first double light, never a pending or abandoned attempt",()=>{
  const book=oldNight().book;
  const fresh=garden(1,book);
  const pending=play(fresh,k,{type:"pull"});
  expect(source(pending)).toEqual({spin:undefined,tag:"other"});
  expect(source(leave(pending))).toEqual(source(pending));
  expect(source(leave(play(bill(fresh),{type:"retry"})))).toEqual(source(pending));
  expect(source(leave(play(fresh,{type:"core",core:"security"},1)))).toMatchObject({tag:"scrap",spin:{ordinal:1,payout:24}});
  const first=play(garden(506,book),k);
  expect(source(first)).toMatchObject({tag:"natural",spin:{ordinal:1}});
  expect(source(play(first,k))).toMatchObject({tag:"vat",spin:{ordinal:2}});
  expect(source(openStay(26,"kitchen",2,book))).toMatchObject({tag:"vat",spin:{ordinal:2,payout:52}});
});
