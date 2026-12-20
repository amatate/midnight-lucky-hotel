import { hasShape } from "@/persistence/codec-shared";
import { restore, type Book } from "@/chime/journal";
import { parseChimeJournal } from "@/chime/story/journal";
import { parseShelf } from "@/chime/lab/recipes";
import { PREFIX, SUFFIXES } from "./keys";
import { commitTransfer, pending, TransferError, type Change, type Store } from "./transaction";
import { validateCabinets } from "./validateCabinets";
import { validateOriginal } from "./validateOriginal";

export const DEVICE_LIMIT = 16_000_000;
const format = "midnight-lucky-hotel.device";
const archive = "archives.v1";
// New journal fields must be reviewed here before a build can ship.
const stayFields = {
  version:true, revision:true, seed:true, start:true, core:true, collection:true, commands:true,
  rules:false, duets:false, lastPair:false, concert:false, cut:false, post:false
} satisfies { [K in keyof Book]-?: undefined extends Book[K] ? false : true };
const stayKeys = Object.keys(stayFields) as (keyof Book)[];
const stayRequired = stayKeys.filter(k => stayFields[k]);
const groups = {
  stay: ["chime.stay.v1"], story: ["chime.story.v1"], recipes: ["chime.lab.v1"],
  hotel: [archive, "run.v2", "run.v1"], guests: ["guestbook.v1"], earlyStory: ["story.v1"],
  workshop: ["blueprints.v1"], parts: ["discovered-parts-v1"],
  classic: ["classic.v1"], diamond: ["classic.diamond.v1"], wheel: ["classic.wheel.v1"], vault: ["classic.vault.v1"],
  sound: ["audio.v1", "muted"], language: ["language"], flash: ["reduce-flash"], light:["chime.lightweight"],
  coins: ["classic.coins-3d"], lesson: ["classic.tutorial.v1"]
};
export type Group = keyof typeof groups;
type Data = Map<string,string>;
export class BundleError extends Error {
  readonly issue: "invalid"|"local"|"empty"|"size";
  constructor(issue: BundleError["issue"]) { super(issue); this.issue=issue; }
}
function validate(suffix: string, raw: string) {
  switch(suffix) {
    case "chime.stay.v1": {
      const {book} = restore(raw);
      // saveSession checks the exact serialized journal before it writes a turn.
      if (!hasShape(book, stayRequired, stayKeys) ||
          JSON.stringify(book) !== raw) throw new BundleError("invalid");
      break;
    }
    case "chime.story.v1": parseChimeJournal(raw); break;
    case "chime.lab.v1": parseShelf(raw); break;
    case archive: case "run.v1": case "run.v2": case "guestbook.v1": case "story.v1": case "blueprints.v1":
      validateOriginal(suffix,raw); break;
    default: validateCabinets(suffix,raw);
  }
}

function read(storage:Store) {
  const data:Data = new Map();
  if (storage.getItem(pending)!==null) throw new TransferError("rollback");
  for (const key of SUFFIXES) {
    const raw = storage.getItem(PREFIX+key);
    if (raw!==null) data.set(key,raw);
  }
  return data;
}
function validatedLocal(storage:Store) {
  const data=read(storage);
  try { data.forEach((raw,key)=>validate(key,raw)); }
  catch { throw new BundleError("local"); }
  return data;
}
function bound(text:string) {
  if(text.length>DEVICE_LIMIT || new Blob([text]).size>DEVICE_LIMIT) throw new BundleError("size");
}
export function exportDevice(storage:Store=localStorage):string {
  const data=validatedLocal(storage);
  if(!data.size) throw new BundleError("empty");
  const text=JSON.stringify({format,version:1,records:[...data]});
  bound(text);
  return text;
}
function decode(text:string):Data {
  bound(text);
  try {
    const file:unknown=JSON.parse(text);
    if(!hasShape(file,["format","version","records"]) || file.format!==format || file.version!==1 ||
       !Array.isArray(file.records) || !file.records.length || file.records.length>SUFFIXES.length) throw new BundleError("invalid");
    const result:Data=new Map();
    for(const row of file.records) {
      if(!Array.isArray(row) || row.length!==2) throw new BundleError("invalid");
      const [key,raw]=row;
      if(!SUFFIXES.includes(key) || result.has(key) || typeof raw!=="string") throw new BundleError("invalid");
      validate(key,raw);
      result.set(key,raw);
    }
    return result;
  } catch { throw new BundleError("invalid"); }
}

