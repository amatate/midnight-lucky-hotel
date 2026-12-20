import { isTune } from "./tuning";
import { BASE_PAYTABLE } from "@/content/base-machine";
import { PAYLINES } from "@/core/paylines";
import type { LineWin } from "@/core/types";
import { begin, CORES, ROOMS, step, windows, type Command, type Entry, type KeyCard, type Print, type Stay, type Task } from "./campaign";
import { PARTS, type Core } from "./types";
import { CURRENT_RULES, type Rules } from "./score";

export const CHIME_SAVE="midnight-lucky-hotel.chime.stay.v1";
// The wallet is replayable from commands. The optional B-side is a player
// preference from a previous stay and can never affect the wallet or the seed.
export interface Duet { earlier:KeyCard; useEarlier:boolean }
export interface Cut { recorded:Print; reply:Print }
type Skyline = readonly LineWin["lineId"][];
export interface Book {
  version:1; rules?:Rules; revision:number; seed:number; start:Entry; core:Core;
  commands:readonly Command[]; collection:readonly KeyCard[];
  duets?:readonly Duet[];
  lastPair?:readonly Task[];
  concert?:readonly KeyCard[];
  cut?:Cut;
  post?:{latest:Skyline; earlier?:Skyline};
}
export interface Session {book:Book; stay:Stay}

export function openStay(seed:number,core:Core,start:Entry=0,previous?:Book):Session {
  return {
    book:{version:1,rules:CURRENT_RULES,revision:(previous?.revision??0)+1,seed,start,core,commands:[],collection:previous?.collection??[],
      ...(previous?.duets?.length?{duets:previous.duets}:{}),
      ...(previous?.lastPair?{lastPair:previous.lastPair}:{}),
      ...(previous?.concert?{concert:previous.concert}:{}),
      ...(previous?.post?{post:previous.post}:{}),
      ...(previous?.cut?{cut:previous.cut}:{})},
    stay:begin(seed,core,start)
  };
}

// Array order is musical/visual; JSON property order is not.
const printFields=["room","total","topup","spin","ordinal","action","payout","grid","lines","effects",
  "lineId","symbol","cells","multiplier","source","amount"];
function samePrint(a:KeyCard|Print,b:KeyCard|Print) {
  return JSON.stringify(a,printFields)===JSON.stringify(b,printFields);
}

function print({ordinal,action,grid,effects,lines,payout}:Print):Print {
  return {ordinal,action,grid,effects,lines,payout};
}
// The pressed key may be a third, unrelated ticket. Only payment commits a cut.
function paidCut(s:Stay):Cut {
  const i=s.recording;
  check(s.room===4 && i!==null);
  const recorded=s.spins[i]!;
  const reply=s.spins.find((t,j)=>j>i && t.payout>=recorded.payout);
  check(reply);
  return {recorded:print(recorded),reply:print(reply)};
}

const skyline=(s:Stay):Skyline=>windows(s.spins);

function paidPost(s:Stay, book:Book, duets:Book["duets"]):NonNullable<Book["post"]> {
  const latest=skyline(s);
  const retained=duets?.find(d=>d.earlier.room===2)?.earlier;
  if(!retained || !book.post)return {latest};
  // Equal printed tickets (even equal room totals) can have different skies.
  // Follow the actual object kept by the duet, never the matching print.
  const earlier=retained===book.collection.find(k=>k.room===2) ? book.post.latest
    : retained===book.duets?.find(d=>d.earlier.room===2)?.earlier ? book.post.earlier : undefined;
  return earlier ? {latest,earlier} : {latest};
}

