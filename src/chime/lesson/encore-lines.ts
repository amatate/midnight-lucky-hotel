import type { Ticket } from "../campaign";
import type { T } from "../copy";
import { rivetSpots } from "../rivet";
import type { Core, Source } from "../types";

export function invite(core:Core,t:T):{name:string;line:string;tip:string}{
  switch(core){
    case "kitchen": return {
      name:t("铃音","Suzu"),
      line:t("刚才三盘借我熬果酱，猜能装几勺？","Three spins. How much jam can we make?"),
      tip:t("果桶差一格时，试着拨出樱桃线或柠檬线。","One scoop short? Nudge a cherry or lemon line.")
    };
    case "security": return {
      name:t("赤音","Akane"),
      line:t("刚才三盘再比比？我连空白都能拆。","Same three spins? I salvage blanks."),
      tip:t("空白和拨齿各攒一份料。凑两份就回收。","Blanks and nudges give scrap. Two pay out.")
    };
    case "repair": return {
      name:t("莉卡","Rika"),
      line:t("刚才三盘借我焊个百搭。试焊免费！","Three spins to weld a Wild. No labor fee!"),
      tip:t("铃线焊永久百搭。没中铃线，拨进铃可临时焊一盘。","Bell line: lasting Wild. Lone bell nudged in: one spin.")
    };
    case "chapel": return {
      name:t("瑟蕾丝","Celeste"),
      line:t("刚才三盘，试试让空拍给钟上弦？","Those three spins? Let rests wind the bell."),
      tip:t("没连线就蓄钟。满两格后，留齿等 7 敲钟。","Miss to charge. At two, save a notch to ring on 7.")
    };
  }
}

// Read the scored ticket, never the final board alone. A recheck can add a
// line or change a bell to a Wild without retriggering the core.
export function describeTake(ticket:Ticket,t:T):string {
  const {before,action,effects,ordinal,gear}=ticket;
  const hit=(source:Source)=>effects.find(e=>e.source===source);
  const core=hit(before.core);
  switch(before.core){
    case "kitchen":{
      if(!core)return t("基础盘没中水果线","No base fruit line");
      const twin=hit("twins");
      if(twin?.amount)return t("双生枝帮忙开桶 +","Twin stem opened the vat +")+twin.amount;
      if(core.amount)return t("开桶 +","Vat opened +")+core.amount+(twin?t("，新桶又添一勺"," · one scoop left"):"");
      const fill=before.fruit+(twin?2:1);
      return (twin?t("双生枝添到 ","Twin stem fills to "):t("水果入桶 ","Fruit in the vat "))+fill+"/3";
    }
    case "security":{
      if(!core)return t("没空白，没添新料","No blanks, no new scrap");
      const blanks=core.cells?.length??0;
      const nudged=typeof action==="number";
      const {pin,split}=rivetSpots(ticket);
      const from=split?t("松钉拆出两份","Split blank"):blanks&&nudged?t("空白加拨齿","Blank + nudge"):
        nudged?t("拨齿","Nudge"):t("空白","Blank");
      if(!core.amount)return from+t("攒一份料"," · one scrap saved");
      const spare=before.scrap+blanks+Number(nudged)+Number(!!split)>2;
      return from+t("回收 +"," · salvage +")+core.amount+(spare?t("，留一份"," · 1 left"):"")+
        (pin?t(" · 回钉补线"," · Re-pin adds a line"):"");
    }
    case "repair":{
      if(!core)return t("这盘没焊上","No weld this spin");
      if(core.amount)return t("焊满了，铃线改收工钱 +","Welds full · bell fee +")+core.amount;
      // A permanent weld always sits on a physical bell line. A spot weld
      // is a new bell outside every base line, even if the recheck wins.
      const cell=core.cells?.[0];
      const fixed=cell&&hit("base")?.cells?.some(([x,y])=>x===cell[0]&&y===cell[1]);
      return fixed?t("铃线焊成永久百搭","Bell line · permanent Wild"):
        t("拨入铃，百搭只管这盘","Nudged bell · one-spin Wild");
    }
    case "chapel":{
      if(core?.amount)return t("用齿敲钟 +","Rang the bell +")+core.amount;
      if(!core)return before.omen===2
        ?gear?t("钟已满，还没敲","Bell full, not rung"):t("钟已满，这盘没齿","Bell full, no notch")
        :t("这盘没蓄钟","No charge this spin");
      // A charge on a base win proves the notch was saved. Older rules
      // never grant it on a mid-round diagonal, and misses may add two.
      const last=ordinal%3===0;
      if(hit("base"))return (last?t("末盘留齿","Saved at round end"):t("斜线留齿","Held diagonal"))+
        t("，蓄钟 "," · bell ")+(before.omen+1)+"/2";
      if(last&&gear&&action==="keep"&&before.omen===0)return t("空盘又留齿，蓄钟 2/2","Miss + saved notch · bell 2/2");
      return t("没中基础线，蓄钟 ","No base line · bell ")+(before.omen+1)+"/2";
    }
  }
}

/** Only replace the generic idle text before the first pull after a refit. */
export function firstPull(machine:Ticket["before"],t:T):string {
  switch(machine.core) {
    case "chapel": return machine.omen===2?t("瑟蕾丝：钟满了，留齿等 7","Celeste: Save the notch for 7"):
      t("瑟蕾丝：先蓄满钟，再等 7","Celeste: Charge first, then wait for 7");
    case "repair": return t("莉卡：拨进单铃，试焊一盘","Rika: Nudge in a lone bell to weld");
    case "security": return machine.scrap?t("赤音：再拆一份就回收","Akane: One more scrap pays"):
      t("赤音：试试空白配拨齿","Akane: Try a blank plus a nudge");
    case "kitchen": return machine.fruit===2?t("铃音：再中一次水果就开桶","Suzu: One more fruit win fills it"):
      t("铃音：樱桃、柠檬都能熬果酱","Suzu: Cherries or lemons make jam");
  }
}
