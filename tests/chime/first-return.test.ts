import { expect, it } from "vitest";
import { offers, returnOffers, step, type Command } from "@/chime/campaign";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import type { Part } from "@/chime/types";

const round=[{type:"pull"},{type:"collect",action:"keep",again:true},
  {type:"collect",action:"keep",again:true},{type:"collect",action:"keep"}] as const;
const pay={type:"pay",index:5} as const;
const pass={type:"install",part:null} as const;
function play(start:Session,...commands:Command[]) {
  return commands.reduce((s,command)=>{
    const next=dispatch(s,command);
    if(next===s)throw Error("Illegal command: "+JSON.stringify(command));
    return next;
  },start);
}
const bill=(rest:Session,part:Part|null)=>play(rest,{type:"install",part},...round);
const reload=(s:Session)=>restore(JSON.stringify(s.book));

it.each([["kitchen","dab"],["security","coat"]] as const)(
  "reopens the actual %s tray after payment and takes the free replacement into Garden and its retry",(core,paint)=>{
    const first=play(openStay(0,"kitchen"),...round);
    const rest=core==="kitchen"?first:play(first,{type:"core",core});
    const unpaid=bill(rest,"echo");
    expect(returnOffers(unpaid.stay)).toEqual([]);
    expect(dispatch(unpaid,{type:"next",trade:"lacquer"})).toBe(unpaid);

    const paid=play(unpaid,pay);
    const snapshot=JSON.stringify(paid);
    const choices=offers(rest.stay).filter(id=>id!=="echo");
    expect(choices).toEqual(["lacquer",core==="kitchen"?"supper":"curtain"]);
    expect(returnOffers(reload(paid).stay)).toEqual(choices);
    const standard=play(paid,{type:"next"});
    expect(standard.stay.machine.parts).toEqual(["echo"]);
    for(const trade of choices){
      const next=play(paid,{type:"next",trade});
      const machine={...standard.stay.machine,parts:[trade],...(trade==="lacquer"?{paint}:{})};
      expect(next.stay).toEqual({...standard.stay,machine,entry:{...standard.stay.entry,machine}});
      expect(next.stay.bag).toBe(paid.stay.bag);
      expect(next.book.collection).toEqual(paid.book.collection);
      expect(reload(next)).toEqual(next);
      expect(dispatch(next,{type:"next",trade})).toBe(next);
    }
    const garden=play(paid,{type:"next",trade:"lacquer"});
    const retry=play(garden,...round,pass,...round,pass,...round,{type:"retry"});
    expect(retry.stay.machine).toEqual(garden.stay.machine);
    expect(retry.stay.bag).toBe(garden.stay.bag);
    expect(reload(retry)).toEqual(retry);
    expect(JSON.stringify(paid)).toBe(snapshot);
  });

it.each([[4,"twins",4],[2,"twins",5],[1,"pastry",6]] as const)(
  "a zero-point trigger still counts (seed %i, %s on ticket #%i)",(seed,part,ordinal)=>{
    const rest=play(openStay(seed,"kitchen"),...round);
    const paid=play(bill(rest,part),pay);
    const hits=paid.stay.spins.flatMap(t=>t.effects.filter(e=>e.source===part).map(e=>[t.ordinal,e.amount]));
    expect(hits).toEqual([[ordinal,0]]);
    expect(returnOffers(paid.stay)).toEqual([]);
    const trade=offers(rest.stay).find(p=>p!==part)!;
    expect(step(paid.stay,{type:"next",trade})).toBe(paid.stay);
  });

it("never returns an idle part brought in by rebooking; only the new final slot can change",()=>{
  const rest=play(openStay(13,"kitchen"),...round,pass,...round,{type:"retry"},
    {type:"install",part:"twins"},...round);
  const carried=play(bill(rest,null),pay);
  expect(carried.stay.machine.parts).toEqual(["twins"]);
  expect(returnOffers(carried.stay)).toEqual([]);
  const paid=play(bill(rest,"lacquer"),pay);
  expect(returnOffers(paid.stay)).toEqual(["curtain","supper"]);
  const garden=play(paid,{type:"next",trade:"curtain"});
  expect(reload(garden).stay.machine.parts).toEqual(["twins","curtain"]);
});

it("rejects self-trades, off-tray parts and malformed journal commands instead of silently advancing",()=>{
  const paid=play(bill(play(openStay(0,"kitchen"),...round),"echo"),pay);
  for(const trade of ["echo","twins"] as const)expect(dispatch(paid,{type:"next",trade})).toBe(paid);
  const {book}=paid;
  for(const fields of [{trade:"echo"},{trade:"twins"},{trade:"bogus"},{trade:null},{trade:"lacquer",slot:0}]){
    const commands=[...book.commands,{type:"next",...fields}];
    expect(()=>restore(JSON.stringify({...book,commands,revision:book.revision+1}))).toThrow();
  }
});

it("keeps unversioned c9 stays and later six-ticket rooms on the ordinary next command",()=>{
  const old=restore(JSON.stringify({...openStay(0,"kitchen").book,rules:undefined}));
  expect(old.stay.rules).toBe(9);
  for(const [start,part] of [[old,"echo"],[openStay(1,"kitchen",2),"infection"]] as const){
    const paid=play(bill(play(start,...round),part),pay);
    expect(returnOffers(paid.stay)).toEqual([]);
    expect(dispatch(paid,{type:"next",trade:"lacquer"})).toBe(paid);
    const next=play(paid,{type:"next"});
    expect(reload(next).stay.machine.parts).toEqual(paid.stay.machine.parts);
  }
});
