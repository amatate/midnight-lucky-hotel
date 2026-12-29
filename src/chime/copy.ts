import { pair, burst, lineCount, met, roomAt, twinSheet, steady, type Stay } from "./campaign";
import type { Core, Machine, Part, Source } from "./types";
import type { Rules } from "./score";

export type T=(zh:string,en:string)=>string;
export const translateFor=(en:boolean):T=>(a,b)=>en?b:a;

const devices:Record<Core|Part,[string,string,string,string]>={
  kitchen:["深夜厨房","Kitchen","樱桃或柠檬连线，每转攒一格。满三格开桶，额外拿 2 倍券面。","Cherry or lemon lines fill one mark per spin. Three marks open the vat for 2× ticket value."],
  security:["保安室","Security","每颗空白给一份料，拨齿再给一份。两份换 0.6 倍券面，每转换一次，最多留一份。","Each blank and each nudge give one scrap. Two pay 0.6×, once per spin. Keep at most one spare."],
  repair:["维修间","Repair","中铃线，焊一颗永久百搭。焊满两颗后中铃线改拿 0.8 倍券面。无铃线时，拨入铃可临时焊，每回合一次。","A bell line welds a permanent Wild. After two welds it pays 0.8× instead. Without a bell line, nudge in a bell for a one-spin Wild once per round."],
  chapel:["小教堂","Chapel","空盘蓄一格。留着齿中斜线或结束回合，再蓄一格。满两格见 7，用齿敲钟拿 4.5 倍券面。","Miss to charge. Save a notch on a diagonal or the last spin to gain a charge. At two, spend a notch with a 7 for 4.5×."],
  infection:["柠檬菌","Lemon zest","不拨齿，三颗柠檬自然连线，邻格永久变柠檬（每房一次）。其余柠檬奖只传染当转，每回合一次。","Three real lemons without a nudge permanently spread once per room. Other lemon wins spread for one spin once per round."],
  twins:["双生枝","Twin stem","厨房里，每回合第一次不拨齿中樱桃，多攒一格。","First unnudged cherry win each round adds one extra kitchen mark."],
  rivet:["黄铜铆钉","Brass rivet","松钉：保安拨齿后没中基础线，下盘同列一颗空白多给一份料，先于修表匠变裂纹。","Loose: With Security, nudge without a base win. Next spin a blank there cracks for extra scrap before Watchmaker can patch it."],
  lacquer:["黄铜漆","Brass paint","每回合一次，水果线中间的水果从下盘起永久变铃。拆下不复原。","Once per round, paint the center fruit on a line into a bell from the next spin. Removing the part won’t undo it."],
  sugar:["糖渍齿轮","Sugared cog","保安每回收一次攒一格糖，满三格额外拿 2 倍券面。","Each Security salvage adds one sugar mark. Three pay an extra 2×."],
  watchmaker:["修表匠","Watchmaker","回收时把一处空白补成铃铛，再找一次中奖线。","Salvage patches a blank with a bell, then checks lines again."],
  hymn:["礼拜铃","Chapel bell","中铃铛后，下一转第一个 7 暂时变成百搭。","A bell win turns the first 7 next spin into a Wild."],
  pastry:["发条点心","Clockwork tart","开果酱桶或糖罐后，仅下一转拨入的水果变百搭。","Open a jam or sugar jar. A fruit nudged in on the very next spin becomes Wild."],
  curtain:["谢幕灯","Encore","同转至少两条线，额外拿 0.6 倍券面。","Two or more lines on one spin pay an extra 0.6×."],
  echo:["复调针","Second voice","改图案后多出新线，额外拿 1 倍券面。每回合一次。","A new line after symbols change pays an extra 1× once per round."],
  warmth:["余温杯","Afterglow","原盘没连线，留一杯余温。下次基础连线多拿 0.4 倍券面。","Keep a spin with no line. Your next base line pays an extra 0.4×."],
  supper:["夜班餐车","Night cart","每回合首次中选定的基础连线，额外拿 0.6 倍券面。","The first matching base line each round pays an extra 0.6×."]
};
export function title(t:T,id:Source){
  if(id==="base")return t("连线","Lines");
  if(id==="recheck")return t("重验","Recheck");
  if(id==="lamp")return t("斜枝灯","Vine");
  return t(devices[id][0],devices[id][1]);
}
export function rule(t:T,id:Part|Core,rules:Rules=10,paint:Machine["paint"]="coat",rivetMode:Machine["rivetMode"]="loose"){
  if(rules===10&&id==="rivet"&&rivetMode==="pin")return t(
    "回钉：保安拨走的顶格能补出新线，就钉到剩下的第一处合适空白。只管这盘，不留松钉。",
    "Re-pin: Security pins the outgoing top symbol to the first free blank that makes a line. One spin; no loose mark.");
  if(id==="lacquer"&&paint==="dab")return t("拨进来的水果能补出新铃线时，点成一颗铃。仅本盘，不改轮带。",
    "Nudged fruit turns into a bell only if it completes a new bell line.");
  if(rules===9){
    if(id==="chapel")return t("没连线，或留着齿收下回合末盘，各蓄一格。满两格见 7，用齿敲钟拿 4.5 倍券面。","No line or a saved notch at round end each add one charge. At two, spend a notch with a 7 for 4.5×.");
    if(id==="twins")return t("厨房每回合第一次中樱桃，多攒一格。拨齿也算。","First cherry win each round adds a Kitchen mark, even after a nudge.");
  }
  return t(devices[id][2],devices[id][3]);
}
export function partWarning(machine:Machine, part:Part, t:T) {
  const {core,parts} = machine;
  if (part==="twins" && core!=="kitchen") return t("换厨房机芯才生效","Requires Kitchen");
  if (["rivet","watchmaker","sugar"].includes(part) && core!=="security")
    return t("换保安机芯才生效","Requires Security");
  if (part==="pastry" && core!=="kitchen") {
    if (core!=="security" || !parts.includes("sugar")) return t("需要厨房或保安＋糖渍齿轮","Needs Kitchen or Security + Sugared cog");
    if (parts.includes(part) && parts.indexOf(part)<parts.indexOf("sugar"))
      return t("把糖渍齿轮移到点心前面","Move Sugared cog before the tart");
  }
}

