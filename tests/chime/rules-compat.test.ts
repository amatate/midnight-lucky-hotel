import { afterEach, describe, expect, it } from "vitest";
import { earlyExit, offers, preview, total, type Command } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, openStay, readSession, restore, saveSession, type Session } from "@/chime/journal";

const pull={type:"pull"} as const;
const keep={type:"collect",action:"keep"} as const;
const pass={type:"install",part:null} as const;
const round=[pull,keep,pull,keep,pull,keep] as const;
const room=[...round,pass,...round] as const;
const retry={type:"retry"} as const;
function run(s:Session,...commands:Command[]) {
  for(const c of commands){
    const next=dispatch(s,c);
    expect(next,c.type).not.toBe(s);
    s=next;
  }
  return s;
}

// A literal V1 key, not regenerated from whichever scoring rules happen to run.
const twinCommands:Command[]=[...round,{type:"install",part:"twins"},pull,
  {type:"collect",action:1},pull,keep,pull,keep];
const legacy={
  version:1,revision:twinCommands.length+2,seed:1015,start:0,core:"kitchen",
  commands:[...twinCommands,{type:"pay",index:0}],
  collection:[{room:0,total:41,topup:0,spin:{ordinal:1,action:"keep",
    grid:[["bell","blank","lemon"],["bell","lemon","cherry"],["cherry","seven","lemon"]],
    effects:[],lines:[],payout:0}}]
};

describe("Chime V1 rules compatibility",()=>{
  afterEach(()=>localStorage.removeItem(CHIME_SAVE));
  it("loads an unmarked paid c9 stay, continues it, then starts c10 with its key",()=>{
    const text=JSON.stringify(legacy);
    localStorage.setItem(CHIME_SAVE,text);
    const prior=readSession()!;
    expect(JSON.stringify(prior.book)).toBe(text);
    expect(prior.stay).toMatchObject({rules:9,bag:9,phase:"paid"});
    expect(prior.stay.spins[3]?.effects).toContainEqual(expect.objectContaining({source:"twins",amount:20}));
    const next=run(prior,{type:"next"},pull);
    expect(next.stay).toMatchObject({rules:9,room:1,phase:"choose"});
    saveSession(next,prior);
    expect(readSession()).toEqual(next);
    const fresh=openStay(1015,"kitchen",0,next.book);
    expect(fresh.book).toMatchObject({version:1,rules:10,collection:legacy.collection});
    const bill=run(fresh,...twinCommands);
    expect(total(bill.stay)).toBe(21);
    expect(dispatch(bill,{type:"pay",index:0})).toBe(bill);
    saveSession(bill,next);
    expect(readSession()).toEqual(bill);
  });
  it("allows explicit c9 but never guesses unknown, malformed or incompatible versions",()=>{
    expect(restore(JSON.stringify({...legacy,rules:9})).stay.rules).toBe(9);
    for(const rules of [null,8,11,"9",true,10])
      expect(()=>restore(JSON.stringify({...legacy,rules}))).toThrow();
  });
  it("uses the saved chapel charge rule for previews and settlement",()=>{
    const now=openStay(4,"chapel");
    const old=restore(JSON.stringify({...now.book,rules:undefined}));
    for(const start of [old,now]){
      const first=run(start,pull);
      const shown=preview(first.stay,"keep");
      expect(shown.lines.some(w=>w.lineId.startsWith("diagonal-"))).toBe(true);
      expect(shown.machine.omen).toBe(start===old?0:1);
      expect(run(first,keep).stay.machine).toEqual(shown.machine);
    }
  });
  it("replays a paid c9 redraw at later breaks without changing c10 choices",()=>{
    const now=openStay(4,"kitchen");
    const old=restore(JSON.stringify({...now.book,rules:undefined}));
    for(const start of [old,now]){
      const atBreak=run(start,...room,{type:"pay",index:0},{type:"next"},...round,
        {type:"exchange"},pass,...round);
      const part=start===old?"echo":"warmth";
      expect(offers(atBreak.stay)).toEqual(["twins","supper",part]);
      const after=run(atBreak,{type:"install",part});
      expect(restore(JSON.stringify(after.book))).toEqual(after);
    }
  });
});

describe("Gramophone early exit",()=>{
  const seven=(seed:number)=>run(openStay(seed,"kitchen",4),...room,pass,pull,keep);
  it("allows leaving, retrying once or taking the last spin if a recording is impossible",()=>{
    const start=seven(287);
    expect(earlyExit(start.stay)).toBe(false);
    expect(dispatch(start,retry)).toBe(start);
    const dead=run(start,pull,keep);
    expect(earlyExit(dead.stay)).toBe(true);
    expect(run(dead,{type:"leave"}).stay.phase).toBe("checkout");
    const later=run(dead,pull);
    expect(earlyExit(later.stay)).toBe(false);
    expect(run(later,keep).stay.phase).toBe("bill");
    const reset=run(dead,retry);
    expect(reset.stay).toMatchObject({phase:"rest",room:4,spins:[],retry:4,bag:0,rules:10});
    expect(restore(JSON.stringify(reset.book))).toEqual(reset);
    const spent={...dead,stay:{...dead.stay,retry:2}};
    expect(dispatch(spent,retry)).toBe(spent);
    expect(earlyExit({...dead.stay,room:6})).toBe(false);
  });
  it("does not interrupt a recordable eighth spin or a live recording",()=>{
    const recordable=run(seven(1),pull,keep);
    expect(earlyExit(recordable.stay)).toBe(false);
    expect(run(recordable,{type:"record",index:7}).stay.recording).toBe(7);
    const live=run(seven(2),{type:"record",index:6},pull,keep);
    expect(live.stay.spins[7]?.payout).toBe(0);
    expect(earlyExit(live.stay)).toBe(false);
    expect(dispatch(live,retry)).toBe(live);
  });
});
