/** @jsxImportSource react */
import type { Stay } from "../campaign";
import { partWarning, title, type T } from "../copy";
import type { Rules } from "../score";
import type { Core, Machine, Part } from "../types";
import { paintName } from "./PaintSelector";
import { rivetName } from "./RivetSelector";
import "./build-links.css";

type Device = Core | Part;
type Link = { pair: readonly [Device, Part]; tip: string };

// Read the full proposed machine, not the inventory or the last fitted slot.
// The first match should be the most specific move the guest can try.
function links(m: Machine, rules: Rules, t: T) {
  const active = new Set<Device>([m.core, ...m.parts.filter(p => !partWarning(m,p,t))]);
  const matches: Link[] = [];
  function add(a: Device, b: Part, zh: string, en: string) {
    if (active.has(a) && active.has(b)) matches.push({pair:[a,b], tip:t(zh,en)});
  }
  const pin = rules === 10 && m.rivetMode === "pin";
  add("sugar","pastry","第三次回收开罐，下一盘拨入水果变百搭。","On the third salvage, save a nudge to turn fruit Wild next spin.");
  if (m.paint === "dab")
    add("lacquer","echo","拨入水果补出新铃线，让复调针加分。","Nudge in fruit to finish a new bell line for Second voice.");
  if (pin)
    add("rivet","echo","看准顶格再拨，回钉补出新线就能加分。","Nudge a top tile that can fill a blank for a new line.");
  add("watchmaker","echo","留一处空白回收，补铃凑出新线。","Salvage with a blank where a bell would make a new line.");
  add("infection","echo","让柠檬传到缺一颗的邻线。","Spread a lemon onto a neighboring line that needs one more.");
  add("hymn","echo","中铃线后，下盘找能靠 7 变百搭补出的新线。","After a bell line, look for a 7 that can turn Wild to finish a new line.");
  add("pastry","echo","开罐后，下一盘拨入水果变百搭，补出新线。","After a jar opens, nudge fruit in next spin to make a new line with a Wild.");
  add("repair","echo","拨入铃铛，试着用临时百搭补出新线。","Nudge in a bell where a temporary Wild can make a new line.");
  if (matches.some(({pair})=>pair[1]==="echo"))
    add("echo","curtain","保住原线，改图案再补一条。","Keep one line intact and make a second by changing a symbol.");

  if (m.parts.indexOf("twins") < m.parts.indexOf("pastry"))
    add("twins","pastry","用双生枝加速开桶，下一盘拨入水果变百搭。","Use Twin stem to open the vat sooner. Nudge fruit in next spin for a Wild.");
  if (m.meal === "fruit") {
    add("twins","supper","首条水果线争取留樱桃，攒两格果酱还拿餐车奖。","Keep cherries as your first fruit line for two jam marks and a cart bonus.");
    add("kitchen","supper","首条水果线既攒果酱，又拿餐车奖。","Your first fruit line earns jam and a cart bonus.");
  } else {
    add("repair","supper","首条非水果线瞄准铃铛，触发维修和餐车。","Aim for bells on your first non-fruit line to trigger both.");
    add("hymn","supper","先中铃线拿餐车奖，下盘让 7 变百搭。","Lead with a bell line for the cart, then turn a 7 Wild next spin.");
  }
  add("repair","hymn","中铃线触发维修，下盘再找 7 变百搭。","Hit a bell line for Repair. Look for a 7 to turn Wild next spin.");
  if (m.paint !== "dab")
    add("repair","lacquer","先把水果线中间涂成铃，后几盘再凑铃线。","Paint the middle fruit on a line, then aim for bells on later spins.");
  if (rules===9) add("kitchen","twins","每回合首次中樱桃线攒两格果酱。","The first cherry line each round adds two jam marks.");
  else add("kitchen","twins","樱桃线别拨，每回合首次攒两格果酱。","Keep a cherry line untouched for two jam marks once per round.");
  add("kitchen","pastry","让厨房开桶，下一盘拨入水果变百搭。","Open the vat with Kitchen. Nudge fruit in next spin for a Wild.");
  if (m.rooted) add("kitchen","infection","这房已扎根，再中柠檬线还能攒果酱、临时传染。","Already rooted. Lemon wins still earn jam and can spread for one spin.");
  else add("kitchen","infection","三颗真柠檬连线别拨，攒果酱还有机会永久传染。","Keep three real lemons in line for jam and a chance to spread for good.");
  add("security","sugar","拨齿凑够两份料，回收就攒糖。","Nudge for a second scrap. Each salvage adds sugar.");
  add("security","watchmaker","拨齿凑够两份料，回收时把空白补成铃。","Nudge for a second scrap to patch a blank with a bell.");
  if (pin) add("security","rivet","拨走的顶格若能补出新线，就会填进空白。","Nudge out a top tile that makes a new line in a blank.");
  else add("security","rivet","拨齿没中基础线，下盘留意同列空白，能多拆一份料。","After a nudge misses, look for a blank in that reel next spin for extra scrap.");
  add("chapel","warmth","空盘别拨，既蓄钟声又留余温。","Hold a miss to charge the bell and store warmth.");
  add("chapel","hymn","蓄满时先中铃线，下盘见 7 既能敲钟又能变百搭。","Hit bells at full charge. A 7 next spin can ring and turn Wild.");
  return matches;
}

export function buildLink(m: Machine, rules: Rules, t: T, focus?: Part) {
  const link = links(m,rules,t).find(({pair}) => !focus || pair.includes(focus));
  if (!link) return;
  const names = link.pair.map(id => {
    const label = title(t,id);
    if (id === "lacquer") return label+" · "+paintName(m.paint??"coat",t);
    if (id === "rivet") return label+" · "+rivetName(rules===10?m.rivetMode??"loose":"loose",t);
    if (id === "supper") return label+" · "+(m.meal==="fruit"?t("水果","Fruit"):t("铃、7、百搭","Bell, 7, Wild"));
    return label;
  });
  return {name:names.join(" × "), tip:link.tip, corePair:link.pair[0]===m.core};
}

export function LinkCue({link,preview,t}:{link:NonNullable<ReturnType<typeof buildLink>>;preview?:boolean;t:T}) {
  return <p className="cl-next cb-link">
    <b>{preview && t("装好后 · ","Try this · ")}{link.name}</b>{" "}{link.tip}
  </p>;
}

// A meter or symbol change can be a real hit even at zero. Do not attribute
// the ticket payout or a causal chain to devices that simply fired together.
export function roomLink(s: Pick<Stay,"spins"|"rules">, t: T) {
  for (const spin of s.spins) {
    const hits = new Set(spin.effects.map(e => e.source));
    const link = links(spin.before,s.rules,t).find(({pair}) => pair.every(id => hits.has(id)));
    if (link) return {ordinal:spin.ordinal,name:link.pair.map(id=>title(t,id)).join(" × ")};
  }
}
