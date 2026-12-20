import { tune, type Tune } from "./tuning";
import { BASE_REELS } from "@/content/base-machine";
import { PAYLINES } from "@/core/paylines";
import { nextInt } from "@/core/random";
import type { Grid, ReelIndex, StopSet } from "@/core/types";
import { CURRENT_RULES, score, gridAt, type Rules } from "./score";
import { PARTS, newMachine, type Action, type Core, type Effect, type Lamp, type Machine, type Part, type Settlement } from "./types";

export const ROOMS = [
  { zh:"标准房", en:"Standard", bet:10, tickets:6, fee:32 },
  { zh:"花园房", en:"Garden", bet:20, tickets:9, fee:220 },
  { zh:"景观房", en:"Panorama", bet:30, tickets:6, fee:240 },
  { zh:"云端套房", en:"Skyline", bet:50, tickets:6, fee:460 },
  { zh:"留声套房", en:"Gramophone", bet:60, tickets:9, fee:840 },
  { zh:"双星套房", en:"Twin Star", bet:80, tickets:6, fee:760 },
  { zh:"长夜皇家套房", en:"Royal Midnight", bet:100, tickets:9, fee:1750 }
] as const;
export const CORES: Core[]=["kitchen","security","repair","chapel"];
export type Phase = "ready"|"choose"|"rest"|"bill"|"paid"|"checkout";
export type Task = 1|2|3;
export type Entry = 0|2|4;
export interface Print {
  payout:number; grid:Grid; action:Action; effects:readonly Effect[];
  lines:Settlement["lines"]; ordinal:number;
}
export interface Ticket extends Print {
  stops:StopSet; before:Machine; gear:boolean; lamp:Lamp|null;
}
export interface KeyCard {
  room:number; spin:Print; total:number; topup:number;
}
export interface Stay {
  rules:Rules;
  seed:number;
  start:Entry;
  room:number;
  machine:Machine;
  gear:boolean;
  phase:Phase;
  pending:StopSet|null;
  spins:readonly Ticket[];
  entry:{machine:Machine;bag:number;bench:readonly Part[]};
  bag:number;
  exchanged:boolean;
  redrawAt:number|null;
  retry:number|null;
  lamp:Lamp;
  contract:"steady"|"burst";
  changed:boolean;
  recording:number|null;
  firstStar:boolean|null;
  royal:readonly Task[];
  cards:readonly KeyCard[];
  bench:readonly Part[];
}

export type Command =
  | {type:"pull"|"retry"|"next"|"leave"|"exchange"|"flip"|"contract"|"meal"}
  | {type:"core";core:Core}
  | {type:"collect";action:Action;again?:boolean}
  | {type:"record"|"pay";index:number}
  | {type:"tune";edit:Tune}
  | {type:"install";part:Part|null;slot?:number;meal?:Machine["meal"]}
  | {type:"swap";index:number;slot:number}
  | {type:"star";used:boolean}
  | {type:"omit";task:Task};

export function begin(seed:number, core:Core="kitchen", start:Entry=0, rules:Rules=CURRENT_RULES):Stay {
  const machine=newMachine(core,BASE_REELS);
  if(start) machine.parts=start===2?["curtain","supper"]:["curtain","supper","echo","warmth"];
  return {rules, seed, start, room:start, machine, gear:true, phase:"ready",pending:null,spins:[],entry:{machine,bag:0,bench:[]},
    bag:0,exchanged:false,redrawAt:null,retry:null,lamp:"diagonal-up",contract:"burst",changed:false,
    recording:null, firstStar:null, royal:[1,2], cards:[],bench:[]};
}

