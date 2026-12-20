import {begin,step,type Stay} from "../campaign";

// Two intact c10 journeys, not hand-made vouchers or a grant of travel money.
// The records are an isolated exercise. Neither is written to the guest book.
export function twinReplay(seed:838|412):Stay|null {
  let s=begin(seed,"kitchen",4,10);
  for(let i=0;i<9;i++){
    s=step(step(s,{type:"pull"}),{type:"collect",action:"keep"});
    if(i===(seed===838?1:0))s=step(s,{type:"record",index:i});
    if(s.phase==="rest")s=step(s,{type:"install",part:null});
  }
  s=step(step(s,{type:"pay",index:0}),{type:"next"});
  for(let i=0;i<5;i++){
    s=step(step(s,{type:"pull"}),{type:"collect",action:"keep"});
    if(s.phase==="rest")s=step(s,{type:"install",part:null});
  }
  s=step(s,{type:"pull"});
  return s.room===5&&s.gear&&s.pending&&s.spins.length===5&&s.firstStar===false?s:null;
}
