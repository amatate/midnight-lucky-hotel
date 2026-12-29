import { BASE_REELS } from "@/content/base-machine";
import type { LineWin, StopSet } from "@/core/types";
import { roomAt, type Print, type Stay, type Ticket } from "../campaign";
import type { T } from "../copy";
import { gridAt, nudgeStops, score } from "../score";
import { rivetSpots } from "../rivet";
import { tartCue } from "./status";
import { roundFit } from "./round-fit";
import { newMachine, type Effect, type Machine, type Part } from "../types";

import { lineName } from "./panorama";
const symbols:Record<LineWin["symbol"],[string,string]>={
  cherry:["樱桃","Cherry"],lemon:["柠檬","Lemon"],bell:["铃铛","Bell"],seven:["7","7"],wild:["百搭","Wild"]
};

export function winningLines(t:T, spin:Print) {
  return spin.lines.map(w=>lineName(w.lineId,t)+" "+t(...symbols[w.symbol])+" ×"+w.multiplier)
    .join(" · ")||t("没有连线","No line");
}

const isTicket=(p:Print):p is Ticket=>"before" in p && "stops" in p;
const meal=(t:T,m:Machine)=>m.meal==="fruit"?t("水果","Fruit"):t("铃、7、百搭","Bell, 7 or Wild");
const point=(t:T,x:number,y:number)=>t("第"+(x+1)+"轮"+["上","中","下"][y],"Reel "+(x+1)+" · "+["top","middle","bottom"][y]);