export function dispatch(session:Session,c:Command):Session {
  const {stay,book}=session;
  const next=step(stay,c);
  if(next===stay)return session;
  let collection=book.collection;
  let duets=book.duets;
  let archive:Pick<Book,"lastPair"|"concert"|"cut"|"post">={};
  if(next.cards.length>stay.cards.length){
    const card=next.cards.at(-1)!;
    if(card.room===4)archive={cut:paidCut(next)};
    if(card.room===6)archive={lastPair:next.royal,concert:next.cards};
    const chosen=playlist(book).find(k=>k.room===card.room);
    // Reprinting an identical take should not evict its other recording.
    if(chosen && !samePrint(chosen,card)){
      duets=[...(duets??[]).filter(d=>d.earlier.room!==card.room),{earlier:chosen,useEarlier:true}];
    }else if(chosen){
      const prior=book.collection.find(k=>k.room===card.room);
      if(prior&&prior!==chosen)duets=duets?.map(d=>d.earlier.room===card.room?{earlier:prior,useEarlier:false}:d);
    }
    if(card.room===2)archive={post:paidPost(next,book,duets)};
    collection=[...collection.filter(k=>k.room!==card.room),card].sort((a,b)=>a.room-b.room);
  }
  return {stay:next,book:{...book,...(duets?{duets}:{}),...archive,commands:[...book.commands,c],revision:book.revision+1,collection}};
}

/** The last paid performance, never a mixture of album preferences. */
export function concertOf({book,stay}:Session):readonly KeyCard[]|undefined {
  return book.concert ?? (stay.cards.at(-1)?.room===6 ? stay.cards : undefined);
}

export function cutOf({book,stay}:Session):Cut|undefined {
  if(book.cut)return book.cut;
  if(!stay.cards.some(k=>k.room===4))return undefined;
  // Legacy journals retain only the current room's tickets, but the command
  // log still proves the recording after changing rooms. Don't mutate the book.
  return stay.room===4 ? paidCut(stay) : replay(book).cut;
}

export function playlist(book:Book):readonly KeyCard[] {
  if(!book.duets?.length)return book.collection;
  return book.collection.map(card=>book.duets!.find(d=>d.earlier.room===card.room&&d.useEarlier)?.earlier??card);
}

/** One selection per room. No turn, payment or narrative progression. */
export function chooseTake(session:Session, room:number, useEarlier:boolean):Session {
  const {book}=session;
  const prior=book.duets?.find(d=>d.earlier.room===room);
  if(!prior || prior.useEarlier===useEarlier || typeof useEarlier!=="boolean")return session;
  return {...session,book:{...book,revision:book.revision+1,
    duets:book.duets!.map(d=>d===prior?{...d,useEarlier}:d)}};
}

