/**
 * node scripts/chime-audit.ts [samples=64] [firstSeed=1] [policy=all] [entry=0] [core=all]
 * E.g. node scripts/chime-audit.ts 1 9 task 0 security
 * A single sample prints every visible command. No browser saves, lookahead or rerolls.
 * Per-room 'roots' counts first attempts that planted a permanent lemon.
 * 'first' counts first-attempt clears, 'paid' includes successful retries.
 * p10/50/90 are first-attempt gross minus rent, before any top-up.
 * Rates describe fixed policies under this checkout, not actual player success rates.
 */
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import type { Command, Entry, Stay } from "../src/chime/campaign.ts";
import type { Action, Core, Part } from "../src/chime/types.ts";

const src = fileURLToPath(new URL("../src/", import.meta.url));
registerHooks({resolve(id, context, next) {
  if (id.startsWith("@/")) return {url:pathToFileURL(resolve(src, id.slice(2) + ".ts")).href, shortCircuit:true};
  if (id.startsWith(".") && context.parentURL?.endsWith(".ts") && !id.endsWith(".ts")) {
    return {url:new URL(id + ".ts", context.parentURL).href, shortCircuit:true};
  }
  return next(id, context);
}});
const {begin, step, ROOMS, CORES, cleared, met, stars, steady, burst, lineCount, deficit,
  allowance, offers, roomAt, capacity, canRing, total} = await import("../src/chime/campaign.ts");
const policies = ["passive","greedy","task","route","mixed"] as const;
export type Policy = typeof policies[number];
function audit() {
  const samples = Number(process.argv[2] ?? 64), start = Number(process.argv[3] ?? 1);
  const strategy = process.argv[4] ?? "all", entry = Number(process.argv[5] ?? 0), coreFilter = process.argv[6] ?? "all";
  if (!Number.isSafeInteger(samples) || samples < 1 || !Number.isSafeInteger(start) || start < 0 ||
      start + samples > 2**32 || (entry !== 0 && entry !== 2 && entry !== 4) ||
      !(strategy === "all" || policies.some(x => x === strategy)) ||
      !(coreFilter === "all" || CORES.some(x => x === coreFilter))) {
    throw new Error("Expected: samples firstSeed passive|greedy|task|route|mixed|all 0|2|4 core|all");
  }
  for (const policy of policies) for (const core of CORES) {
    if ((strategy!=="all"&&strategy!==policy) || (coreFilter!=="all"&&coreFilter!==core)) continue;
    report(samples,start,policy,entry,core);
  }
}

function best<T>(options: readonly T[], points:(item:T)=>number): T {
  let winner = options[0]!, score = points(winner);
  for (let i=1; i<options.length; i++) {
    const candidate = options[i]!, n = points(candidate);
    if (n > score) { winner = candidate; score = n; }
  }
  return winner;
}

export const specialist: Record<Core,readonly Part[]> = {
  kitchen:["twins","infection","supper","pastry"],
  security:["sugar","watchmaker","rivet","echo"],
  repair:["echo","hymn","lacquer","curtain"],
  chapel:["warmth","curtain","supper","hymn"]
};
export const universal: readonly Part[] = ["curtain","supper","infection","warmth","lacquer","hymn","echo"];
export function installation(s:Stay, policy:Policy, order?:readonly Part[]):Command {
  const {core,parts} = s.machine;
  const ranking = order ?? (policy === "mixed" ? [...universal,...specialist[core]] : [...specialist[core],...universal]);
  const weight = (p:Part) => {
    const i = ranking.indexOf(p);
    return i < 0 ? 0 : ranking.length - i;
  };
  const choice = best(offers(s),weight);
  if (!choice || weight(choice)===0) return {type:"install",part:null};
  if (parts.length < capacity(s)) return {type:"install",part:choice};
  const drop = best(parts,p=>-weight(p));
  return weight(drop) < weight(choice)
    ? {type:"install",part:choice,slot:parts.indexOf(drop)}
    : {type:"install",part:null};
}

function progress(s:Stay, room=s.room):number {
  switch(room) {
    case 1:return Number(met(s,1));
    case 2:return Math.min(2,lineCount(s));
    case 3:return s.contract === "burst" ? Number(met(s,3)) : Math.min(3,steady(s));
    case 4:return met(s) ? 2 : Number(s.recording!==null || s.spins.at(-1)!.payout>=roomAt(s).bet);
    case 5:return stars(s);
    case 6:return s.royal.reduce((sum,room)=>sum+progress(s,room),0);
    default:return 0;
  }
}

function select(s:Stay,policy:Policy):Action {
  if (!s.gear || policy === "passive") return "keep";
  const options:Action[]=["keep",0,1,2];
  if (canRing(s)) options.push("chime");
  const {bet,tickets} = roomAt(s);
  return best(options,action=>{
    // Project the public result of this exact board. 'again' is deliberately false:
    // no candidate simulation is allowed to pull the next ticket.
    const after=step(s,{type:"collect",action,again:false});
    const payout=after.spins.at(-1)!.payout;
    if (policy==="greedy") return payout;
    const hold = action==="keep" && after.spins.length%3 ? 0.8 : 0;
    const mission = progress(after);
    const lock = after.spins.length===tickets && cleared(after) ? 500 : 0;
    // Only the route specialist will sacrifice some immediate value for a real
    // permanent lemon. A temporary or duplicate spread gives no planning credit.
    const plant = policy==="route" && !s.machine.rooted && after.machine.rooted ? 0.8 : 0;
    return payout/bet + hold + plant + mission*(policy==="task" ? 3 : 1.25) + lock;
  });
}