export const roomAt=(s:Stay)=>ROOMS[s.room]!;
export const total=(s:Stay)=>s.spins.reduce((sum,t)=>sum+t.payout,0);
export const capacity=(s:Stay)=>Math.min(4,2+s.room);
// Both the commission and its lamps read the scored events, including a
// charge or weld that paid zero. A base win or recheck is not a device.
export function gardenSignals(effects:readonly Effect[]){
  const line=effects.some(e=>e.source==="lamp");
  const device=effects.find(e=>e.source!=="lamp"&&e.source!=="base"&&e.source!=="recheck");
  return {line, device, both:line&&!!device};
}
export const pair=(t:Print)=>gardenSignals(t.effects).both;
// The commission, ticket preview and embossed skyline use the same die order.
export const lanes=PAYLINES.map(w=>w.lineId);
export function windows(spins:readonly Pick<Print,"lines">[]){
  const on=new Set(spins.flatMap(t=>t.lines.map(l=>l.lineId)));
  return lanes.filter(id=>on.has(id));
}
export const lineCount=(s:Stay)=>windows(s.spins).length;
export const steady=(s:Stay)=>s.spins.filter(t=>t.payout>=roomAt(s).bet).length;
export const burst=(s:Stay)=>Math.max(0,...s.spins.map(t=>t.payout));
export function recordMet(s:Stay) {
  const i=s.recording;
  return i!==null && s.spins.some((t,j)=>j>i && t.payout>=s.spins[i]!.payout);
}
// A first round offers up to two choices, but stamps only one. When all
// three tickets missed, both kinds may be earned on separate later spins.
export function twinSheet(s:Pick<Stay,"spins"|"firstStar">) {
  const first=s.spins.slice(0,3).filter(x=>x.payout>0);
  const second=s.spins.slice(3).filter(x=>x.payout>0);
  const used=(x:Ticket)=>x.action!=="keep";
  const pin=s.firstStar??(first.length?used(first[0]!):null);
  function from(spent:boolean) {
    return (spent===pin?first:second).find(x=>used(x)===spent);
  }
  const natural=from(false),spent=from(true);
  return {natural,spent,pin,count:Number(!!natural)+Number(!!spent),
    firstNatural:first.find(x=>!used(x)),firstSpent:first.find(used)};
}
export const stars=(s:Stay)=>twinSheet(s).count;

export function shortOnSteady(s:Stay){
  return s.room===3 && s.contract==="steady" && steady(s)+roomAt(s).tickets-s.spins.length<3;
}

// No peeking at a future ticket. Only the number left and the unspent
// notch can prove a dead end here, not a low balance or an unlucky streak.
export function missingChance(s:Stay) {
  if(s.phase!=="ready")return null;
  if(shortOnSteady(s))return "steady";
  const left=roomAt(s).tickets-s.spins.length;
  if(s.room===4&&left===1&&s.recording===null&&s.spins.at(-1)!.payout<roomAt(s).bet)
    return "record";
  if(s.room===5&&s.spins.length>=3){
    const sheet=twinSheet(s);
    if(!s.gear&&!sheet.spent)return "notch";
    if(left<2-sheet.count)return "tickets";
  }
  return null;
}
export const earlyExit=(s:Stay)=>missingChance(s)!==null;
export function met(s:Stay,room=s.room):boolean {
  switch(room){
    case 0:return total(s)>0;
    case 1:return s.spins.some(pair);
    case 2:return lineCount(s)>=2;
    case 3:return s.contract==="burst"?burst(s)>=roomAt(s).bet*3:steady(s)>=3;
    case 4:return recordMet(s);
    case 5:return stars(s)>=2;
    case 6:return s.royal.every(t=>met(s,t));
    default:return false;
  }
}
export const lampActive=(s:Stay)=>s.room===1 || (s.room===6 && s.royal.includes(1));
export const deficit=(s:Stay)=>Math.max(0,roomAt(s).fee-total(s));
export const allowance=(s:Stay)=>s.exchanged?0:Math.min(s.bag,roomAt(s).bet);
export const cleared=(s:Stay)=>met(s)&&deficit(s)<=allowance(s);
export function canRing(s:Pick<Stay,"machine"|"gear"|"pending">) {
  return !!s.pending && s.gear && s.machine.core==="chapel" && s.machine.omen>=2 &&
    gridAt(s.machine.reels,s.pending).some(c=>c.includes("seven"));
}
export function preview(s:Stay, action:Action): Settlement {
  if(!s.pending) throw new Error("No outstanding ticket");
  return score(s.machine,s.pending,action,roomAt(s).bet,s.spins.length%3===2,lampActive(s)?s.lamp:null,s.gear,s.rules);
}

