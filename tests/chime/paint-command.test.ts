import { expect, it } from "vitest";
import { offers, preview, type Command } from "@/chime/campaign";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";

const pull={type:"pull"} as const;
const keep={type:"collect",action:"keep"} as const;
const three=[pull,keep,pull,keep,pull,keep] as const;
const fit={type:"install",part:"lacquer"} as const;
const dab={type:"paint",paint:"dab"} as const;
const coat={type:"paint",paint:"coat"} as const;
const pass={type:"install",part:null} as const;
const upstairs=[...three,{type:"pay",index:4},{type:"next"}] as const;

function play(s:Session,...commands:Command[]){
  for(const cmd of commands){
    const next=dispatch(s,cmd);
    expect(next,cmd.type).not.toBe(s);
    s=next;
  }
  return s;
}
function standard(rules:9|10=10){
  const book=openStay(324,"kitchen").book;
  return play(restore(JSON.stringify({...book,rules:rules===9?undefined:10})),...three);
}
const arrive=()=>play(standard(),fit,...upstairs);
const reload=(s:Session)=>restore(JSON.stringify(s.book));
function reject(s:Session,command:unknown){
  expect(dispatch(s,command as Command)).toBe(s);
  expect(()=>restore(JSON.stringify({...s.book,revision:s.book.revision+1,commands:[...s.book.commands,command]}))).toThrow();
}

it("keeps implicit and explicit coats distinct on disk without changing the paid card or stops",()=>{
  const workshop=standard();
  const legacy=play(workshop,fit,...upstairs);
  const explicit=play(workshop,{...fit,paint:"coat"},...upstairs);
  const touch=play(workshop,{...fit,paint:"dab"},...upstairs);
  expect(legacy.stay.machine).not.toHaveProperty("paint");
  expect(explicit.stay.machine.paint).toBe("coat");
  expect(touch.stay.machine.paint).toBe("dab");
  expect(explicit.book.collection).toEqual(legacy.book.collection);
  expect(explicit.stay.machine.reels).toEqual(legacy.stay.machine.reels);
  expect(touch.stay.machine.reels[1][7]).toBe("cherry");
  expect(explicit.stay.machine.reels[1][7]).toBe("bell");
  for(const s of [legacy,explicit,touch]){
    expect(reload(s)).toEqual(s);
    expect(play(s,pull).stay.pending).toEqual([11,0,3]);
  }
});

it("switches only before the first draw or at a break and never rewrites previous decisions",()=>{
  const fresh=arrive();
  reject(fresh,coat);
  const active=play(fresh,dab);
  expect(active.stay).toEqual({...fresh.stay,machine:{...fresh.stay.machine,paint:"dab"}});
  reject(active,dab);
  const drawn=play(active,pull);
  reject(drawn,coat);
  expect(preview(drawn.stay,"keep").effects.some(e=>e.source==="lacquer")).toBe(false);
  const first=play(drawn,keep);
  reject(first,coat);
  const rest=play(first,pull,keep,pull,keep);
  const switched=play(rest,coat);
  expect(switched.stay.spins).toBe(rest.stay.spins);
  expect(switched.stay.spins[0]!.before.paint).toBe("dab");
  expect(offers(switched.stay)).toEqual(offers(rest.stay));
  const fitted=play(switched,{type:"install",part:"supper",meal:"other"});
  expect(fitted.stay.machine).toMatchObject({meal:"other",paint:"coat"});
  reject(fitted,dab);
  expect(reload(fitted)).toEqual(fitted);
});

it("keeps the paint choice on a spare, and restores the entry setting on rebooking",()=>{
  const fitting=play(openStay(324,"kitchen",4),...three);
  const choice={...fit,slot:1,paint:"dab"} as const;
  const swapped=play(fitting,choice,...three,{type:"swap",slot:1,index:0});
  expect(swapped.stay.bench).toContain("lacquer");
  reject(swapped,coat);
  const back=play(swapped,{type:"swap",slot:1,index:0});
  expect(back.stay.machine).toMatchObject({paint:"dab",parts:["curtain","lacquer","echo","warmth"]});
  expect(reload(back)).toEqual(back);

  const entry=arrive();
  const failed=play(entry,...three,pass,pull,{type:"collect",action:0},pull,keep,pull,keep,dab,pass,...three);
  expect(failed.stay.machine.paint).toBe("dab");
  const retry=play(failed,{type:"retry"});
  expect(retry.stay.machine).toEqual(entry.stay.machine);
  expect(reload(retry)).toEqual(retry);
});

it("rejects foreign modes, invalid phases, absent paint and every explicit c9 setting",()=>{
  const old=standard(9),now=standard();
  for(const mode of ["coat","dab"])reject(old,{...fit,paint:mode});
  reject(play(old,fit,...upstairs),dab);
  reject(now,dab);
  reject(now,{type:"install",part:null,paint:"dab"});
  reject(now,{type:"install",part:"infection",paint:"coat"});
  reject(now,{...fit,paint:"dab",meal:"fruit"});
  const fresh=arrive();
  for(const paint of [true,"future",null,0]){
    reject(now,{...fit,paint});
    reject(fresh,{type:"paint",paint});
  }
  reject(fresh,{type:"paint"});
  const bank=play(now,fit,...three);
  reject(bank,dab);
  reject(play(bank,{type:"pay",index:4}),dab);
  reject(play(fresh,{type:"leave"}),dab);
  for(const extra of [{...dab,slot:0},{...dab,meal:"fruit"}]){
    expect(()=>restore(JSON.stringify({...fresh.book,commands:[...fresh.book.commands,extra],
      revision:fresh.book.revision+1}))).toThrow();
  }
});

it.each([5998,5999])("compacts a full 12k journal without crossing another edit (%i initial switches)",count=>{
  const {book}=arrive();
  const core={type:"core",core:"security"} as const;
  const toggles=Array.from({length:12000-book.commands.length-1},(_,i)=>i%2?coat:dab);
  const commands=[...book.commands,...toggles.slice(0,count),core,...toggles.slice(count)];
  const loaded=restore(JSON.stringify({...book,commands,revision:12001}));
  expect(loaded.book.commands).toHaveLength(12000);
  expect(loaded.stay.machine.paint).toBe("coat");
  const next=play(loaded,pull);
  const effective=count%2?[dab,core,coat]:[dab,coat,core,dab,coat];
  expect(next.book.commands).toEqual([...book.commands,...effective,pull]);
  expect(next.book.revision).toBe(12002);
  expect(next.stay.pending).toEqual([11,0,3]);
  expect(reload(next)).toEqual(next);
});