export function meter(t:T,m:Machine){
  switch(m.core){
    case "kitchen":return t("果酱 ","Jam ")+m.fruit+"/3";
    case "security":return t("废料 ","Scrap ")+m.scrap+"/2";
    case "chapel":return t("钟声 ","Chime ")+m.omen+"/2";
    case "repair":return t("焊点 ","Welds ")+m.silver+"/2";
  }
}
export function mission(t:T,s:Stay,r=s.room):string{
  const b=roomAt(s).bet;
  switch(r){
    case 0:return t("收下一盘奖金","Bank a prize");
    case 1:return t("斜线＋机件","Line + device")+" "+((s.spins.find(pair)?.lamp??s.lamp)==="diagonal-up"?"↗":"↘");
    case 2:{
      const n=lineCount(s);
      return n>=2?t("已亮 "+n+" 扇窗",n+" windows lit"):t("点亮两扇窗 ","Light two windows ")+n+"/2";
    }
    case 3:return s.contract==="burst"?t("最高 ","Best ")+burst(s)+(burst(s)<3*b?"/"+(3*b):""):
      t("单转 ≥","Win ≥")+b+" · "+steady(s)+(steady(s)<3?"/3":t(" 次"," wins"));
    case 4:return s.recording===null?t("录一盘 ≥","Record ≥")+b:t("再赢 ≥","Repeat ≥")+s.spins[s.recording]!.payout;
    case 5:{
      const {count,natural}=twinSheet(s);
      if(count===2)return t("双星已齐","Both stars");
      if(s.spins.length>=3&&count===1)return natural?t("还差用齿赢","Win with notch"):t("还差不拨赢","Win untouched");
      return t("自然星＋用齿星 ","Twin Star ")+count+"/2";
    }
    default:return t("两张旧卡 ","Past keys ")+s.royal.filter(x=>met(s,x)).length+"/2";
  }
}