// Room, retry and offer streams are independent of UI timing and other rooms' consumption.
function stream(s:Stay,channel:number):number {
  return (s.seed ^ Math.imul(0x9e3779b1,s.room) ^ (s.retry===s.room?0xb52e07ab:0)
    ^ Math.imul(0xc2b2ae35,s.spins.length) ^ channel)>>>0;
}
function pull(s:Stay):Stay {
  let value=stream(s,0);
  const stops=s.machine.reels.map(r=>{
    const draw=nextInt({value},r.length);value=draw.rng.value;return draw.value;
  }) as unknown as StopSet;
  return {...s,phase:"choose",pending:stops};
}

const affinity:Record<Core,Part[]>={
  kitchen:["infection","twins","pastry","lacquer"],
  security:["watchmaker","sugar","rivet","echo"],
  repair:["echo","hymn","lacquer","curtain"],
  chapel:["warmth","curtain","supper","hymn"]
};
export function offers(s:Stay):Part[]{
  const owned=[...s.machine.parts,...s.bench];
  const pool=PARTS.filter(p=>{
    if(owned.includes(p))return false;
    if(p==="twins")return s.machine.core==="kitchen";
    if(p==="pastry")return s.machine.core==="kitchen"||(s.machine.core==="security"&&s.machine.parts.includes("sugar"));
    if(p==="sugar"||p==="watchmaker"||p==="rivet")return s.machine.core==="security";
    return true;
  });
  const picks:Part[]=[];
  let value=stream(s,0x35b171);
  function pick(ids:readonly Part[]){
    const choices=ids.filter(p=>pool.includes(p)&&!picks.includes(p));
    if(!choices.length)return;
    const draw=nextInt({value},choices.length);value=draw.rng.value;
    picks.push(choices[draw.value]!);
  }
  pick(affinity[s.machine.core]);
  pick(["warmth","curtain","lacquer","supper","infection","twins"]);
  while(picks.length<4 && picks.length<pool.length)pick(pool);
  const redraw=s.rules===9?s.exchanged:s.redrawAt===s.spins.length;
  if(redraw && picks[3])picks[2]=picks[3];
  return picks.slice(0,3);
}

function collect(s:Stay,action:Action,again:boolean):Stay {
  if(s.phase!=="choose"||!s.pending)return s;
  if(action!=="keep"&&(!s.gear||!(action==="chime"?canRing(s):[0,1,2].includes(action))))return s;
  const next=projectTicket(s,action,preview(s,action));
  return again && next.phase==="ready"?pull(next):next;
}

/** Project only the current, visible draw. Never take another ticket here. */
export function projectTicket(s:Stay,action:Action,settlement:Settlement):Stay {
  if(!s.pending)return s;
  const {machine,...result}=settlement;
  const ordinal=s.spins.length+1;
  const ticket:Ticket={...result,stops:s.pending,before:s.machine,gear:s.gear,lamp:lampActive(s)?s.lamp:null,action,ordinal};
  const endRound=ordinal%3===0;
  const next:Stay={...s,machine,gear:endRound||(s.gear&&action==="keep"),spins:[...s.spins,ticket],pending:null,
    phase:ordinal===roomAt(s).tickets?"bill":endRound?"rest":"ready"};
  if(s.room===5 && ordinal===3){
    const star=next.spins.find(t=>t.payout>0);
    if(star) next.firstStar=star.action!=="keep";
  }
  return next;
}

export function canExchange(s:Stay){
  return s.phase==="rest"&&!s.exchanged&&s.bag>=roomAt(s).bet&&
    offers(s)[2]!==offers({...s,exchanged:true,redrawAt:s.spins.length})[2];
}
function restart(s:Stay,room:number,machine:Machine,bag:number):Stay {
  return {...begin(s.seed,machine.core,s.start,s.rules),room,machine,bag,entry:{machine,bag,bench:s.bench},cards:s.cards,bench:s.bench,retry:s.retry};
}