// A saved receipt, not the current machine, is the source of truth. The trial
// room stores lean prints with no starting meters, so never infer their values.
export function eventNote(t:T, spin:Print, e:Effect):string {
  const prior=isTicket(spin)?spin.before:null;
  const base=spin.effects.find(row=>row.source==="base");
  const cell=e.cells?.[0];
  const spot=cell?point(t,...cell)+" · ":"";
  const nudged=typeof spin.action==="number" ? spin.action : null;
  const marks=(value:number|undefined,cap:number)=>value===undefined?"+1":value+" → "+(value+1)+"/"+cap;
  switch(e.source) {
    case "base":return t("图案变化前","Before changes");
    case "recheck":return t("只补连线差额","Extra line value only");
    case "lamp":return spin.effects.some(r=>!["base","lamp","recheck"].includes(r.source))
      ?t("斜线和机件都亮了","Line + device lit"):t("只亮斜线","Vine only");
    case "kitchen":case "twins":{
      if(e.amount)return t("满三格，开桶","Full vat · opened");
      const level=prior && e.source==="twins"?(prior.fruit+1)%3:prior?.fruit;
      return t("果酱 ","Jam ")+marks(level,3);
    }
    case "security":return e.amount?t("两份料换钱","Cashed in two scraps"):t("废料 ","Scrap ")+marks(prior?.scrap,2);
    case "repair":
      if(e.amount)return t("焊满，铃线加奖","Welds full · bell bonus");
      return spot+(cell && base?.cells?.some(([x,y])=>x===cell[0]&&y===cell[1])
        ?t("焊成永久百搭","Permanent Wild"):t("本转变百搭","Wild this spin"));
    case "chapel":{
      if(e.amount)return t("敲钟，蓄力清空","Rang · charge spent");
      if(!isTicket(spin))return t("钟声蓄力","Bell charged");
      const double=!base&&spin.gear&&spin.action==="keep"&&spin.ordinal%3===0;
      return t("蓄力 ","Charge ")+spin.before.omen+" → "+Math.min(2,spin.before.omen+(double?2:1))+"/2";
    }
    case "infection":{
      if(!isTicket(spin)||!cell)return spot+t("变柠檬","Turned lemon");
      // A root requires three real lemons on the original winning line.
      const physical=gridAt(spin.before.reels,spin.stops);
      const root=spin.action==="keep"&&!spin.before.rooted&&spin.lines.some(w=>
        w.cells.every(([x,y])=>physical[x][y]==="lemon")&&Math.abs(w.cells[cell[0]]![1]-cell[1])===1);
      return spot+(root?t("永久变柠檬","Permanent lemon"):t("本转变柠檬","Lemon this spin"));
    }
    case "lacquer":{
      const sym=cell&&spin.grid[cell[0]]?.[cell[1]];
      if(sym==="bell")return spot+t("点漆补铃 · 仅本盘","Dab · bell this spin only");
      const loss=sym==="lemon"?t("少一颗柠檬","one less lemon"):sym==="cherry"?t("少一颗樱桃","one less cherry"):null;
      return spot+t("下转起改为铃","Bell on strip from next spin")+(loss?" · "+loss:"");
    }
    case "rivet":{
      const {pin,split}=rivetSpots(spin);
      const symbol=pin&&spin.grid[pin[0]]?.[pin[1]];
      return [
        split&&point(t,...split)+t(" · 多拆一份料"," · Extra scrap"),
        pin&&nudged!==null&&symbol&&symbol in symbols&&
          point(t,nudged,0)+" "+t(...symbols[symbol as LineWin["symbol"]])+t(" 回钉到 "," re-pinned to ")+point(t,...pin),
        !pin&&prior?.rivetMode!=="pin"&&(!split||prior)&&nudged!==null&&!base&&t("下转看第"+(nudged+1)+"轮空白","Watch reel "+(nudged+1)+" for a blank next spin")
      ].filter(Boolean).join(" · ");
    }
    case "sugar":return e.amount?t("满三格，开糖罐","Full jar · opened"):t("糖 ","Sugar ")+marks(prior?.sugar,3);
    case "watchmaker":return spot+t("空白补成铃","Blank → bell");
    case "hymn":case "pastry":{
      const hymn=e.source==="hymn";
      // A ticket's gear is the notch *before* the action. At a round boundary
      // it refreshes, but a stored slip can't guarantee a next room.
      const noNotch=spin.ordinal%3!==0&&(spin.action!=="keep"||(isTicket(spin)&&!spin.gear));
      const armed=hymn?t("下转首颗 7 变百搭","First 7 next spin → Wild"):
        noNotch?t("下转无齿，点心用不了","No notch next spin · tart expires"):
        spin.ordinal%3===0?t("若有下一转，拨入水果变百搭","Next spin only, if any · nudge fruit for a Wild"):
        t("仅下转拨入水果变百搭","Nudge in fruit next spin → Wild");
      if(!cell)return armed;
      const now=spot+t("本转变百搭","Wild this spin");
      if(!isTicket(spin))return now;
      const physical=gridAt(spin.before.reels,nudged===null?spin.stops:nudgeStops(spin.before.reels,spin.stops,nudged));
      const again=hymn?base?.cells?.some(([x,y])=>physical[x]?.[y]==="bell"):
        spin.effects.some(row=>row.amount&&(row.source==="kitchen"||row.source==="twins"||row.source==="sugar")&&
          (row.source==="kitchen"||spin.before.parts.indexOf(row.source)<spin.before.parts.indexOf("pastry")));
      return again?now+" · "+armed:now;
    }
    case "warmth":return e.amount?t("用掉余温","Warmth spent"):t("留到下次基础连线","Saved for next base line");
    case "supper":return (prior?meal(t,prior)+" · ":"")+t("本回合已送餐","Served this round");
    case "curtain":return t("同转多线","Multiple lines");
    case "echo":return t("改图案后添了新线","New line after changes");
  }
}

export function partStatus(t:T,m:Machine,id:Part,s?:Stay){
  const used=m.used.includes(id);
  const issued=t("本回合已用","Used this round");
  switch(id){
    case "lacquer":{
      if(m.paint==="dab")return t("点漆 · 不改轮带","Dab · Reel unchanged");
      const strip=m.reels[1];
      const fruit=strip.filter(x=>x==="lemon"||x==="cherry").length;
      const bells=strip.filter(x=>x==="bell").length;
      return t("中轮 "+strip.length+" 格：水果 "+fruit+" · 铃 "+bells,
        "Middle reel ("+strip.length+"): "+fruit+" fruit · "+bells+" bells")+(used?" · "+issued:"");
    }
    case "supper":return meal(t,m)+" · "+(used?t("本回合已送餐","Served this round"):t("等连线","Awaiting a line"));
    case "sugar":return t("糖 ","Sugar ")+m.sugar+"/3";
    case "rivet":if(m.rivet!==null)return t("下一转 · 第"+(m.rivet+1)+"轮空白多给料","Next spin · extra scrap on reel "+(m.rivet+1));break;
    case "hymn":if(m.hymn)return t("已就绪 · 下一转找 7","Ready · look for 7 next spin");break;
    case "pastry":if(m.pastry)return (s&&tartCue(s,t)?.text)??t("仅下一转有齿时可拨入水果","Nudge in fruit next spin only if you have a notch");break;
    case "warmth":if(m.warmth)return t("已存好 · 等下次基础连线","Ready · next base line");break;
    case "infection":return [
      m.rooted&&t("本房已扎根","Rooted this room"),used&&t("本回合已临时传染","Spread used this round")
    ].filter(Boolean).join(" · ");
  }
  return used?issued:"";
}

