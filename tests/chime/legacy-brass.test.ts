import { afterEach, describe, expect, it, vi } from "vitest";
import { offers, preview, total, type Command } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, readSession, restore, saveSession, type Session } from "@/chime/journal";
import { makeBackup, previewBackup } from "@/chime/backup/backup";

const pull={type:"pull"} as const;
const keep={type:"collect",action:"keep"} as const;
const pass={type:"install",part:null} as const;
const three=[pull,keep,pull,keep,pull,keep] as const;
const left={type:"collect",action:0} as const;

// Captured before any paint control existed. Never derive the key, stops or
// payouts from the implementation under test: c9 and c10 end on the same sum
// but open the vat on different tickets.
const middle=[[0,1],[1,1],[2,1]];
const bottom=[[0,2],[1,2],[2,2]];
const card={room:0,total:65,topup:0,spin:{
  ordinal:5,action:"keep",payout:6,
  grid:[["wild","cherry","lemon"],["blank","cherry","seven"],["bell","cherry","lemon"]],
  effects:[{source:"base",amount:6,cells:middle},{source:"kitchen",amount:0,cells:middle},
    {source:"lacquer",amount:0,cells:[[1,1]]}],
  lines:[{lineId:"middle",symbol:"cherry",cells:middle,multiplier:0.6}]
}};
const oldBook={
  version:1,revision:24,seed:324,start:0,core:"kitchen",
  commands:[...three,{type:"install",part:"lacquer"},...three,{type:"pay",index:4},{type:"next"},
    ...three,{type:"install",part:"twins"},pull],
  collection:[card]
};
const entry=["lemon","cherry","bell","cherry","wild","lemon","blank","bell","seven","lemon","cherry","bell"];
const before=entry.with(1,"bell"), after=before.with(3,"bell");

function run(s:Session,...commands:Command[]) {
  for(const command of commands){
    const next=dispatch(s,command);
    expect(next,command.type).not.toBe(s);
    s=next;
  }
  return s;
}

function device(raw?:string) {
  const data=new Map<string,string>();
  if(raw)data.set(CHIME_SAVE,raw);
  return {
    getItem:(k:string)=>data.get(k)??null,
    setItem:(k:string,v:string)=>{data.set(k,v);},
    removeItem:(k:string)=>{data.delete(k);}
  };
}
afterEach(()=>vi.unstubAllGlobals());

describe.each([9,10] as const)("pre-switch c%i Brass paint",rules=>{
  const raw=JSON.stringify(rules===9?oldBook:{...oldBook,rules:10});
  const old=rules===9;
  it("restores the paid key and previews a nudge without painting the ticket itself",()=>{
    const s=restore(raw);
    expect(JSON.stringify(s.book)).toBe(raw);
    expect(s.stay).toMatchObject({rules,room:1,phase:"choose",bag:33,cards:[card],pending:[9,1,9]});
    expect(s.stay.entry.machine.reels[1]).toEqual(entry);
    expect(s.stay.machine.reels[1]).toEqual(before);
    expect(s.stay.spins.map(t=>t.payout)).toEqual([52,0,0]);
    const shown=preview(s.stay,0);
    const ticket={
      payout:12,grid:[["cherry","wild","cherry"],["bell","bell","cherry"],["bell","lemon","cherry"]],
      lines:[{lineId:"bottom",symbol:"cherry",cells:bottom,multiplier:0.6}],
      effects:[{source:"base",amount:12,cells:bottom},{source:"kitchen",amount:0,cells:bottom},
        {source:"lacquer",amount:0,cells:[[1,2]]},...(old?[{source:"twins",amount:0,cells:bottom}]:[])]
    };
    expect(shown).toMatchObject(ticket);
    expect(shown.machine.reels[1]).toEqual(after);
    expect(shown.machine.fruit).toBe(old?2:1);
    expect(s.stay.machine.reels[1]).toEqual(before);
    const banked=run(s,left);
    expect(banked.stay.spins[3]).toMatchObject({...ticket,ordinal:4,action:0,stops:[9,1,9],gear:true});
    expect(banked.stay.machine).toEqual(shown.machine);
    expect(restore(JSON.stringify(banked.book))).toEqual(banked);
  });

  it("round-trips the untouched journal, pays the historical tickets and restores only entry paint on retry",()=>{
    const target=device();
    previewBackup(makeBackup(device(raw)),target).apply();
    expect(target.getItem(CHIME_SAVE)).toBe(raw);
    vi.stubGlobal("localStorage",target);
    const start=readSession()!;
    const rest=run(start,left,pull,keep,pull,keep);
    expect(total(rest.stay)).toBe(old?152:112);
    expect(rest.stay.machine.fruit).toBe(old?0:2);
    expect(rest.stay.machine.reels[1]).toEqual(after);
    expect(offers(rest.stay)).toEqual(["pastry","infection","curtain"]);
    saveSession(rest,start);
    const resumed=readSession()!;
    expect(resumed).toEqual(rest);
    const bill=run(resumed,pass,...three);
    expect(bill.stay.spins.map(t=>t.stops)).toEqual([
      [11,0,3],[3,0,1],[4,1,0],[9,1,9],[9,7,9],[8,3,6],[6,1,11],[4,8,8],[11,9,0]
    ]);
    expect(bill.stay.spins.map(t=>t.payout)).toEqual([52,0,0,12,30,old?58:18,0,0,old?12:52]);
    expect(total(bill.stay)).toBe(164);
    expect(bill.stay.machine.fruit).toBe(old?2:1);
    expect(bill.stay.machine.reels[1]).toEqual(after.with(10,"bell"));
    expect(bill.book.commands.slice(0,23)).toEqual(oldBook.commands);
    expect(bill.book.rules).toBe(old?undefined:10);
    const retry=run(restore(JSON.stringify(bill.book)),{type:"retry"});
    expect(retry.stay.machine.reels[1]).toEqual(entry);
    expect(retry.stay.machine.parts).toEqual(["lacquer"]);
    expect(offers(retry.stay)).toEqual(["infection","warmth","hymn"]);
    const again=run(retry,pass,pull);
    expect(again.stay.pending).toEqual([11,3,8]);
    saveSession(again,resumed);
    expect(readSession()).toEqual(again);
  });
});