export function step(s:Stay,c:Command):Stay {
  const fresh=s.phase==="ready"&&!s.spins.length;
  const rest=s.phase==="rest";
  const room=roomAt(s);
  switch(c.type) {
    case "pull":return s.phase==="ready"?pull(s):s;
    case "collect":return collect(s,c.action,c.again===true);
    case "core":{
      if(!CORES.includes(c.core)||!(fresh||rest))return s;
      const machine={...s.machine,core:c.core};
      return {...s,machine};
    }
    case "flip":return lampActive(s)&&(fresh||rest)?{...s,lamp:s.lamp==="diagonal-up"?"diagonal-down":"diagonal-up"}:s;
    case "omit":return fresh&&s.room===6&&[1,2,3].includes(c.task)?{...s,royal:([1,2,3] as Task[]).filter(t=>t!==c.task)}:s;
    case "contract":return (s.room===3||s.room===6)&&(fresh||rest&&!s.changed)?
      {...s,changed:rest,contract:s.contract==="burst"?"steady":"burst"}:s;
    case "star":return rest&&s.room===5&&s.spins.some(t=>t.payout>0&&(t.action!=="keep")===c.used)?{...s,firstStar:c.used}:s;
    case "meal":return (fresh||rest)&&s.machine.parts.includes("supper")?
      {...s,machine:{...s.machine,meal:s.machine.meal==="fruit"?"other":"fruit"}}:s;

    case "record":{
      if(s.room!==4||!["ready","rest"].includes(s.phase)||recordMet(s))return s;
      if(!Number.isInteger(c.index)||c.index!==s.spins.length-1||!s.spins[c.index]||s.spins[c.index]!.payout<room.bet)return s;
      return {...s,recording:c.index};
    }
    case "exchange":return canExchange(s)?
      {...s,bag:s.bag-room.bet,exchanged:true,redrawAt:s.spins.length}:s;
    case "tune":{
      if(!rest)return s;
      const machine=tune(s.machine,c.edit);
      return machine?{...s,machine,phase:"ready"}:s;
    }
    case "install":{
      if(!rest)return s;
      // Old commands retain the machine's last choice, including a cart returning from storage.
      if(c.meal!==undefined&&(s.rules!==10||c.part!=="supper"||(c.meal!=="fruit"&&c.meal!=="other")))return s;
      if(c.part===null)return {...s,phase:"ready"};
      if(!offers(s).includes(c.part))return s;
      const parts=[...s.machine.parts];
      const slot=parts.length<capacity(s)?parts.length:c.slot;
      if(slot===undefined||!Number.isInteger(slot)||slot<0||slot>=capacity(s))return s;
      const old=parts[slot]; parts[slot]=c.part;
      return {...s,phase:"ready",machine:{...s.machine,parts,meal:c.meal??s.machine.meal},
        bench:old?[old,...s.bench].slice(0,2):s.bench};
    }
    case "swap":{
      const parts=[...s.machine.parts],bench=[...s.bench];
      const a=parts[c.slot],b=bench[c.index];
      if(!(fresh||rest)||!Number.isInteger(c.slot)||!Number.isInteger(c.index)||!a||!b)return s;
      parts[c.slot]=b; bench[c.index]=a;
      return {...s,bench,machine:{...s.machine,parts}};
    }
    case "pay":{
      const spin=s.spins[c.index];
      if(s.phase!=="bill"||!cleared(s)||!Number.isInteger(c.index)||!spin)return s;
      const card:KeyCard={room:s.room,total:total(s),topup:deficit(s),
        spin:{ordinal:spin.ordinal,action:spin.action,grid:spin.grid,effects:spin.effects,lines:spin.lines,payout:spin.payout}};
      return {...s,phase:"paid",cards:[...s.cards,card],bag:s.bag+card.total-room.fee};
    }
    case "retry":{
      if((s.phase!=="bill"&&!earlyExit(s))||cleared(s)||s.retry!==null)return s;
      const origin=s.entry;
      const next=restart({...s,bench:origin.bench},s.room,origin.machine,origin.bag);
      return {...next,retry:s.room,phase:"rest"};
    }
    case "next":return s.phase==="paid"&&s.room<6?restart(s,s.room+1,{...s.machine,rooted:false},s.bag):s;
    case "leave":return s.phase==="checkout"?s:{...s,phase:"checkout",pending:null};
    default:return s;
  }
}
