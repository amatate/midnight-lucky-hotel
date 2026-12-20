import type { ReelIndex, ReelSet } from "@/core/types";
import { begin, step, type Ticket } from "../campaign";
import type { Session } from "../journal";
import type { Tune } from "../tuning";

/** Birth ticket and current physical position, not a visible row. */
export type Weld = { room:number; ordinal:number; reel:ReelIndex; index:number };
type WeldBook = { live:readonly Weld[]; before:ReadonlyMap<Ticket,readonly Weld[]> };

// Tuning edits slots, not symbols. A reset can put a factory Wild exactly
// where a weld stood. A copied symbol is inserted AFTER the selected slot.
function edited(welds:readonly Weld[], edit:Tune):readonly Weld[] {
  return welds.flatMap(w=>{
    if(w.reel!==edit.reel)return [w];
    const {index}=w;
    switch(edit.kind){
      case "reset":return [];
      case "trim":return index===edit.index?[]:[{...w,index:index>edit.index?index-1:index}];
      case "copy":return [{...w,index:index>edit.index?index+1:index}];
      case "swap":return [{...w,index:index===edit.index?edit.other:index===edit.other?edit.index:index}];
    }
  });
}

// A real weld spends a silver slot AND changes a physical bell to a Wild.
// Compare with this spin's strips (possibly painted), not factory symbols,
// the temporary display grid, or a cell index before a nudge.
function birth(from:ReelSet,to:ReelSet,room:number,ordinal:number):Weld|undefined {
  for(const reel of [0,1,2] as const){
    if(from[reel]===to[reel])continue;
    const index=from[reel].findIndex((symbol,i)=>symbol==="bell"&&to[reel][i]==="wild");
    if(index>=0)return {room,ordinal,reel,index};
  }
}

/** Replay only this stay's accepted commands. Snapshots are immutable so a
 * later trim or rebooking cannot rewrite where a star was on an old receipt.
 * Keys belong to the caller's current stay, never the replayed ticket copies.
 * A missing key means no prior welds. No storage, preview or future pull. */
export function weldBook(session:Session):WeldBook {
  const {stay}=session;
  const before=new Map<Ticket,readonly Weld[]>();
  let live:readonly Weld[]=[], entry=live;
  if(!stay.machine.silver)return {live,before};
  const {book}=session;
  let s=begin(book.seed,book.core,book.start,book.rules??9);
  for(const command of book.commands){
    const next=step(s,command);
    if(next===s)return {live:[],before:new Map()};
    if(command.type==="next")entry=live;
    if(command.type==="retry")live=entry;
    if(command.type==="tune"&&live.length)live=edited(live,command.edit);
    if(command.type==="collect"){
      if(live.length&&s.room===stay.room&&s.retry===stay.retry){
        const ticket=stay.spins[s.spins.length];
        if(ticket)before.set(ticket,live);
      }
      const a=s.machine,b=next.machine;
      if(a.reels!==b.reels&&live.length)live=live.filter(w=>b.reels[w.reel][w.index]==="wild");
      if(a.core==="repair"&&b.silver>a.silver){
        const weld=birth(a.reels,b.reels,s.room,next.spins.length);
        if(weld)live=[...live,weld];
      }
    }
    s=next;
  }
  return {live:live.filter(w=>stay.machine.reels[w.reel][w.index]==="wild"),before};
}

export function weldTrace(session:Session):readonly Weld[] {
  return weldBook(session).live;
}
