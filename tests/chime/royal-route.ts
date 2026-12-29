import {expect} from "vitest";
import type {Command} from "@/chime/campaign";
import { dispatch, openStay, type Session } from "@/chime/journal";
import type { Action } from "@/chime/types";

const k="keep", ring="chime";
const record={type:"record",index:0} as const;
const pay={type:"pay",index:0} as const;
const next={type:"next"} as const;
const pull={type:"pull"} as const;
const pass={type:"install",part:null} as const;
const twins={type:"install",part:"twins",slot:2} as const;
const infection={type:"install",part:"infection",slot:3} as const;
const pastry={type:"install",part:"pastry",slot:0} as const;
const hymn={type:"install",part:"hymn",slot:2} as const;
function play(s:Session,...moves:(Action|Command)[]){
  for(const m of moves){
    const commands:Command[]=typeof m==="object"?[m]:[pull,{type:"collect",action:m}];
    for(const c of commands){
      const next=dispatch(s,c);
      expect(next,JSON.stringify(c)).not.toBe(s);
      s=next;
    }
  }
  return s;
}

// All cases reach the real open ticket from a short stay. No synthetic
// stop, score, meter or commission is needed to produce the offered moves.
function kitchen(){
  return play(openStay(43,"kitchen",4),1,record,k,k,twins,k,k,2,infection,0,k,k,pay,next,
    0,k,k,pastry,k,k,0,pay,next,0,k,k,pass,0,k,k);
}
function chapel(){
  return play(openStay(22,"chapel",4),2,record,k,k,hymn,ring,k,k,pass,0,k,k,pay,next,
    ring,k,k,pass,k,0,k,pay,next,k,ring,k,pass,0,k,k,pass,1,k,pull);
}

export {play, kitchen, chapel, k, ring, pull, pay, next, pass, twins, infection, pastry, hymn, record};
