/**
 * node scripts/chime-royal-fixture.ts [all|security|chapel|kitchen] [both|ready|open]
 * Import in an isolated browser profile: Saves → Move to a new device →
 * Preview file → Review → Restore & reload. Resume Chime from reception.
 * ready: pull #9 yourself. open: #9 is already visible and not banked.
 * Generates only device bundles under output/qa. Never uses browser storage.
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Session } from "../src/chime/journal.ts";
import type { Action } from "../src/chime/types.ts";

if(!import.meta.main||typeof window!=="undefined")throw Error("Run directly in Node only");
const cases=[
  {core:"security",seed:28,action:0},
  {core:"chapel",seed:22,action:"chime"},
  {core:"kitchen",seed:106,action:1}
] as const;
const [core="all",stage="both"]=process.argv.slice(2);
if(process.argv.length>4||!["both","ready","open"].includes(stage)||
  core!=="all"&&!cases.some(c=>c.core===core))throw Error("Expected [all|security|chapel|kitchen] [both|ready|open]");

function isolated(){
  const map=new Map<string,string>();
  return { getItem:(key:string)=>map.get(key)??null,
    setItem:(key:string,value:string)=>{map.set(key,value);},removeItem:(key:string)=>{map.delete(key);} };
}
Object.defineProperty(globalThis,"localStorage",{value:isolated()});
const {run,statistics}=await import("./chime-audit.ts");
const {CHIME_SAVE,openStay,dispatch,restore}=await import("../src/chime/journal.ts");
const {allowance,canRing,cleared,deficit,met,roomAt,step,total,royalNotchTrial}=await import("../src/chime/campaign.ts");
const {PREFIX}=await import("../src/transfer/keys.ts");
const {exportDevice,previewDevice}=await import("../src/transfer/bundle.ts");
const dir=new URL("../output/qa/",import.meta.url);
mkdirSync(dir,{recursive:true});

function save(session:Session,label:"ready"|"open"){
  if(stage!=="both"&&stage!==label)return;
  const {stay,book}=session;
  assert(stay.room===6&&stay.spins.length===8&&stay.cards.length===6);
  assert.equal(stay.phase,label==="ready"?"ready":"choose");
  assert.equal(stay.pending!==null,label==="open");
  assert(!stay.gear&&!stay.exchanged&&stay.bag>=100);
  const store=isolated(),check=isolated();
  store.setItem(CHIME_SAVE,JSON.stringify(book));
  store.setItem(PREFIX+"language","en");
  const data=exportDevice(store);
  previewDevice(data,true,check).apply(["stay","language"]);
  assert.deepEqual(restore(check.getItem(CHIME_SAVE)!),session);
  assert.equal(exportDevice(check),data);
  const name="chime-royal-bag-"+book.core+"-"+book.seed+"-"+label+".json";
  const file=new URL(name,dir);
  if(existsSync(file))assert.equal(readFileSync(file,"utf8")===data,true,"Refusing to overwrite a different file: "+name);
  else writeFileSync(file,data,{flag:"wx"});
  console.log("output/qa/"+name);
}

for(const test of cases){
  if(core!=="all"&&core!==test.core)continue;
  let session=openStay(test.seed,test.core);
  const stop=Symbol("Royal #9");
  try{
    run(test.seed,test.core,"task",0,statistics(),{observe(before,command,after){
      const ninth=before.room===6&&before.spins.length===8&&command.type==="pull";
      if(ninth){
        assert.deepEqual(session.stay,before);
        save(session,"ready");
      }
      const next=dispatch(session,command);
      assert.notEqual(next,session);
      session=next;
      if(ninth){
        assert.deepEqual(session.stay,after);
        save(session,"open");
        throw stop;
      }
    }});
    throw Error("Did not reach Royal #9");
  }catch(error){if(error!==stop)throw error;}

  // Price the proposed action only after exporting the unaltered commands.
  // These temporary projections never enter the bundle or a saved stay.
  const draw=session.stay,held=step(draw,{type:"collect",action:"keep"});
  assert(met(held)&&!cleared(held)&&deficit(held)>allowance(held));
  const cost=roomAt(draw).bet;
  const paidGear=royalNotchTrial(draw);
  assert(paidGear);
  const choices:Action[]=[0,1,2];
  if(canRing(paidGear))choices.push("chime");
  const options=choices.map(action=>{
    const bill=step(paidGear,{type:"collect",action});
    assert(bill.phase==="bill"&&!allowance(bill));
    assert.deepEqual(step(draw,{type:"collect",action,royalNotch:true}),cleared(bill)?bill:draw);
    const paid=step(bill,{type:"pay",index:8});
    return {action,win:bill.spins[8]!.payout,total:total(bill),clear:cleared(bill),
      afterFee:paid.phase==="paid"?paid.bag:null};
  });
  assert(options.some(x=>x.action===test.action&&x.clear&&x.total>=roomAt(draw).fee));
  console.log(JSON.stringify({...test,cost,retry:draw.retry,bag:draw.bag,banked:total(draw),stops:draw.pending,
    held:total(held),afterTopUpGap:deficit(held)-allowance(held),options}));
}
