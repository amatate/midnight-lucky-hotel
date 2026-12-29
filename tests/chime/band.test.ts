import { expect, it } from "vitest";
import type { KeyCard, Print } from "@/chime/campaign";
import { duoState, qualifies } from "@/chime/duo/duo";
import { chooseTake, dispatch, openStay, playlist, rebookStay, restore, type Session } from "@/chime/journal";
import { arrange, lineup, voiceOf } from "@/chime/keepsakes/band";
import type { Action } from "@/chime/types";

function standard(session:Session,first:Action="keep",fourth:Action="keep") {
  const spin=(s:Session,a:Action="keep")=>dispatch(dispatch(s,{type:"pull"}),{type:"collect",action:a});
  const rest=spin(spin(spin(session,first)));
  return spin(spin(spin(dispatch(rest,{type:"install",part:null}),fourth)));
}
const repair=standard(openStay(12,"repair"),2);
const pay=(s:Session,index=0)=>dispatch(s,{type:"pay",index});
const weld=pay(repair).book.collection[0]!.spin;
const fruit=pay(standard(openStay(1,"kitchen")),1).book.collection[0]!.spin;
const scrap=pay(standard(openStay(4,"security"),0)).book.collection[0]!.spin;
const bell=pay(standard(openStay(1,"chapel"),"keep","chime"),3).book.collection[0]!.spin;
const rest:Print={...fruit,action:0};
const key=(room:number,spin:Print):KeyCard=>({room,spin,topup:0,total:1000});
const old=(room:number,spin:Print,useEarlier=false)=>({earlier:key(room,spin),useEarlier});

it("reads one proven move from a print, including a zero-point weld without a machine snapshot",()=>{
  expect(weld).not.toHaveProperty("before");
  expect(weld.payout).toBe(0);
  expect([fruit,scrap,weld,bell].map(voiceOf)).toEqual(["kitchen","security","repair","chapel"]);
  expect(qualifies(repair.stay.spins[0]!)).toBe(true);
  expect(voiceOf({...weld,action:"keep"})).toBeUndefined();
  expect(voiceOf({...weld,effects:[{source:"repair",amount:8}]})).toBeUndefined();
  expect(voiceOf({...scrap,effects:[{source:"security",amount:0}]})).toBeUndefined();
  expect(voiceOf({...scrap,action:"keep"})).toBeUndefined();
  expect(voiceOf({...bell,action:"keep"})).toBeUndefined();
  expect(voiceOf({...fruit,effects:[]})).toBeUndefined();
  expect(voiceOf(rest)).toBeUndefined();
  // Even a second *non-qualifying* core makes the old card ambiguous.
  expect(voiceOf({...weld,effects:[...weld.effects,{source:"kitchen",amount:0}]})).toBeUndefined();
});

it("uses the lowest room per voice, without sorting the source album in place",()=>{
  const song=[key(4,fruit),key(2,rest),key(0,fruit),key(3,weld)];
  const result=arrange(song,undefined);
  expect(result.song.map(c=>c.room)).toEqual([0,2,3,4]);
  expect(result.band).toEqual([song[2],song[3]]);
  expect(lineup(song)).toEqual(result.band);
  expect(result.changes).toEqual([]);
  expect(song.map(c=>c.room)).toEqual([4,2,0,3]);
});

it("covers the existing voice first along a chain and replans safely after every manual flip",()=>{
  const cards=[key(1,fruit),key(0,weld),key(3,bell),key(2,rest)];
  let duets=[old(0,fruit,true),old(1,scrap,true),old(2,scrap)];
  const initial=arrange(cards,duets);
  expect(initial.band.map(card=>voiceOf(card.spin))).toEqual(["kitchen","security","chapel"]);
  expect(initial.changes).toEqual([
    {room:2,earlier:true,voice:"security"},
    {room:1,earlier:false,voice:"kitchen"},
    {room:0,earlier:false,voice:"repair"}
  ]);
  for(const [i,change] of initial.changes.entries()){
    duets=duets.map(d=>d.earlier.room===change.room?{...d,useEarlier:change.earlier}:d);
    const plan=arrange(cards,duets);
    expect(plan.changes).toEqual(initial.changes.slice(i+1));
    expect(plan.band.map(card=>voiceOf(card.spin))).toEqual(expect.arrayContaining(["kitchen","security","chapel"]));
  }
  expect(arrange(cards,duets).band).toHaveLength(4);
});

it("maximizes distinct voices before minimizing flips; no suggestion merely trades one voice for another",()=>{
  const cards=[key(0,fruit),key(1,rest),key(2,rest)];
  const choices=[old(0,scrap),old(1,fruit),old(2,scrap)];
  expect(arrange(cards,choices).changes).toEqual([{room:2,earlier:true,voice:"security"}]);
  expect(arrange(cards,[old(0,scrap)]).changes).toEqual([]);
  const alternatives=[old(0,scrap),old(1,fruit),old(2,bell)];
  expect(arrange(cards,alternatives).changes).toHaveLength(3);
});

it("respects the chosen older print after rebooking and a reload, without crediting a new signature",()=>{
  const first=pay(repair);
  const later=pay(standard(rebookStay(first,1,"kitchen")),1);
  const session=restore(JSON.stringify(rebookStay(later,3,"chapel",2).book));
  const before=JSON.stringify(session.book);
  const plan=arrange(session.book.collection,session.book.duets);
  expect(plan.song).toEqual(playlist(session.book));
  expect(voiceOf(plan.band[0]!.spin)).toBe("repair");
  expect(JSON.stringify(session.book)).toBe(before);
  const next=chooseTake(session,0,false);
  expect(voiceOf(arrange(next.book.collection,next.book.duets).band[0]!.spin)).toBe("kitchen");
  expect(duoState(next).count).toBe(0);
});
