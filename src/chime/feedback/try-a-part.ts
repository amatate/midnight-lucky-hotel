import { canRing, preview, type Stay, type Ticket } from "../campaign";
import { title, type T } from "../copy";
import type { Settlement } from "../types";
import { previewFit } from "./first-fit";

// A cue is not a recommendation to spend the notch. Check only the visible
// three incoming symbols, not the next draw. Don't reveal a column or price.
export function tryPart(s:Stay,held:Ticket,t:T):string|null {
  if(s.room!==0||s.rules!==10||s.phase!=="choose"||!s.pending||s.pending!==held.stops||
    held.action!=="keep"||!s.gear||s.spins.length<3||canRing(s))return null;
  const m=s.machine;
  const part=m.parts[s.spins[2]!.before.parts.length];
  const dab=part==="lacquer"&&m.paint==="dab"&&!m.used.includes(part);
  const tart=part==="pastry"&&m.pastry;
  const mark=part==="rivet"&&m.rivetMode!=="pin"&&m.core==="security"&&held.ordinal<6;
  if(!dab&&!tart&&!mark)return null;
  for(const action of [0,1,2] as const){
    const trial=preview(s,action);
    if(trial.payout<held.payout)continue;
    if(mark&&trial.machine.rivet===action)return t("试拨留铆钉 · 下盘看同列空白","Try a rivet · Blank there next spin?");
    // The new line must actually pass through the newly transformed fruit.
    const cell=trial.effects.find(e=>e.source===part)?.cells?.[0];
    if(!cell||!trial.effects.some(e=>e.source==="recheck"))continue;
    const base=preview({...s,machine:{...m,parts:m.parts.slice(0,-1)}},action);
    if(trial.payout<=base.payout||!trial.lines.some(line=>
      line.cells.some(([x,y])=>cell[0]===x&&cell[1]===y)&&!base.lines.some(old=>old.lineId===line.lineId)))continue;
    return dab?t("点漆能补铃线 · 点一列试拨","Dab a bell line · Try a reel"):
      t("点心能补线 · 试拨水果","Tart can make a line · Try fruit");
  }
  return null;
}

// Compare the two visible choices, not a hypothetical unfitted machine.
// A vat can pay on either scoop, with a second scoop left in a fresh vat.
export function jarTrade(s:Stay,held:Settlement,projected:Stay,t:T):string|null {
  const move=projected.spins.at(-1);
  if(s.phase!=="choose"||!s.pending||!s.gear||s.machine.core!=="kitchen"||
    !move||typeof move.action!=="number"||move.stops!==s.pending||move.before!==s.machine||
    move.ordinal!==s.spins.length+1)return null;
  const opened=({effects}:Pick<Ticket,"effects">)=>effects.some(e=>
    (e.source==="kitchen"||e.source==="twins")&&e.amount>0);
  const keepOpens=opened(held),moveOpens=opened(move);
  const more=held.machine.fruit-projected.machine.fruit;
  if(moveOpens&&!keepOpens)return null;
  if(keepOpens===moveOpens&&more<=0)return null;
  let resource:string;
  if(!keepOpens)resource=t("原盘多攒"+more+"格果酱","Hold: "+more+" more jam");
  else if(moveOpens)resource=t("原盘开桶后多留1格","Hold: 1 more after vat");
  else resource=held.machine.fruit?t("原盘开桶留1格","Hold: vat + 1 left"):t("原盘开桶","Hold: open vat");
  const diff=move.payout-held.payout;
  return resource+" · "+(diff>0?t("拨多得"+diff+"分","Nudge: +"+diff+" pts")
    :diff<0?t("拨少得"+(-diff)+"分","Nudge: −"+(-diff)+" pts"):t("得分相同","Same score"));
}

// The score window compares hold vs move. This second reading instead
// holds the move fixed, including on delayed gains and losses.
export function fitReading(s:Stay,slip:Ticket,t:T){
  const proof=previewFit(s,slip);
  if(!proof)return null;
  const {part,without,actual}=proof;
  if(without===actual)return null;
  const name=part==="lacquer"&&s.machine.paint==="dab"?t("点漆","Dab"):
    part==="rivet"&&s.machine.rivetMode==="pin"?t("回钉","Re-pin"):title(t,part);
  const move=typeof slip.action==="number"?t("同拨","Same nudge"):t("这盘","This spin");
  return move+t(" · 不装 "," · Without ")+without+" → "+name+" "+actual;
}
