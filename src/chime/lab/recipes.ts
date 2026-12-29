import { BASE_REELS } from "@/content/base-machine";
import { CORES } from "../campaign";
import { MAX_STOPS, MIN_STOPS } from "../tuning";
import { PARTS, isRivetMode } from "../types";
import type { Setup } from "./trial";

export const STORAGE_LAB="midnight-lucky-hotel.chime.lab.v1";
export const CAPACITY=12;
export const TEXT_LIMIT=4096;
export interface Recipe {
  format:"chime-machine";
  version:1;
  name:string;
  run:Setup;
}

function requireValid(ok: unknown): asserts ok {
  if (!ok) throw new Error("Invalid or newer machine recipe");
}

function fields(data:unknown, allowed:string[]):asserts data is Record<string,unknown> {
  requireValid(data && typeof data==="object" && !Array.isArray(data)
    && Object.keys(data).every(key=>allowed.includes(key)));
}

const bounded=(v:unknown,max:number):v is number=>typeof v==="number" && Number.isSafeInteger(v) && v>=0 && v<=max;
const symbols=["cherry","lemon","seven","bell","blank","wild"];
function unique(v:unknown,values:readonly string[],max:number) {
  return Array.isArray(v) && v.length<=max && v.every(id=>values.includes(id)) && new Set(v).size===v.length;
}

function check(recipe:unknown):asserts recipe is Recipe {
  fields(recipe,["format","version","name","run"]);
  requireValid(recipe.format==="chime-machine" && recipe.version===1 && typeof recipe.name==="string"
    && recipe.name.length>0 && recipe.name.length<=28 && recipe.name===recipe.name.trim()
    && !/[\u0000-\u001f\u007f]/u.test(recipe.name));
  const setup=recipe.run;
  fields(setup,["machine","seed","gear","index"]);
  requireValid(bounded(setup.seed,0xffffffff) && typeof setup.gear==="boolean" &&
    bounded(setup.index,2) && (setup.index!==0 || setup.gear));
  const m=setup.machine;
  fields(m,["core","reels","parts","fruit","scrap","omen","silver","sugar","warmth",
    "hymn","pastry","rivet","rivetMode","rooted","meal","paint","used"]);
  requireValid(!("rivetMode" in m)||isRivetMode(m.rivetMode));
  requireValid(m.paint===undefined||m.paint==="coat"||m.paint==="dab");
  requireValid(CORES.some(c=>c===m.core) && unique(m.parts,PARTS,4) &&
    unique(m.used,["repair","infection","twins","lacquer","echo","supper"],6));
  requireValid(Array.isArray(m.reels) && m.reels.length===3 && m.reels.every(col=>
    Array.isArray(col) && col.length>=MIN_STOPS && col.length<=MAX_STOPS && col.every(sym=>symbols.includes(sym))));
  requireValid(bounded(m.fruit,2) && bounded(m.scrap,1) && bounded(m.omen,2) &&
    bounded(m.silver,2) && bounded(m.sugar,2) && (m.rivet===null || bounded(m.rivet,2)) &&
    typeof m.warmth==="boolean" && typeof m.hymn==="boolean" && typeof m.pastry==="boolean" &&
    (m.rooted===undefined || typeof m.rooted==="boolean") && (m.meal==="fruit"||m.meal==="other"));
  // The bench cannot duplicate blanks or wilds. Even after resetting a strip
  // every extra Wild must still be accounted for by a spent weld.
  const count=(list:readonly string[],id:string)=>list.filter(s=>s===id).length;
  let welds=0;
  for(const [i,strip] of m.reels.entries()){
    const base=BASE_REELS[i]!;
    requireValid(count(strip,"blank")<=count(base,"blank"));
    welds+=Math.max(0,count(strip,"wild")-count(base,"wild"));
  }
  requireValid(welds<=m.silver && Array.isArray(m.used) && (!m.used.length || setup.index!==0));
}

export function makeRecipe(name:string, run:Setup):Recipe {
  const recipe={format:"chime-machine",version:1,name:name.trim(),run:structuredClone(run)};
  check(recipe);
  return recipe;
}

export function parseRecipe(text:string):Recipe {
  requireValid(text.length<=TEXT_LIMIT);
  const recipe:unknown=JSON.parse(text);
  check(recipe);
  return recipe;
}

export function parseShelf(raw:string|null):readonly Recipe[] {
  if (raw===null) return [];
  requireValid(raw.length<=CAPACITY*TEXT_LIMIT);
  const data:unknown=JSON.parse(raw);
  fields(data,["version","recipes"]);
  const list=data.recipes;
  requireValid(data.version===1 && Array.isArray(list) && list.length<=CAPACITY);
  for (const recipe of list) check(recipe);
  requireValid(new Set(list.map(r=>r.name)).size===list.length);
  return list;
}

export function readShelf() {
  const raw=localStorage.getItem(STORAGE_LAB);
  return {raw,recipes:parseShelf(raw)};
}

/** Refuse stale writers and malformed shelves, including unknown future formats. */
export function writeShelf(prior:string|null, recipes:readonly Recipe[]) {
  parseShelf(prior);
  const raw=JSON.stringify({version:1,recipes});
  const checked=parseShelf(raw);
  if (localStorage.getItem(STORAGE_LAB)!==prior) throw new Error("Stale recipe shelf");
  localStorage.setItem(STORAGE_LAB,raw);
  return {raw,recipes:checked};
}
