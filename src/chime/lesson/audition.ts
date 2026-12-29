import { begin, CORES, step, type Stay } from "../campaign";
import { demonstration } from "./encore-pick";
import type { Encore } from "./encore";

export type Audition={round:Stay;answer:Encore;practice:boolean};

// Three blanks on a separate machine. These are the desk's own tickets,
// not the next draw, and never use any resources from the guest's stay.
// Every core has a legal, different way to save this same silent round.
function houseTickets(s:Stay){
  let sample=begin(6,s.machine.core,0,s.rules);
  for(let i=0;i<3;i++)sample=step(step(sample,{type:"pull"}),{type:"collect",action:"keep"});
  return sample;
}

export function auditions(s:Stay,preferred?:Encore):Audition[]{
  if(s.phase!=="rest"||s.room!==0||s.spins.length!==3||s.spins[2]!.before.core!==s.machine.core)return [];
  let house:Stay|undefined;
  const trials:Audition[]=[];
  for(const core of CORES){
    if(core===s.machine.core)continue;
    const live=preferred?.core===core?preferred:demonstration(s,core);
    if(live)trials.push({round:s,answer:live,practice:false});
    else{
      house??=houseTickets(s);
      const answer=demonstration(house,core);
      if(answer)trials.push({round:house,answer,practice:true});
    }
  }
  return trials;
}