// A library revision is local concurrency metadata, not player progress.
// Changing just the revision should not invite the player to overwrite a save.
function planLibrary(before:Data, incoming:Data) {
  const current=before.get(archive), file=incoming.get(archive);
  if (!file || file===current) return;
  if (!current) {
    const parsed=JSON.parse(file);
    if(!parsed.revision)incoming.set(archive,JSON.stringify({...parsed,revision:1}));
    return;
  }
  const local=JSON.parse(current), next=JSON.parse(file);
  next.revision=local.revision;
  if (JSON.stringify(next)===JSON.stringify(local)) {
    incoming.set(archive,current);
    return;
  }
  next.revision++;
  const raw=JSON.stringify(next);
  try { validateOriginal(archive,raw); } catch { throw new BundleError("local"); }
  incoming.set(archive,raw);
}

function summary(id:Group, data:Data, english:boolean):string {
  const key=groups[id].find(k=>data.has(k));
  if(!key)return english?"None":"无";
  const value=data.get(key)!;
  switch(id) {
    case "stay":{
      const b=JSON.parse(value);
      return (english?"Seed ":"种子 ")+b.seed+" · "+b.collection.length+(english?" keys":" 张卡")+" · #"+b.revision;
    }
    case "hotel":return key===archive ? JSON.parse(value).runs.length+(english?" records":" 局") : (english?"Old checkpoint":"旧检查点");
    case "classic": case "diamond": case "wheel": case "vault":{
      const m=JSON.parse(value);
      return m.spins+(english?" spins · ":" 转 · ")+m.credits+(english?" credits":" 筹码")+(m.pending?(english?" · pending":" · 待结算"):"");
    }
    case "story":return JSON.parse(value).completed.length+(english?" scenes":" 场");
    case "recipes":return parseShelf(value).length+(english?" recipes":" 张配方");
    case "language":return value==="zh"?"中文":"English";
    case "light":case "flash":case "coins":return value==="1"?(english?"On":"开"):(english?"Off":"关");
    default:return english?"Saved":"已记录";
  }
}
type Row={id:Group;current:string;file:string;status:"add"|"replace"|"keep"|"shadowed"};
export interface DevicePlan {
  rows:readonly Row[];
  apply:(selected:readonly Group[])=>void;
}

export function previewDevice(text:string,english=false,storage:Store=localStorage):DevicePlan {
  const incoming=decode(text), before=validatedLocal(storage);
  planLibrary(before,incoming);
  // readAudioSettings prioritizes the legacy mute flag. Mirror the source's
  // effective mute when an old target has a flag but the file has only audio.
  if(incoming.has("audio.v1") && !incoming.has("muted") && before.has("muted")) {
    incoming.set("muted",JSON.parse(incoming.get("audio.v1")!).muted?"1":"0");
  }
  const changes=new Map<Group,Change[]>();
  const rows:Row[]=[];
  for(const id of Object.keys(groups) as Group[]) {
    const keys=groups[id];
    if(!keys.some(k=>incoming.has(k)||before.has(k)))continue;
    const shadowed=id==="hotel"&&!incoming.has(archive) &&
      (before.has(archive) && (incoming.has("run.v2")||incoming.has("run.v1")) ||
       before.has("run.v2") && !incoming.has("run.v2") && incoming.has("run.v1"));
    const diff:Change[]=[];
    for(const key of keys){
      const after=incoming.get(key);
      if(after!==undefined && after!==before.get(key))
        diff.push({key:PREFIX+key,before:before.get(key)??null,after});
    }
    if(!shadowed&&diff.length)changes.set(id,diff);
    rows.push({id,current:summary(id,before,english),file:summary(id,incoming,english),
      status:shadowed?"shadowed":!diff.length?"keep":keys.some(k=>before.has(k))?"replace":"add"});
  }
  return {rows,apply(selected){
    if(!selected.length||selected.some(id=>!changes.has(id))) throw new TransferError("invalid");
    const current=read(storage);
    if(SUFFIXES.some(k=>current.get(k)!==before.get(k))) throw new TransferError("stale");
    commitTransfer(storage,selected.flatMap(id=>changes.get(id)!));
  }};
}
