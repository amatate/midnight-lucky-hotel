import {expect,it} from "vitest";
import {CORES,offers,step,total,type Command,type Stay} from "@/chime/campaign";
import {dispatch,openStay,restore,type Session} from "@/chime/journal";
import {translateFor} from "@/chime/copy";
import {bellAccess,fittingOnPaper,findTrigger,oldRound,rebooking,refitPart,type Move} from "@/chime/feedback/rebooking";
import {fieldNote} from "@/chime/lesson/encore-follow";

const round=[{type:"pull"},{type:"collect",action:"keep",again:true},
  {type:"collect",action:"keep",again:true},{type:"collect",action:"keep"}] as const;
const pass={type:"install",part:null} as const, retry={type:"retry"} as const;
function play(start:Session,...moves:Command[]){
  return moves.reduce((s,c)=>{
    const next=dispatch(s,c);
    if(next===s)throw Error("Invalid command: "+JSON.stringify(c));
    return next;
  },start);
}
const reload=(s:Session)=>restore(JSON.stringify(s.book));

// Start from the actual install, feed real old stops, and collect in
// order. This path does not use roundFit, encore or the preview models.
function bank(start:Stay,old:Stay,move:Move){
  let s=start;
  for(let i=0;i<3;i++){
    const next=step({...s,phase:"choose",pending:old.spins[i]!.stops},
      {type:"collect",action:move?.index===i?move.action:"keep"});
    if(next.pending)return;
    s=next;
  }
  return s;
}

it("compares both sides against real collect commands for every core and legal placement on three slips",()=>{
  const failed=play(openStay(79,"kitchen"),...round,pass,...round);
  for(const core of CORES){
    const start=reload(play(failed,retry,{type:"core",core}));
    const paper=oldRound(start)!;
    const untouched=play(start,pass);
    const moves:Move[]=[null,...[0,1,2].flatMap(index=>
      ([0,1,2,"chime"] as const).map(action=>({index,action})))];
    for(const part of offers(start.stay)){
      const fit=play(start,{type:"install",part});
      for(const move of moves){
        const proof=fittingOnPaper(paper,fit.stay.machine,part,move);
        const a=bank(untouched.stay,failed.stay,move);
        const b=bank(fit.stay,failed.stay,move);
        if(!a||!b){expect(proof).toBeUndefined();continue}
        expect(proof!.rows.map(r=>r.from)).toEqual(a.spins);
        expect(proof!.rows.map(r=>r.to)).toEqual(b.spins);
      }
    }
    expect(start).toEqual(reload(start));
    expect(oldRound(untouched)).toBeUndefined();
  }
});

it.each([[686,"infection",true],[857,"lacquer",false]] as const)(
  "never compares a ring with an unannounced hold in Panorama %i",(seed,part,canRingBefore)=>{
    const failed=play(openStay(seed,"kitchen",2),...round,pass,...round);
    const start=play(failed,retry,{type:"core",core:"chapel"});
    const move={index:2,action:"chime"} as const;
    const a=play(start,pass),b=play(start,{type:"install",part});
    expect(!!bank(a.stay,failed.stay,move)).toBe(canRingBefore);
    expect(!!bank(b.stay,failed.stay,move)).toBe(!canRingBefore);
    expect(bellAccess(oldRound(start)!,b.stay.machine,2)).toBe(canRingBefore?"before":"after");
    expect(fittingOnPaper(oldRound(start)!,b.stay.machine,part,move)).toBeUndefined();
  });

it("resets later tape edits before reading a stop that no longer fits on the shortened reel",()=>{
  const current=openStay(54,"kitchen");
  for(const initial of [current,restore(JSON.stringify({...current.book,rules:undefined}))]){
    const failed=play(initial,...round,{type:"tune",edit:{kind:"trim",reel:1,index:0}},...round);
    expect(failed.stay.machine.reels[1]).toHaveLength(11);
    expect(rebooking(failed.stay)?.resetStrip).toBe(true);
    const fresh=reload(play(failed,retry));
    const paper=oldRound(fresh)!;
    expect(paper.spins.some(x=>x.stops[1]===11)).toBe(true);
    expect(paper.spins).toEqual(failed.stay.spins.slice(0,3));
    expect(fresh.stay.machine.reels[1]).toHaveLength(12);
    expect(rebooking(fresh.stay)).toBeUndefined();
  }
});

it("quotes only entry resources and never repeats an exchange refund",()=>{
  const start=play(openStay(4,"kitchen"),...round,pass,...round,{type:"pay",index:0},{type:"next"});
  const next=play(start,...round,{type:"exchange"},{type:"install",part:"lacquer"},...round,pass,...round);
  expect(next.stay.bag).toBe(16);
  const reset=rebooking(next.stay)!;
  expect(reset.returned).toEqual(["lacquer"]);
  expect(reset.next.bag).toBe(36);
  const again=play(next,retry);
  expect(again.stay).toEqual(reset.next);
  expect(again.stay.cards).toEqual(start.stay.cards);
  expect(total(again.stay)).toBe(0);
  expect(dispatch(again,retry)).toBe(again);
  expect(oldRound(play(again,{type:"flip"}))!.spins.every(t=>t.lamp==="diagonal-down")).toBe(true);
});

it("credits actual new ticket events, not the rehearsal or all of a multi-line payout",()=>{
  const first=play(openStay(79,"kitchen"),...round,pass,...round,retry,{type:"core",core:"chapel"});
  const fitted=play(first,{type:"install",part:"curtain"});
  expect(findTrigger(oldRound(first)!,fitted.stay.machine,"curtain")).toEqual({index:0,action:2});
  expect(refitPart(fitted.stay)).toBe("curtain");
  const real=reload(play(fitted,...round));
  expect(total(real.stay)).toBe(63);
  expect(fieldNote(real.stay,translateFor(false))).toBe("谢幕灯 · #1/#2 触发 · 直接加分 +12");
  expect(fieldNote(real.stay,translateFor(true))).toContain("Direct +12");
  expect(oldRound(real)).toBeUndefined();
});
