import {expect,it} from "vitest";
import type {Command} from "@/chime/campaign";
import {roundFit} from "@/chime/feedback/round-fit";
import {dispatch,openStay,restore,type Session} from "@/chime/journal";
import {makeRecipe,parseRecipe,parseShelf} from "@/chime/lab/recipes";
import {cloneSetup} from "@/chime/lab/trial";

const pull={type:"pull"} as const;
const keep={type:"collect",action:"keep"} as const;
const round=[pull,keep,pull,keep,pull,keep] as const;
const middle=[pull,keep,pull,keep,pull,{type:"collect",action:1}] as const;
const fit={type:"install",part:"rivet"} as const;
const pin={type:"rivetMode",rivetMode:"pin"} as const;
const loose={type:"rivetMode",rivetMode:"loose"} as const;
const pay={type:"pay",index:5} as const;
const next={type:"next"} as const;
const pass={type:"install",part:null} as const;

function play(s:Session,...commands:Command[]){
  for(const c of commands){
    const after=dispatch(s,c);
    expect(after,c.type).not.toBe(s);
    s=after;
  }
  return s;
}
const workshop=()=>play(openStay(1,"security"),...round);
const reload=(s:Session)=>restore(JSON.stringify(s.book));
function forged({book}:Session,command:unknown){
  return ()=>restore(JSON.stringify({...book,revision:book.revision+1,commands:[...book.commands,command]}));
}
function reject(s:Session,command:unknown){
  expect(dispatch(s,command as Command)).toBe(s);
  expect(forged(s,command)).toThrow();
}

it("replays an actual re-pin on the printed ticket, leaving omitted installs and trades loose",()=>{
  const rest=workshop();
  const original=play(rest,fit,...middle,pay,next);
  const explicit=play(rest,{...fit,rivetMode:"loose"},...middle,pay,next);
  const pinned=play(rest,{...fit,rivetMode:"pin"},...middle,pay,next);
  expect(original.stay.machine).not.toHaveProperty("rivetMode");
  expect(original.stay.machine.rivet).toBe(1);
  expect(explicit.stay.machine.rivetMode).toBe("loose");
  expect(explicit.book.collection).toEqual(original.book.collection);
  expect(pinned.stay.machine).toMatchObject({rivetMode:"pin",rivet:null});
  expect(pinned.book.collection[0]!.spin.effects).toContainEqual(
    expect.objectContaining({source:"recheck",amount:6}));
  const paid=play(rest,{type:"install",part:"echo"},...round,pay);
  const traded=play(paid,{type:"next",trade:"rivet"});
  expect(traded.stay.machine.parts).toEqual(["rivet"]);
  reject(traded,loose);
  reject(paid,{type:"next",trade:"rivet",rivetMode:"pin"});
  for(const session of [original,explicit,pinned,traded])expect(reload(session)).toEqual(session);
});

it("switches only at entry or a break, preserving an outstanding mark, slips and the retry snapshot",()=>{
  const entry=play(workshop(),fit,...middle,pay,next);
  reject(entry,loose);
  const changed=play(entry,pin);
  expect(changed.stay).toEqual({...entry.stay,machine:{...entry.stay.machine,rivetMode:"pin"}});
  expect(play(changed,loose,pin).stay.machine.rivet).toBe(1);
  reject(changed,pin);
  const pending=play(changed,pull);
  reject(pending,loose);
  const first=play(pending,keep);
  reject(first,loose);
  const rest=play(first,pull,keep,pull,keep);
  const switched=play(rest,loose);
  expect(switched.stay.spins).toBe(rest.stay.spins);
  expect(switched.stay.spins[0]!.before).toMatchObject({rivetMode:"pin",rivet:1});
  expect(reload(switched)).toEqual(switched);
  const retry=play(switched,pass,...round,pass,...round,{type:"retry"});
  expect(reload(retry).stay.machine).toEqual(entry.stay.machine);
});

it("keeps the selector on the bench and compares modes using the original nudges",()=>{
  const swap={type:"swap",index:0,slot:1} as const;
  const benched=play(openStay(1,"security",4),...round,{...fit,slot:1,rivetMode:"pin"},...round,swap);
  reject(benched,loose);
  const back=reload(play(benched,swap));
  expect(back.stay.machine.parts[1]).toBe("rivet");
  expect(back.stay.machine.rivetMode).toBe("pin");
  const rest=play(openStay(11,"security"),...middle);
  const proposed=play(rest,{...fit,rivetMode:"pin"});
  const {from,to}=roundFit(rest.stay,proposed.stay.machine)!;
  expect(from.tickets).toEqual(rest.stay.spins);
  expect(to.tickets[0]!.before.rivetMode).toBe("pin");
  expect([from.total,to.total]).toEqual([18,24]);
});

it("rejects c9 modes, missing parts, foreign options and malformed journals",()=>{
  const legacy=restore(JSON.stringify({...openStay(1,"security").book,rules:undefined}));
  const old=play(legacy,...round);
  for(const rivetMode of ["loose","pin"])reject(old,{...fit,rivetMode});
  const oldEntry=play(old,fit,...middle,pay,next);
  expect(reload(oldEntry)).toEqual(oldEntry);
  reject(oldEntry,pin);
  const rest=workshop(), entry=play(rest,fit,...round,pay,next);
  reject(rest,pin);
  reject(rest,{type:"install",part:"echo",rivetMode:"pin"});
  reject(rest,{...fit,rivetMode:"pin",paint:"dab"});
  for(const rivetMode of ["coat",null,0,true]){
    reject(rest,{...fit,rivetMode});
    reject(entry,{type:"rivetMode",rivetMode});
  }
  reject(entry,{type:"rivetMode"});
  expect(forged(entry,{...pin,slot:1})).toThrow();
});

it("accepts old and pinned recipes, including a saved loose mark, but rejects invalid selectors",()=>{
  const entry=play(workshop(),fit,...middle,pay,next);
  for(const s of [entry,play(entry,pin),play(entry,pin,loose)]){
    const run=cloneSetup(s.stay.machine,1);
    const recipe=makeRecipe("Rivet",run);
    expect(parseRecipe(JSON.stringify(recipe)).run).toEqual(run);
    expect(parseShelf(JSON.stringify({version:1,recipes:[recipe]}))).toEqual([recipe]);
    for(const rivetMode of ["new",true,null]){
      const invalid={...recipe,run:{...run,machine:{...run.machine,rivetMode}}};
      expect(()=>parseRecipe(JSON.stringify(invalid))).toThrow();
    }
  }
});

it("compacts only at the journal limit without losing the explicit Loose setting",()=>{
  const {book}=play(workshop(),fit,...round,pay,next);
  const edits=Array.from({length:12000-book.commands.length},(_,i)=>i%2?loose:pin);
  const full=restore(JSON.stringify({...book,commands:[...book.commands,...edits],revision:12001}));
  expect(full.book.commands).toHaveLength(12000);
  const compact=play(full,loose);
  expect(compact.book.commands).toEqual([...book.commands,pin,loose]);
  expect(compact.stay.machine.rivetMode).toBe("loose");
  expect(reload(compact)).toEqual(compact);
});
