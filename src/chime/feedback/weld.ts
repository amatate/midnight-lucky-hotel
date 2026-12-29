import type { T } from "../copy";
import type { LineWin, ReelSet } from "@/core/types";
import { routeName, type cityView } from "./panorama";
import { cleared, preview, projectTicket, windows, roomAt, type Stay, type Ticket } from "../campaign";
import { nudgeStops, score, withoutNewWeld } from "../score";
import type { Effect, Source } from "../types";
import type { Weld } from "./weld-trace";

type Cell=LineWin["cells"][number];
export type Seam={
  cell:Cell;
  kind:"spot"|"fixed"|"old";
  from?:Weld;
};

// An old star may be on an unrelated line or no line at all. Locate it by
// physical stop *after* the nudge; actual value is a separate calculation.
export function seams(ticket:Ticket, prior:readonly Weld[]):Seam[] {
  const {before,action,stops,effects}=ticket;
  const fresh=effects.find(e=>e.source==="repair"&&!e.amount)?.cells?.[0];
  const found:Seam[]=[];
  if(fresh){
    const [x,y]=fresh;
    const onLine=effects.find(e=>e.source==="base")?.cells?.some(([i,j])=>x===i&&y===j);
    if(ticket.grid[x]?.[y]==="wild")found.push({cell:[x as Cell[0],y as Cell[1]],kind:onLine?"fixed":"spot"});
  }
  const at=typeof action==="number"?nudgeStops(before.reels,stops,action):stops;
  for(const from of prior){
    const {reel,index}=from;
    const strip=before.reels[reel];
    const row=(index-at[reel]+strip.length)%strip.length;
    if(row>2||strip[index]!=="wild"||ticket.grid[reel]?.[row]!=="wild")continue;
    found.push({cell:[reel,row as Cell[1]],kind:"old",from});
  }
  return found.sort((a,b)=>Number(onWeldLine(ticket,b))-Number(onWeldLine(ticket,a)));
}

export function onWeldLine(ticket:Ticket,{cell:[x,y]}:Seam) {
  return ticket.lines.some(l=>l.cells[x][1]===y);
}

const amount=(events:readonly Effect[],source:Source)=>events.find(e=>e.source===source)?.amount??0;

/** Only the one focused weld changes. An old star returns to a bell on its
 * current strip, with the spent weld quota kept. Let all present-day devices
 * act on the new input; siblings are never unwelded or added together. */
export function compareWeld(s:Stay,ticket:Ticket,seam:Seam){
  const {before,stops,action,lamp,ordinal,gear}=ticket;
  let machine=before;
  if(seam.from){
    const {index,reel}=seam.from;
    const reels:[...ReelSet]=[...before.reels];
    reels[reel]=reels[reel].map((sym,i)=>i===index?"bell":sym);
    machine={...before,reels};
  }
  const replay=seam.from?score:withoutNewWeld;
  const alt=replay(machine,stops,action,roomAt(s).bet,ordinal%3===0,lamp,gear,s.rules);
  const sources=new Set([...ticket.effects,...alt.effects].map(e=>e.source));
  const rows=[...sources].flatMap(source=>{
    const delta=amount(ticket.effects,source)-amount(alt.effects,source);
    return delta?[{source,delta}]:[];
  });
  return {alt,rows,net:ticket.payout-alt.payout};
}

// A bell is visible below the glass. Mark the part you can work with,
// never the payout or a recommended column. Bell lines take precedence.
export function bellFeed(s:Stay,col:0|1|2){
  if(s.machine.core!=="repair"||!s.pending||!s.gear||s.machine.used.includes("repair"))return false;
  const strip=s.machine.reels[col];
  return strip[(s.pending[col]+3)%strip.length]==="bell";
}

/** A bell already on the glass can line up even without an incoming bell.
 * Use the same visible previews as the keys. Don't pick a reel for the guest
 * or promote an improvement that still misses the last room payment. */
export function weldChance(s:Stay,t:T):string|null {
  if(s.room!==0||s.phase!=="choose"||!s.pending||!s.gear||
    s.machine.core!=="repair"||s.machine.silver>=2)return null;
  const held=preview(s,"keep");
  if(held.machine.silver>s.machine.silver)return null;
  for(const col of [0,1,2] as const){
    if(bellFeed(s,col))continue;
    const moved=preview(s,col);
    if(moved.machine.silver<=s.machine.silver||moved.payout<=held.payout)continue;
    if(s.spins.length+1===roomAt(s).tickets&&!cleared(projectTicket(s,col,moved)))continue;
    return t("试拨让盘里的铃连线，能永久焊","Try lining up bells for a permanent Wild");
  }
  return null;
}

export function weldLine(ticket:Ticket,marks:Seam[],t:T,held?:number) {
  const fresh=marks.find(m=>!m.from);
  if(!fresh)return marks.some(m=>onWeldLine(ticket,m))?
    t("莉卡：旧焊点又搭上线了","Rika: My old weld’s in play."):null;
  const extra=amount(ticket.effects,"recheck");
  const echo=amount(ticket.effects,"echo");
  if(fresh.kind==="spot"&&extra&&!echo&&held!==undefined&&ticket.payout<=held){
    return ticket.payout===held?t("临时焊只补回原分 · 不留星","Spot weld ties · No lasting star"):
      t("临时焊补回 "+extra+"，仍少于原盘","Wild adds "+extra+" · Still behind");
  }
  if(echo)return t("重验 +","Recheck +")+extra+t(" · 复调针 +"," · Second voice +")+echo;
  const weld=fresh.kind==="spot"?t("点焊仅这盘","One-spin Wild"):t("焊进轮带","Welded to reel");
  if(extra){
    const added=ticket.lines.length>(ticket.effects.find(e=>e.source==="base")?.cells?.length??0)/3;
    if(added&&ticket.before.parts.includes("echo")&&ticket.before.used.includes("echo"))
      return t("添了新线 · 复调针本轮已用","New line · Second voice spent");
    return weld+(added?t(" · 重验 +"," · Recheck +"):t(" · 原线升奖 +"," · Same line +"))+extra;
  }
  if(fresh.kind==="fixed")return t("莉卡：这颗焊牢了，换芯也在","Rika: This star stays across cores.");
  return t("临时焊 · 没有额外加分","Spot weld · No extra points");
}

/** City and Garden already have an objective strip. Preserve warnings, fees
 * and stamps. Only shorten routine progress when we can name the cause. */
export function weldObjective(s:Stay,spin:Ticket,marks:Seam[],city:ReturnType<typeof cityView>|null,t:T){
  const fresh=marks.find(m=>!m.from);
  if(!fresh)return null;
  const label=fresh.kind==="spot"?t("点焊","Spot weld"):t("永久焊","Lasting weld");
  const bonus=amount(spin.effects,"echo");
  const needle=bonus?t(" · 复调针 +"," · Second voice +")+bonus:"";
  if(s.room===1&&spin.effects.some(e=>e.source==="lamp"))return label+t(" · 收下亮双灯"," · Bank both lamps")+needle;
  if(!city||!city.fresh.length||city.count>=4||spin.ordinal===roomAt(s).tickets)return null;
  if(spin.action!=="keep"&&s.pending&&windows([...s.spins,preview(s,"keep")]).length>city.count)return null;
  const {alt}=compareWeld(s,spin,fresh);
  const opened=city.fresh.filter(id=>!alt.lines.some(line=>line.lineId===id));
  if(!opened.length)return null;
  const two=city.lit.length<2&&city.count>=2;
  return label+t("补"," adds ")+routeName(opened,t)+(two?t(" · 两窗齐"," · Both windows"):"")+needle;
}
