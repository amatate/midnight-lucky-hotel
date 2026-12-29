import {begin, lampActive, step, type Stay} from "../campaign";
import type {Session} from "../journal";
import type {Action, Machine, Part} from "../types";
import {comparison} from "./ledger";
import {encore} from "../lesson/encore";

// The same entitlement, refund and loadout as the real command. Never offer a
// confirmation in a state in which pressing the button wouldn't do anything.
export function rebooking(s:Stay) {
  const next=step(s,{type:"retry"});
  if(next===s)return;
  const items=(m:Stay)=>[...m.machine.parts,...m.bench];
  const old=items(s),kept=items(next);
  return {
    next,
    returned:old.filter(id=>!kept.includes(id)),
    restored:kept.filter(id=>!old.includes(id)),
    resetStrip:s.machine.reels.some((strip,i)=>strip.length!==next.machine.reels[i]!.length||
      strip.some((symbol,j)=>symbol!==next.machine.reels[i]![j]))
  };
}

export type Move={index:number;action:Exclude<Action,"keep">}|null;

// Reconstruct only *banked* spins before the reset. In particular never
// draw a ticket from the new stream. First-round stops are on entry-length
// reels, even when an old visit later trimmed or copied a symbol.
export function oldRound({book,stay}:Session) {
  if(stay.retry!==stay.room||stay.phase!=="rest"||stay.spins.length)return;
  const i=book.commands.findIndex(c=>c.type==="retry");
  if(i===-1)return;
  let prior=begin(book.seed,book.core,book.start,book.rules??9);
  for(const c of book.commands.slice(0,i))prior=step(prior,c);
  if(prior.room!==stay.room||prior.spins.length<3||step(prior,{type:"retry"})===prior)return;
  const lamp=lampActive(stay)?stay.lamp:null;
  const stops=prior.spins.slice(0,3).map(ticket=>({...ticket,before:stay.machine,lamp}));
  const held=encore({...stay,spins:stops},stay.machine.core);
  if(held)return {...stay,spins:held.tickets};
}

export function bellAccess(round:Stay,proposed:Machine,index:number) {
  if(proposed.core!=="chapel")return "neither";
  // Ringing is checked on the physical board before scoring. A fitting
  // can already have changed those symbols or the charge on an earlier slip.
  const can=(machine:Machine)=>encore({...round,spins:round.spins.map(ticket=>({...ticket,before:machine}))},
    "chapel",index,"chime");
  const before=can(round.machine),after=can(proposed);
  return before?(after?"both":"before"):(after?"after":"neither");
}

// Compare the two machines from the same entry resources. No leg of a
// comparison can turn an impossible ring into a hold silently.
export function fittingOnPaper(round:Stay,proposed:Machine,part:Part,move:Move) {
  if(move&&![0,1,2].includes(move.index))return;
  const spins=move?round.spins.map((ticket,i)=>({...ticket,
    gear:i<=move.index,action:i===move.index?move.action:ticket.action})):round.spins;
  return comparison({...round,spins},proposed,part);
}

// Point to a slip, not a winning amount. The first legal trigger may add
// nothing or even cost money. This never searches any future tickets.
export function findTrigger(round:Stay,machine:Machine,part:Part) {
  for(const index of [0,1,2])for(const action of [0,1,2,"chime"] as const){
    if(action==="chime"&&machine.core!=="chapel")continue;
    if(fittingOnPaper(round,machine,part,{index,action})?.fired)return {index,action};
  }
}

// A rebook can replace a fitting, then swap it out before the first spin.
// Only credit an item actually new to the loadout, not an existing spare.
export function refitPart(s:Stay):Part|undefined {
  if(s.room!==s.retry||s.spins.length>3)return;
  const fitted=s.spins[0]?.before??s.machine;
  return fitted.parts.find(p=>!s.entry.machine.parts.includes(p)&&!s.entry.bench.includes(p));
}