function check(test:unknown):asserts test {
  if(!test)throw new Error("Unrecognized Chime journal. Kept the original.");
}
const inRange = (n: unknown, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= max;
const record = (x: unknown) => x !== null && typeof x === "object" && !Array.isArray(x);
const action = (a: unknown) => a === "keep" || a === "chime" || inRange(a,2);
const sourceIds = new Set<string>([...CORES,...PARTS,"lamp","base","recheck"]);
const symbolIds = new Set<string>([...Object.keys(BASE_PAYTABLE),"blank","crack"]);

// step checks whether a command is legal now. Check shape separately: fields
// ignored by a particular branch (e.g. slot before the machine is full) still
// need to be valid, and future command variants must not be silently replayed.
function checkCommand(c: Command) {
  check(record(c));
  const keys = (...fields:string[]) => Object.keys(c).every(k => k === "type" || fields.includes(k));
  switch (c.type) {
    case "pull": case "retry": case "next": case "leave": case "exchange":
    case "flip": case "contract": case "meal": return check(keys());
    case "core": return check(keys("core") && CORES.includes(c.core));
    case "collect": return check(keys("action","again") && action(c.action) &&
      (c.again === undefined || typeof c.again === "boolean"));
    case "record": case "pay": return check(keys("index") && inRange(c.index,8));
    case "tune": return check(keys("edit") && isTune(c.edit));
    case "install": return check(keys("part","slot","meal") && (c.part === null || PARTS.includes(c.part)) &&
      (c.meal === undefined || (c.part === "supper" && (c.meal === "fruit" || c.meal === "other"))) &&
      (c.slot === undefined || inRange(c.slot,3)));
    case "swap": return check(keys("index","slot") && inRange(c.index,1) && inRange(c.slot,3));
    case "star": return check(keys("used") && typeof c.used === "boolean");
    case "omit": return check(keys("task") && [1,2,3].includes(c.task));
    default: return check(false);
  }
}

// Old room cards survive a new stay and therefore can't all be reconstructed
// from this command log. Validate the complete print before the UI reads it.
function checkCard(card: KeyCard) {
  check(record(card) && Object.keys(card).length===4 && inRange(card.room,ROOMS.length-1));
  const room = ROOMS[card.room]!;
  const { spin, total, topup } = card;
  check(inRange(total,Number.MAX_SAFE_INTEGER) && inRange(topup,room.bet)
    && topup === Math.max(0,room.fee-total));
  checkPrint(spin,room.tickets,total);
}
function checkPrint(spin:Print,tickets:number,total:number) {
  check(record(spin) && Object.keys(spin).length===6 && action(spin.action) && inRange(spin.ordinal,tickets) && spin.ordinal > 0
    && inRange(spin.payout,total));
  check(Array.isArray(spin.grid) && spin.grid.length===3 && spin.grid.every(col =>
    Array.isArray(col) && col.length===3 && col.every(sym => symbolIds.has(sym))));
  check(Array.isArray(spin.lines) && spin.lines.length<=PAYLINES.length);
  const seen = new Set<string>();
  for (const win of spin.lines) {
    check(record(win) && Object.keys(win).length===4 && !seen.has(win.lineId));
    seen.add(win.lineId);
    const line = PAYLINES.find(x => x.lineId === win.lineId);
    check(line && JSON.stringify(win.cells) === JSON.stringify(line.cells));
    check(typeof win.symbol === "string" && Object.hasOwn(BASE_PAYTABLE,win.symbol)
      && win.multiplier === BASE_PAYTABLE[win.symbol as keyof typeof BASE_PAYTABLE]);
  }
  check(Array.isArray(spin.effects) && spin.effects.length<=sourceIds.size);
  let subtotal = 0;
  for (const e of spin.effects) {
    check(record(e) && Object.keys(e).every(k=>["source","amount","cells"].includes(k)) && sourceIds.has(e.source) && !seen.has(e.source) && inRange(e.amount,spin.payout));
    seen.add(e.source);
    subtotal += e.amount;
    if (e.cells !== undefined) {
      check(Array.isArray(e.cells) && e.cells.length<=15 && e.cells.every((cell:unknown) =>
        Array.isArray(cell) && cell.length===2 && cell.every(n => inRange(n,2))));
    }
  }
  check(subtotal === spin.payout);
}

function checkCut(cut:Cut,card:KeyCard|undefined) {
  check(card && record(cut) && Object.keys(cut).length===2);
  const {recorded,reply}=cut;
  const room=ROOMS[4];
  checkPrint(recorded,room.tickets,card.total);
  checkPrint(reply,room.tickets,card.total);
  check(recorded.ordinal<reply.ordinal && recorded.payout>=room.bet && reply.payout>=recorded.payout);
  const spin=card.spin;
  const matching=[recorded,reply].find(p=>p.ordinal===spin.ordinal);
  if(matching)check(samePrint(matching,spin));
  if(spin.ordinal>recorded.ordinal && spin.ordinal<reply.ordinal)check(spin.payout<recorded.payout);
  check(recorded.payout+reply.payout+(matching?0:spin.payout)<=card.total);
}

function checkSkyline(ids:Skyline,card:KeyCard|undefined) {
  check(card && Array.isArray(ids) && ids.length>=2 && ids.length<=PAYLINES.length);
  let last=-1;
  for(const id of ids){
    const index=PAYLINES.findIndex(line=>line.lineId===id);
    check(index>last);
    last=index;
  }
  check(card.spin.lines.every(win=>ids.includes(win.lineId)));
}

function replay(book:Book) {
  let stay=begin(book.seed,book.core,book.start,book.rules??9);
  let cut:Cut|undefined;
  let sky:Skyline|undefined;
  for(const command of book.commands){
    checkCommand(command);
    const next=step(stay,command);
    check(next!==stay);
    if(command.type==="pay" && next.room===4)cut=paidCut(next);
    if(command.type==="pay" && next.room===2)sky=skyline(next);
    stay=next;
  }
  return {stay,cut,sky};
}

export function restore(raw:string):Session {
  check(raw.length<=1_000_000);
  const book = JSON.parse(raw) as Book;
  check(record(book) && book.version===1 && inRange(book.revision,Number.MAX_SAFE_INTEGER-1)
    && inRange(book.seed,0xffffffff));
  check(book.rules===undefined || book.rules===9 || book.rules===CURRENT_RULES);
  check([0,2,4].includes(book.start) && CORES.includes(book.core));
  check(Array.isArray(book.commands) && book.commands.length<=12000 && book.revision>book.commands.length);
  check(Array.isArray(book.collection) && book.collection.length<=ROOMS.length);
  const cards = new Map<number,KeyCard>();
  for (const card of book.collection) {
    checkCard(card);
    check(!cards.has(card.room));
    cards.set(card.room,card);
  }
  if(book.lastPair!==undefined){
    check(cards.has(6)&&Array.isArray(book.lastPair)&&book.lastPair.length===2&&
      book.lastPair[0]!==book.lastPair[1]&&book.lastPair.every(id=>[1,2,3].includes(id)));
  }
  if(book.cut!==undefined)checkCut(book.cut,cards.get(4));
  if(book.concert!==undefined){
    const set=book.concert;
    check(Array.isArray(set) && [3,5,7].includes(set.length));
    const first=ROOMS.length-set.length;
    for(const [i,card] of set.entries()){
      checkCard(card);
      check(card.room===first+i && cards.has(card.room));
    }
    // Earlier rooms may have been reprinted since the last complete stay.
    // Royal, unlike those rooms, is itself what replaces the concert.
    check(samePrint(set.at(-1)!,cards.get(6)!));
  }
  if(book.duets!==undefined){
    check(Array.isArray(book.duets)&&book.duets.length<=cards.size);
    const stored=new Set<number>();
    for(const duet of book.duets){
      check(record(duet)&&Object.keys(duet).length===2&&typeof duet.useEarlier==="boolean");
      checkCard(duet.earlier);
      const room=duet.earlier.room;
      check(!stored.has(room)&&cards.has(room)&&!samePrint(duet.earlier,cards.get(room)!));
      stored.add(room);
    }
  }
  if(book.post!==undefined){
    check(record(book.post) && Object.keys(book.post).every(k=>k==="latest"||k==="earlier"));
    checkSkyline(book.post.latest,cards.get(2));
    if(book.post.earlier!==undefined)
      checkSkyline(book.post.earlier,book.duets?.find(d=>d.earlier.room===2)?.earlier);
  }
  // Unmarked V1 journals used c9. Keep the original object untouched: the
  // stale-writer check compares its exact serialized form with localStorage.
  const {stay,cut,sky}=replay(book);
  // A paid room in this stay has a uniquely replayable print. Never display
  // one record in the wallet and another on the same room's collectible.
  for (const card of stay.cards) {
    check(JSON.stringify(cards.get(card.room)) === JSON.stringify(card));
  }
  if(cut && book.cut)check(samePrint(book.cut.recorded,cut.recorded) && samePrint(book.cut.reply,cut.reply));
  if(sky && book.post)check(JSON.stringify(sky)===JSON.stringify(book.post.latest));
  if(stay.cards.at(-1)?.room===6){
    if(book.lastPair)check(JSON.stringify(book.lastPair)===JSON.stringify(stay.royal));
    const set=book.concert;
    if(set)check(set.length===stay.cards.length && set.every((card,i)=>samePrint(card,stay.cards[i]!)));
  }
  return {stay,book};
}
export function readSession():Session|null {
  const raw=localStorage.getItem(CHIME_SAVE);
  return raw===null?null:restore(raw);
}
export function saveSession(next:Session,previous:Session|null) {
  const raw=localStorage.getItem(CHIME_SAVE);
  if(raw!==(previous?JSON.stringify(previous.book):null))throw new Error("Journal changed in another tab");
  const output=JSON.stringify(next.book);
  check(output.length<=1_000_000&&next.book.commands.length<=12000&&inRange(next.book.revision,Number.MAX_SAFE_INTEGER-1));
  localStorage.setItem(CHIME_SAVE,output);
}