export function orderNote(t:T,m:Machine){
  const p=m.parts;
  if(m.core==="security"&&p.includes("rivet")&&p.includes("watchmaker"))
    return m.rivetMode==="pin"?
      t("先拆旧松钉，修表匠再补铃。剩下的空白才能回钉。","Old marks crack first. Watchmaker patches next. Re-pin takes a remaining blank."):
      t("松钉先拆空白，修表匠只能用剩下的。","Loose marks crack first. Watchmaker needs a blank left over.");
  if(m.core==="kitchen" && p.includes("pastry") && p.indexOf("twins")>p.indexOf("pastry"))
    return t("双生枝在点心后面。靠双生枝开桶时，点心接不到。","Twin stem comes after the tart. A vat opened by Twin stem won’t arm it.");
  return "";
}

/** Action to look for on the actual machine, even when the last round missed. */
export function trialTip(t:T,s:Stay,m:Machine,id:Part):string {
  const b=roomAt(s).bet;
  switch(id){
    case "twins":{
      const lead=s.rules===9?t("中樱桃，拨齿也算。","Win cherries, nudged or not. "):t("有樱桃线就别拨。","Keep a cherry line untouched. ");
      if(!m.fruit)return lead+t("两格入桶，再中一次水果就开。","Two marks, then one more fruit win opens the vat.");
      if(m.fruit===1)return lead+t("两格正好开桶 +","Two marks open the vat for +")+2*b;
      return lead+t("开桶后还留一格，下桶只差两格。","Open the vat with one mark left over.");
    }
    case "curtain":return t("已有一条线，看看拨哪列能保住它再添一条，额外 +","Got a line? Preview a nudge that keeps it and adds another for +")+6*b/10;
    case "pastry":return m.pastry?t("现在就找底格能拨入樱桃或柠檬的列。","Nudge a cherry or lemon into the bottom row now."):
      t("仅开桶或开罐的下一转有效。留一齿拨入水果，换回合会补齿。","Only the spin after a vat or jar opens. Save a notch for fruit, or use the round refill.");
    case "infection":return m.rooted?t("本房已扎根，拨出柠檬线也能临时传染。","Already rooted. A nudged lemon line can still spread for one spin."):
      t("三颗真柠檬连线就别拨。上下相邻的樱桃、铃或 7 有机会永久变柠檬。","Keep three real lemons in line. A cherry, bell or 7 directly above or below can turn lemon for good.");
    case "lacquer":return m.paint==="dab"?t("找两颗铃或百搭。拨入水果，试着补齐底排或斜线。","Find two bells or Wilds. Nudge in fruit to finish the bottom row or a diagonal."):m.core==="repair"&&m.silver===2?
      t("焊点已满，中铃线改拿工钱。涂掉的水果可能断线。","Welds full: bell wins pay a fee. You might break a fruit line."):
      t("中轮多一颗铃，也少一颗水果。这一格以后可能接不上水果线。","Trade a middle-reel fruit for a bell. Future fruit lines can break.");
    case "rivet":return m.rivetMode==="pin"?t("先看哪条线只差一格空白，再找哪列顶格能补它。拨那一列。",
      "Find a line one blank short. Nudge the reel with the missing symbol at the top."):
      t("拨后没有基础线就留记号。下一转看看同一列有没有空白。","Miss on the base grid? Look for a blank there next spin.");
    case "sugar":return t("还差 ","Salvage ")+(3-m.sugar)+t(" 次回收开糖罐，额外 +"," more to open the jar for +")+2*b;
    case "watchmaker":return t("看见两铃夹空白？凑两份料回收，试着补出铃线。","Two bells and a blank? Salvage two scraps to try patching the gap.");
    case "hymn":return m.hymn?t("效果已备好，这转找 7。","Ready now. Look for a 7."):t("先凑铃线，再把下一转的 7 对准缺口。","Make a bell line, then line up a 7 with a gap next spin.");
    case "echo":return t("搭配能改图案的机件。改出新线才加奖，原线升值不算。","Pair with a symbol changer. Make a new line, not just a better one.");
    case "warmth":return m.warmth?t("下一次中基础线额外 +","Next base line earns +")+4*b/10:
      t("没线先不拨，收下空盘。下次中基础线额外 +","Bank a miss without nudging. The next base line earns +")+4*b/10;
    case "supper":return t("本回合先找","Look for ")+meal(t,m)+t("连线，首条额外 +"," lines. The first earns +")+6*b/10;
  }
}

