import type {T} from "../copy";
import type {Machine,Part} from "../types";

// Check the fitted part before replacement. These marks expire on the
// next spin even if their part is sitting in spares when it settles.
export function spareRisk(machine:Machine,old:Part,t:T):string|undefined {
  if(!machine.parts.includes(old))return;
  if(old==="hymn"&&machine.hymn)
    return t("换下礼拜铃，下盘首个 7 不会变百搭。","Without Chapel bell, the first 7 won’t turn Wild next spin.");
  if(old==="pastry"&&machine.pastry)
    return t("换下点心，下盘拨入的水果不会变百搭。","Without the tart, nudged fruit won’t turn Wild next spin.");
  // Changing to Re-pin doesn't cancel a loose mark from the last spin.
  if(old==="rivet"&&machine.core==="security"&&machine.rivet!==null){
    const reel=machine.rivet+1;
    return t("换下铆钉，下盘第 "+reel+" 列空白不再多给料。",
      "Without the rivet, a blank on reel "+reel+" won’t give extra scrap next spin.");
  }
}
