import {allowance, begin, cleared, CORES, deficit, met, roomAt, step, total, type Stay} from "../campaign";
import type {Session} from "../journal";
import type {Action, Core, Part} from "../types";

export type Trial = {core:Core; stay:Stay; skipped:Part|null};
export type Carbon = {original:Trial; best:Trial; choices:Trial[]};

export function gap(s:Stay){return Math.max(0,deficit(s)-allowance(s))}
export function eligible(s:Stay){
  return (s.phase==="bill"||s.phase==="checkout")&&!s.pending&&!cleared(s)&&
    s.spins.length===roomAt(s).tickets&&!s.cards.some(k=>k.room===s.room);
}

export function moves(trial:Trial){return trial.stay.spins.slice(-3).map(x=>x.action)}

export function bestOf(list:Trial[],original:Core){
  // Cover both conditions first. If neither can be solved, prefer holding
  // the task and then closing the fee gap. Avoid losing a fitting on a tie.
  const rank=({stay:s,core,skipped}:Trial)=>[
    Number(cleared(s)),Number(cleared(s)&&core===original),Number(met(s)),
    -gap(s),Number(!skipped),total(s),Number(core===original)
  ];
  return list.slice().sort((a,b)=>{
    const x=rank(a),y=rank(b);
    for(let i=0;i<x.length;i++)if(x[i]!==y[i])return y[i]!-x[i]!;
    return 0;
  })[0]!;
}

// Rebuild the last workshop, including swaps and any redraw, BEFORE the
// fitting. Changing core can change the offers, but not the stop stream.
export function carbon({book,stay:s}:Session):Carbon|undefined {
  if(!eligible(s))return;
  let end=book.commands.length-1;
  while(end>=0&&book.commands[end]?.type!=="install"&&book.commands[end]?.type!=="tune")end--;
  const fit=book.commands[end];
  if(!fit||(fit.type!=="install"&&fit.type!=="tune"))return;
  let bench=begin(book.seed,book.core,book.start,book.rules??9);
  for(const command of book.commands.slice(0,end))bench=step(bench,command);
  if(bench.phase!=="rest"||bench.room!==s.room||bench.spins.length!==s.spins.length-3)return;
  const cuts=new Set(book.commands.slice(end+1).flatMap(c=>c.type==="record"?[c.index]:[]));
  const real=s.spins.slice(-3);
  const choices:Trial[]=[];
  for(const core of CORES){
    const refit=step(bench,{type:"core",core});
    const fitted=step(refit,fit);
    const skipped=fitted===refit&&fit.type==="install"?fit.part:null;
    const start=skipped?step(refit,{type:"install",part:null}):fitted;
    if(start.phase!=="ready")continue;
    function tryAt(index:number,action:Action){
      let run=start;
      for(const [i,ticket] of real.entries()){
        // A recorded spin might no longer qualify. Let the real recording
        // gate decide, retaining any earlier take rather than inventing one.
        const last=run.spins.length-1;
        if(cuts.has(last))run=step(run,{type:"record",index:last});
        const next=step({...run,phase:"choose",pending:ticket.stops},
          {type:"collect",action:index===i?action:"keep"});
        if(next.pending)return; // e.g. no 7, or bell not charged on that spin
        run=next;
      }
      if(run.phase==="bill")choices.push({core,stay:run,skipped});
    }
    tryAt(-1,"keep");
    for(const i of [0,1,2]){
      for(const action of [0,1,2] as const)tryAt(i,action);
      if(core==="chapel")tryAt(i,"chime");
    }
  }
  const original=choices.find(trial=>trial.core===s.machine.core&&
    moves(trial).every((move,i)=>move===real[i]!.action));
  if(!original)return;
  return {original,best:bestOf(choices,original.core),choices};
}