// A sample is a short, fixed sequence on stock strips. Both sides play through
// identical lead-in stops, including any carry, paint, or spent notch.
type SampleMove = readonly [stops:StopSet, nudge?:0|"keep"];
function sampleFor(t:T,{core,parts,paint,rivetMode}:Machine,id:Part,meal:Machine["meal"]): {
  lead?:SampleMove[]; final:SampleMove; partner?:Part; fitAfter?:number; caption:string;
}|null {
  const cherries:SampleMove=[[1,0,0]], bells:SampleMove=[[1,1,0]], salvage:SampleMove=[[0,4,2]];
  switch(id){
    case "twins":return core!=="kitchen"?null:{final:cherries,
      caption:t("果酱 1 格，原盘樱桃开桶。","One jam mark. Untouched cherries open the vat.")};
    case "curtain":return {final:[[3,2,0]],
      caption:t("同盘两线，谢幕灯加奖。","Two lines pay an Encore bonus.")};
    case "pastry":
      if(core==="security"&&parts.includes("sugar"))return {
        // The jar is fitted on rebooking. Bank two salvages; spend the old
        // notch on #3, fit the tart at the break, then open the jar on #4.
        partner:"sugar",fitAfter:3,lead:[salvage,salvage,[[0,0,0],0],salvage],final:[[2,1,0],0],
        caption:t("两边都有糖罐。上盘开罐，这盘拨第 1 轮，水果变百搭，补出铃线。",
          "Both have the sugar jar. It opened last spin. Nudge reel 1: fruit turns Wild to complete a bell line.")};
      return core!=="kitchen"?null:{lead:[cherries,cherries],final:[[2,1,0],0],
        caption:t("刚开桶，拨第 1 轮，水果变百搭。","Vat just opened. Nudge reel 1 to turn fruit Wild.")};
    case "infection":return {final:[[1,8,8]],
      caption:t("原盘三颗柠檬扎根，传染后多一条线。","Three natural lemons take root. The spread adds a line.")};
    case "echo":return core==="repair"?{final:[[0,0,1],0],
      caption:t("拨左送入铃铛，维修焊出新线，复调针加奖。","Nudge left to weld a bell. The new line earns Second voice.")}
      :{partner:"infection",final:[[1,8,8]],
      caption:t("两边都配了柠檬菌。传染出新线，复调针才加奖。","Both use Lemon zest. Its extra line triggers Second voice.")};
    case "lacquer":return paint==="dab"?{final:[[2,1,0],0],
      caption:t("拨左：柠檬点成铃，补齐斜线。","Nudge left. Lemon → bell completes ↗.")}:{lead:[cherries],final:[[1,0,9]],
      caption:t("上盘把中轮樱桃涂成铃铛，这盘连成三铃。","The middle cherry was painted last spin. Now three bells line up.")};
    case "warmth":return {lead:[[[0,0,0]]],final:cherries,
      caption:t("上盘没线，没拨齿。这盘中樱桃，喝掉余温。","Hold a miss, then win cherries to cash in Afterglow.")};
    case "hymn":return {lead:[bells],final:[[0,7,5]],
      caption:t("上盘中铃，这盘 7 变百搭，补出樱桃线。","Bells last spin turn a 7 Wild to complete a cherry line.")};
    case "supper":return meal==="fruit"?{final:cherries,
      caption:t("选水果餐，第一条樱桃线加奖。","Fruit menu: the first cherry line earns a bonus.")}
      :{final:bells,caption:t("选铃、7、百搭餐，第一条铃线加奖。","Bell, 7 or Wild menu: the first bell line earns a bonus.")};
    case "rivet":return core!=="security"?null:rivetMode==="pin"?{final:[[9,1,2],0],
      caption:t("拨左，顶格铃铛钉到右中空白，补出一条铃线。","Nudge left: the top bell fills the middle-right blank for a bell line.")}
      :{lead:[[[0,0,1],0]],final:[[2,0,0]],
      caption:t("上盘拨左没连线。这盘左轮空白给两份料，正好回收。","Last spin’s left nudge missed. One left blank now gives two scraps to salvage.")};
    case "sugar":return core!=="security"?null:{lead:[salvage,salvage],final:salvage,
      caption:t("已回收两次。这盘两份料，第三次回收开糖罐。","Two salvages banked. Two scraps now open the jar on the third.")};
    case "watchmaker":return core!=="security"?null:{final:[[2,1,2]],
      caption:t("两格空白触发回收，补上一颗铃铛就连线。","Two blanks trigger salvage. Patching one with a bell completes the line.")};
  }
}

