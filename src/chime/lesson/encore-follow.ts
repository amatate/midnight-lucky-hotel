import type { Stay } from "../campaign";
import {title,type T} from "../copy";
import {refitPart} from "../feedback/rebooking";
import { invite } from "./encore-lines";

/** The last three banked slips, never the rehearsal or the next fitting. */
export function fieldNote(s:Stay,t:T):string|undefined{
  const n=s.spins.length;
  if(s.phase==="rest"&&s.retry===s.room&&n===3){
    const part=refitPart(s);
    if(part){
      const fired=s.spins.filter(spin=>spin.effects.some(e=>e.source===part));
      const direct=fired.flatMap(spin=>spin.effects).reduce((n,e)=>e.source===part?n+e.amount:n,0);
      return title(t,part)+" · "+(!fired.length?t("新券前三盘没触发","No trigger on the first three new tickets"):
        fired.map(spin=>"#"+spin.ordinal).join("/") + t(" 触发"," fired")+
        (direct?t(" · 直接加分 +"," · Direct +")+direct:t(" · 无直接加分"," · No direct points")));
    }
  }
  if((s.phase!=="rest"&&s.phase!=="bill")||n<3||n%3!==0)return;
  const round=s.spins.slice(-3);
  const start=round[0]!.before;
  const core=start.core;
  if((n===3?s.retry!==s.room:s.spins[n-4]!.before.core===core)||round.some(x=>x.before.core!==core))return;

  const name=invite(core,t).name;
  const say=(zh:string,en:string)=>name+t("："+zh,": "+en);
  const effects=round.flatMap(x=>x.effects);
  const hits=effects.filter(e=>e.source===core);
  const paid=hits.reduce((sum,e)=>sum+e.amount,0);

  switch(core){
    case "kitchen":{
      const twin=effects.find(e=>e.source==="twins");
      const jam=paid+(twin?.amount??0);
      if(twin?.amount)return say("双生枝顶开了盖子！开桶共 +"+jam+"。","Twin stem popped the lid! Vat total +"+jam+".");
      if(jam)return twin?say("开桶 +"+jam+"！双生枝还多添了一勺。","Vat +"+jam+"! An extra scoop from Twin stem."):
        say("三盘开桶 +"+jam+"！不许舔盖子。","Vat +"+jam+" in three spins! No licking the lid.");
      if(!hits.length)return say("三盘没添果酱。下次试拨一条水果线。","No jam this round. Try nudging a fruit line.");
      const scoops=hits.length+Number(!!twin);
      return say("三盘添了 "+scoops+" 勺，果桶 "+s.machine.fruit+"/3 啦。",
        scoops+" scoop"+(scoops===1?"":"s")+" this round. Vat at "+s.machine.fruit+"/3.");
    }
    case "security":{
      if(paid)return say("三盘光靠回收就拿了 "+paid+" 分。记上！","Salvage alone: +"+paid+" this round. Write that down!");
      return hits.length?say("这一份料我记下了。再拨一齿就够回收。","One scrap saved. A nudge makes a pair."):
        say("三盘没攒料。下次留住空白，拨别列。","No scrap. Keep a blank and nudge another reel.");
    }
    case "repair":{
      if(paid)return say("两处都焊满了。这三盘工钱 +"+paid+"！","Both welds full. My fee this round: +"+paid+"!");
      // Only lasting welds advance silver. A spot weld can still win a
      // recheck, but neither the new line nor its prize is a repair fee.
      const fixed=s.machine.silver-start.silver;
      if(fixed>0)return say("三盘新焊了 "+fixed+" 颗永久百搭。验货吧！",
        fixed+" new permanent Wild"+(fixed===1?"":"s")+" this round. Check my work!");
      return hits.length?say("只焊了临时百搭。转完就拆，说到做到。","One temporary Wild. Gone in a spin, as promised."):
        say("三盘没焊上。试试把铃拨进最底行。","No welds. Try nudging a bell into the bottom row.");
    }
    case "chapel":{
      if(paid)return say("这三拍里，钟声独奏 +"+paid+"。","Three beats. A bell solo worth +"+paid+".");
      if(s.machine.omen===2)return say("钟已满，还没响。留一齿给 7 吧。","Bell full, still silent. Save a notch for a 7.");
      return hits.length?say("钟蓄了 1/2。末盘留齿，补另一拍。","Bell at 1/2. End the round with a notch to fill it."):
        say("三拍没蓄钟。试试留齿到回合结束。","No charge. Try ending a round with a notch.");
    }
  }
}
