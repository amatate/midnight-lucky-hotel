import {expect,it} from "vitest";
import {begin,earlyExit,missingChance,stars,step,twinSheet,type Stay,type Ticket} from "@/chime/campaign";
import type {Action} from "@/chime/types";

const example=step(step(begin(38),{type:"pull"}),{type:"collect",action:"keep"}).spins[0]!;
function room(parts:string,firstStar:boolean|null=null):Stay {
  const spins=parts.split("").map((code,i):Ticket=>({...example,ordinal:i+1,
    payout:code==="."||code==="x"?0:80,action:({n:"keep",s:1,".":"keep",x:1,c:"chime"} as Record<string,Action>)[code]!}));
  return {...begin(27),room:5,phase:parts.length===6?"bill":"ready",spins,firstStar,
    gear:!spins.slice(3).some(x=>x.action!=="keep")};
}
it("keeps the original objective for every pair of three-ticket stamp patterns",()=>{
  for(let n=0;n<729;n++){
    let pos=n;
    const line=Array.from({length:6},()=>{const tag=".ns"[pos%3]!;pos=Math.floor(pos/3);return tag}).join("");
    const first=line.slice(0,3).replaceAll(".",""),second=line.slice(3).replaceAll(".","");
    for(const pin of [null,true,false]){
      if(pin!==null&&!first.includes(pin?"s":"n"))continue;
      const target=pin??(first[0]==="s");
      const count=first.length?1+Number(second.includes(target?"n":"s")):new Set(second).size;
      expect(stars(room(line,pin))).toBe(count);
    }
  }
});
it("pins only one first round star, counts chiming and knows which spin to print",()=>{
  const first=twinSheet(room("n.c"));
  expect(first).toMatchObject({count:1,pin:false,firstSpent:{ordinal:3},natural:{ordinal:1}});
  expect(twinSheet(room("n.c.n.",true))).toMatchObject({count:2,natural:{ordinal:5},spent:{ordinal:3}});
});
it("never calls a recoverable Twin Star stay a loss and supports a single rebooking",()=>{
  expect(missingChance(room("...x"))).toBe("notch");
  expect(missingChance(room("....."))).toBe("tickets");
  expect(missingChance(room("n..x"))).toBe("notch");
  for(const p of ["...", "....","...s","...n.","n..n.","s..x.", "n..s."])expect(earlyExit(room(p))).toBe(false);
  const retry=step(room("n..x"),{type:"retry"});
  expect(retry).toMatchObject({spins:[],retry:5,firstStar:null,phase:"rest",gear:true});
  const exhausted={...room("n..x"),retry:3};
  expect(step(exhausted,{type:"retry"})).toBe(exhausted);
});