/** First room only. Show the last spin, not the lead-in total. The example
 * never draws or consults the guest's slips, loaded strips or real meters. */
export function practice(t:T,s:Stay,id:Part,meal=s.machine.meal) {
  if(s.room!==0)return null;
  const core=s.machine.core, sample=sampleFor(t,s.machine,id,meal);
  if(!sample)return null;
  const {lead=[],final,partner,fitAfter=0,caption}=sample;
  const run=(fitted:boolean)=>{
    const parts:Part[]=partner?[partner]:[];
    let machine:Machine={...newMachine(core,BASE_REELS),parts,meal,...(s.machine.paint?{paint:s.machine.paint}:{})};
    if(s.machine.rivetMode)machine.rivetMode=s.machine.rivetMode;
    let gear=true;
    function play([stops,action="keep"]:SampleMove,i:number){
      if(fitted&&i===fitAfter)machine={...machine,parts:[...parts,id]};
      const last=i%3===2;
      const settled=score(machine,stops,action,roomAt(s).bet,last,null,gear,s.rules);
      machine=settled.machine;
      gear=last||(gear&&action==="keep");
      return settled;
    }
    lead.forEach(play);
    return play(final,lead.length);
  };
  return {from:run(false),to:run(true),caption};
}

/** Compare settled events on each slip of two *continuous* passes. A part
 * can fire on the first slip but have its largest impact two spins later. */
export function comparison(s:Stay, proposed:Machine, pick:Part) {
  const fit=roundFit(s,proposed);
  if(!fit)return;
  const rows=fit.from.tickets.map((from,i)=>{
    const to=fit.to.tickets[i]!;
    const event=to.effects.find(e=>e.source===pick);
    const same=(e:Effect,f:Effect)=>e.source===f.source&&e.amount===f.amount;
    const changed=from.effects.filter(e=>!to.effects.some(f=>same(e,f)));
    const extra=to.effects.filter(e=>e.source!==pick&&!from.effects.some(f=>same(e,f)));
    const lost=from.lines.filter(w=>!to.lines.some(v=>v.lineId===w.lineId));
    const gained=to.lines.filter(w=>!from.lines.some(v=>v.lineId===w.lineId));
    const delta=to.payout-from.payout;
    return {from,to,event,changed,extra,lost,gained,delta};
  });
  const fired=rows.find(r=>r.event);
  const focus=[...rows].sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||
    Number(!!b.event)-Number(!!a.event))[0]!;
  const useful=rows.some(r=>r.event||r.changed.length||r.extra.length||r.lost.length||r.gained.length);
  return {rows,focus,fired,useful,fromTotal:fit.from.total,toTotal:fit.to.total};
}
export type Fitting=NonNullable<ReturnType<typeof comparison>>;