interface RoomStats {
  entered:number; first:number; paid:number; retry:number; spend:number;
  awards:Record<string,number>;
  short:number; missed:number; both:number; roots:number; net:number[];
}
export function statistics():RoomStats[] {
  return ROOMS.map(()=>({entered:0, first:0, paid:0, retry:0, spend:0, awards:{}, short:0, missed:0, both:0, roots:0, net:[]}));
}

interface AuditOptions {
  trace?:boolean;
  choosePart?:(s:Stay)=>Command;
  observe?:(before:Stay, command:Command, after:Stay)=>void;
}
export function run(seed:number,core:Core,policy:Policy,entry:Entry,stats:RoomStats[],options:AuditOptions={}) {
  let s = begin(seed,core,entry);
  let commands = 0;
  function send(cmd:Command) {
    const before=s;
    s=step(s,cmd);
    if (s===before || ++commands>300 || s.machine.core!==core) {
      throw new Error(JSON.stringify({seed,core,policy,room:before.room,phase:before.phase,cmd}));
    }
    options.observe?.(before,cmd,s);
    if (options.trace) {
      const ticket=cmd.type==="collect"?s.spins.at(-1):undefined;
      console.log(before.room, before.phase, JSON.stringify(cmd),
        ticket ? `+${ticket.payout} [${ticket.effects.map(e=>e.source)}]` : "",
        s.pending ?? "", "gross",total(s),"bag",s.bag);
    }
  }

  while (s.phase !== "checkout") {
    const room = roomAt(s), statsRoom = stats[s.room]!;
    const previous = s.spins.at(-1);
    if (s.room===4 && previous && s.spins.length<room.tickets && ["ready","rest"].includes(s.phase)
      && !met(s) && previous.payout>=room.bet && (s.recording===null || previous.payout<s.spins[s.recording]!.payout)) {
      send({type:"record",index:s.spins.length-1});
    }
    switch (s.phase) {
      case "ready":
        if (!previous) {
          if (s.retry !== s.room) statsRoom.entered++;
          if (s.room===3) send({type:"contract"}); // start steady; switch at rest if a burst is already banked
        }
        send({type:"pull"});
        break;
      case "choose":
        send({type:"collect",action:select(s,policy)});
        break;
      case "rest":
        if (s.room===3 && previous && s.contract==="steady" && burst(s)>=3*room.bet) send({type:"contract"});
        if (s.room===5 && previous && s.firstStar===false && s.spins.some(t=>t.payout>0&&t.action!=="keep")) {
          send({type:"star",used:true});
        }
        send(options.choosePart?.(s) ?? installation(s,policy));
        break;
      case "bill": {
        const first = s.retry !== s.room;
        if (first) {
          if (s.machine.rooted) statsRoom.roots++;
          for(const spin of s.spins) for(const e of spin.effects) {
            statsRoom.awards[e.source]=(statsRoom.awards[e.source]??0)+e.amount;
          }
          statsRoom.net.push(total(s) - room.fee);
          if (cleared(s)) statsRoom.first++;
          else if (deficit(s)>allowance(s)) {
            if (met(s)) statsRoom.short++; else statsRoom.both++;
          } else statsRoom.missed++;
        }
        if (cleared(s)) {
          const priorBag=s.bag;
          const reserved=deficit(s);
          send({type:"pay",index:0});
          if (s.bag!==priorBag+total(s)-room.fee || s.bag<0 ||
            s.cards.at(-1)?.topup!==reserved || s.cards.length!==s.room-entry+1) {
            throw new Error(`Incorrect fee/card in room ${s.room} seed ${seed}`);
          }
          statsRoom.paid++;
          if (reserved>0) statsRoom.spend++;
        } else if (s.retry===null) {
          statsRoom.retry++;
          send({type:"retry"});
        } else send({type:"leave"});
        break;
      }
      case "paid":send({type:s.room===ROOMS.length-1?"leave":"next"});break;
    }
  }
  return s;
}

function quantile(values:number[], q:number) {
  return values[Math.floor((values.length-1)*q)] ?? null;
}

function report(samples:number,start:number,policy:Policy,entry:Entry,core:Core) {
  const stats = statistics(), direct:number[]=[], saved:number[]=[];
  let wins=0, firstPass=0;
  for (let i=0;i<samples;i++) {
    const end=run(start+i,core,policy,entry,stats,{trace:samples===1});
    if (end.cards.length===ROOMS.length-entry) {
      wins++;
      if (end.retry===null) firstPass++;
      const seeds=end.retry===null?direct:saved;
      if (seeds.length<4) seeds.push(start+i);
    }
  }
  const rooms=stats.slice(entry).map(({net,awards,...counts},idx)=>{
    net.sort((a,b)=>a-b);
    const top=Object.entries(awards).sort((a,b)=>b[1]-a[1])[0];
    const sum=Object.values(awards).reduce((a,b)=>a+b,0);
    return {room:entry+idx,...counts,top:top&&sum?[top[0],Math.round(1000*top[1]/sum)/10]:null,p10:quantile(net,0.1),p50:quantile(net,0.5),p90:quantile(net,0.9)};
  });
  console.log(JSON.stringify({policy,core,start,entry,samples,wins,firstPass,direct,saved,rooms}));
}
if (import.meta.main) audit();
