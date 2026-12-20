import type { Effect, Lamp, Machine } from "../types";
import type { T } from "../copy";
import { stamps } from "./status";

export const arrow = (lamp:Lamp)=>lamp==="diagonal-up"?"↗":"↘";

export { gardenSignals as lights } from "../campaign";

export function deviceName(t:T, effect?:Effect) {
  if(!effect)return t("机件","Device");
  switch(effect.source){
    case "kitchen": return t("果酱","Jam");
    case "security": return t("废料","Scrap");
    case "chapel": return effect.amount?t("敲钟","Ring"):t("蓄钟","Charge");
    case "repair": return effect.amount?t("工钱","Fee"):t("焊接","Weld");
    case "base": case "recheck": case "lamp": return t("机件","Device");
    default: return t(...stamps[effect.source]);
  }
}

export function vineClue(machine:Machine, t:T, legacy=false){
  switch(machine.core){
    case "kitchen":return t("试着连樱桃或柠檬，添一勺果酱也算。","Match cherries or lemons. One scoop counts.");
    case "security":return t("有空白，或拨一列，就有废料。攒一份也算。","A blank or a nudge gives scrap. One piece counts.");
    case "repair":return t("连出铃铛，或拨进一颗铃临时焊接。","Match bells, or nudge in a bell for a spot weld.");
    case "chapel":return machine.omen===2
      ?t("钟已满。绿线中奖，盘上任意位置有 7 就能花齿敲钟。","Bell full. Save a notch. Ring on a marked win with a 7 in view.")
      :legacy?t("末盘留着齿，蓄钟也算。","End a round with your notch to charge the bell.")
      :t("钟没满时，留着齿中斜线，蓄一格也算。","Hold a diagonal win with a notch left. One bell charge counts.");
  }
}
