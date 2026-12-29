import { begin, step, type KeyCard, type Print, type Stay, type Ticket } from "../campaign";
import type { T } from "../copy";
import type { Book, Session } from "../journal";
import type { Core } from "../types";

export type Stamp = { room:number; ticket:Ticket };
type Stamps = Partial<Record<Core, Stamp>>;
export const duoActors={kitchen:"suzu",security:"akane",repair:"rika",chapel:"celeste"} as const;

export function duoName(core:Core,t:T) {
  switch(core) {
    case "kitchen":return t("铃音","Suzu");
    case "security":return t("赤音","Akane");
    case "repair":return t("莉卡","Rika");
    case "chapel":return t("瑟蕾丝","Celeste");
  }
}

export function duoTask(core:Core,t:T) {
  switch(core) {
    case "kitchen":return t("水果连线，别拨齿","Bank a fruit line untouched");
    case "security":return t("拨齿凑两份废料回收","Nudge and salvage two scraps");
    case "repair":return t("拨齿，把铃铛焊成百搭","Nudge to weld a bell into a Wild");
    case "chapel":return t("钟蓄满两格，见 7 敲钟","Charge twice, then ring on a 7");
  }
}

// Read the actual event, not a similar-looking line or Wild added by a part.
// The action and the event must belong to the same banked ticket.
export function signatureMove(core:Core,{action,effects}:Print) {
  const hit=effects.find(e=>e.source===core);
  if(!hit)return false;
  switch(core) {
    case "kitchen":return action==="keep";
    case "security":return typeof action==="number" && hit.amount>0;
    case "repair":return typeof action==="number" && hit.amount===0;
    case "chapel":return action==="chime" && hit.amount>0;
  }
}

export function qualifies(ticket:Ticket) {
  return signatureMove(ticket.before.core,ticket);
}

function sign(stamps:Stamps, {room,spins}:Stay) {
  for(const ticket of spins) {
    const core=ticket.before.core;
    if(!stamps[core] && qualifies(ticket))stamps[core]={room,ticket};
  }
}

// A paid card keeps its identity across moves in this stay, not across reloads
// or seeds. Its selected print is not necessarily the performance we need.
const history=new WeakMap<KeyCard,Stamps>();
function earlier(book:Book, last:KeyCard):Stamps {
  const known=history.get(last);
  if(known)return known;
  const stamps:Stamps={};
  let room=begin(book.seed,book.core,book.start,book.rules??9);
  for(const command of book.commands) {
    const next=step(room,command);
    if(next===room)return {};
    // Wait until payment: an abandoned attempt is not part of the record.
    if(command.type==="pay") {
      sign(stamps,next);
      if(next.room===last.room) {
        history.set(last,stamps);
        return stamps;
      }
    }
    room=next;
  }
  return {};
}

export function duoState({book,stay}:Session) {
  const prior=stay.cards.findLast(card=>card.room<stay.room);
  const stamps:Stamps=prior?{...earlier(book,prior)}:{};
  // Always re-read the live attempt: retry, undo and a fresh stay discard
  // tickets. Previewing, changing cores or choosing a print never earns one.
  sign(stamps,stay);
  const spin=stay.spins.at(-1);
  const last=spin && stamps[spin.before.core];
  const latest=last && last.ticket===spin && book.commands.at(-1)?.type==="collect" ? last : undefined;
  return {count:Object.keys(stamps).length, stamps, latest};
}
