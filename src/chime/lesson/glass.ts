import type { StopSet } from "@/core/types";
import { begin, preview, projectTicket, type Stay, type Ticket } from "../campaign";
import { variations } from "./encore";

// From night 351, c10 Kitchen, no fittings. Fixed public lesson: never
// draw from the player's seed or look into unplayed tickets for a puzzle.
export function practiceSheet():Stay {
  const empty=begin(351,"kitchen",0,10);
  let s:Stay={...empty,room:3,contract:"steady",machine:{...empty.machine,fruit:2,rooted:false}};
  const stops:StopSet[]=[[4,3,5],[11,9,10],[3,11,7]];
  for(const pending of stops){
    const visible:Stay={...s,pending,phase:"choose"};
    s=projectTicket(visible,"keep",preview(visible,"keep"));
  }
  return s;
}

// Isolate one completed half at a time. Each begins where that half
// actually started; trial machine wear never leaks through the interval.
export function practiceRounds(s:Stay){
  if(s.room!==3)return [];
  const halves=[];
  for(let offset=0;offset+3<=s.spins.length;offset+=3){
    const spins=s.spins.slice(offset,offset+3);
    const start=spins[0]!.before;
    const takes=variations({...s,phase:"rest",spins,pending:null},start.core);
    const actual=takes.find(v=>sameMoves(v.tickets,spins));
    if(!actual)return [];
    halves.push({actual,takes});
  }
  return halves;
}
function sameMoves(a:readonly Ticket[],b:readonly Ticket[]){
  return a.every((ticket,i)=>ticket.action===b[i]?.action);
}

// The best burst is a max across halves; steady marks add. Those
// objectives are separable because the halves have fixed starting states.
// This bound is for finished slips only; it is never used by Akane.
export function ceiling(rounds:ReturnType<typeof practiceRounds>,mode:Stay["contract"],bet:number){
  const peaks=rounds.map(({takes})=>Math.max(...takes.map(({tickets})=>
    mode==="burst"?Math.max(...tickets.map(x=>x.payout)):tickets.filter(x=>x.payout>=bet).length)));
  return mode==="burst"?Math.max(0,...peaks):peaks.reduce((n,x)=>n+x,0);
}
