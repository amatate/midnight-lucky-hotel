/**
 * node scripts/chime-save-profile.ts [samples=11]
 * Synthetic, in-process storage only. No browser, files, network or wall-clock
 * gameplay. "Load" reopens persisted data; "save" commits a precomputed step.
 */
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import type { Command } from "../src/chime/campaign.ts";
import type { Session } from "../src/chime/journal.ts";
import type { GameCommand } from "../src/core/commands.ts";
import type { RunArchive } from "../src/persistence/archives.ts";

if (!import.meta.main || typeof window!=="undefined") throw Error("Run directly in Node only");
const trials=Number(process.argv[2]??11);
if(!Number.isSafeInteger(trials)||trials<3||trials>101) throw Error("Expected 3–101 samples");
const data=new Map<string,string>();
const memory={
  getItem:(k:string)=>data.get(k)??null,
  setItem:(k:string,v:string)=>{data.set(k,v);}
};
// Replace before loading any game modules. Never fetch Node's own storage.
Object.defineProperty(globalThis,"localStorage",{value:memory});
const {run,statistics}=await import("./chime-audit.ts"); // also installs the project's TS resolver
const old=await import("../src/persistence/archives.ts");
const {dispatchCommand}=await import("../src/core/run.ts");
const chime=await import("../src/chime/journal.ts");
const machines=await import("../src/classic/machines.ts");
const {machineKey,saveMachine,openMachine}=await import("../src/classic/machine-storage.ts");
const levels=[1,30,100];
const log=(record:object)=>console.log(JSON.stringify(record));
log({runtime:process.version,arch:process.arch,storage:"synthetic Map",hotelRules:old.RULES_VERSION,
  trials,warmups:2,units:"ms, UTF-8 bytes"});

function sample(setup:()=>void, operation:()=>void){
  const times:number[]=[];
  for(let i=-2;i<trials;i++){
    setup();
    const start=performance.now();
    operation();
    if(i>=0) times.push(performance.now()-start);
  }
  times.sort((a,b)=>a-b);
  const q=(fraction:number)=>Number(times[Math.ceil(fraction*times.length)-1]!.toFixed(4));
  return {p50:q(.5),p90:q(.9)};
}

// Each old archive is a real, independent check-in. Keep past runs separate
// while constructing histories, so setup never benchmarks quadratic writes.
const accept={type:"ACCEPT_OUTCOME"} as const;
function hotel(seed:number,finished:boolean){
  data.clear();
  const library=old.startArchivedRun(old.initializeLibrary(),seed,true);
  const s=old.openArchiveSession(old.activeRecord(library)!.snapshot);
  function send(c:GameCommand){
    const before=s.record.snapshot, result=dispatchCommand(before,c);
    assert(result.ok);
    old.recordAction(s,before,c,result);
    assert.equal(s.warning,null);
  }
  send({type:"SELECT_SERVICE",serviceId:s.record.snapshot.serviceCandidates[0]});
  for(let i=1;i<=3;i++){
    send({type:"SPIN"});send({type:"REELS_STOPPED"});
    if(i<3 || finished){ send(accept);send({type:"PRESENTATION_COMPLETE"}); }
  }
  return s;
}
const history:RunArchive[]=[];
const pending=hotel(1,false);
const before=pending.record.snapshot, result=dispatchCommand(before,accept);
assert(result.ok);
for(const n of levels){
  while(history.length<n-1)history.push(hotel(history.length+2,true).record);
  const revision=history.reduce((sum,run)=>sum+run.entries.length+1,pending.library.revision);
  const library={...pending.library,revision,runs:[...history,pending.record]};
  const raw=JSON.stringify(library);
  const reset=()=>memory.setItem(old.ARCHIVE_KEY,raw);
  const load=sample(reset,()=>{assert.equal(old.activeRecord(old.readLibrary())?.id,pending.record.id);});
  const detached=sample(reset,()=>{
    const s={...pending,library};
    old.recordAction(s,before,accept,result);
    assert.equal(s.warning,null);
  });
  // A real page has opened the session and remembers its source. Reset and
  // reopen outside the timer so only persistence of the action is measured.
  let live:ReturnType<typeof old.openArchiveSession>;
  const save=sample(()=>{reset();live=old.openArchiveSession(before);},()=>{
    old.recordAction(live,before,accept,result);
    assert.equal(live.warning,null);
  });
  const reloaded=old.readLibrary();
  assert.equal(reloaded.runs.length,n);
  assert.deepEqual(reloaded.runs.slice(0,-1),history);
  assert.deepEqual(old.activeRecord(reloaded)?.snapshot,result.state);
  assert.match(old.verifyArchive(old.activeRecord(reloaded)!),/^核验通过/);
  log({mode:"original-hotel",runs:n,bytes:Buffer.byteLength(data.get(old.ARCHIVE_KEY)!),load,detached,save});
}

// Pin one real winning command trace across visits, including the same final
// ticket. Re-entry retains the collection, not an ever-growing run archive.
const moves:Command[]=[];
let seed=0;
do {
  assert(++seed<=128,"No full scripted stay found");
  moves.length=0;
}while(run(seed,"kitchen","task",0,statistics(),{observe:(_,c)=>moves.push(c)}).cards.length!==7);
const last=moves.findLastIndex(c=>c.type==="collect");
let previous:Session|undefined;
for(let n=1;n<=100;n++){
  let s=chime.openStay(seed,"kitchen",0,previous?.book);
  for(const [i,c] of moves.entries()){
    const next=chime.dispatch(s,c);
    assert.notEqual(s,next);
    if(i===last && levels.includes(n)){
      assert.equal(s.stay.room,6);
      assert.equal(next.stay.phase,"bill");
      const raw=JSON.stringify(s.book);
      const reset=()=>memory.setItem(chime.CHIME_SAVE,raw);
      const load=sample(reset,()=>{assert.equal(chime.readSession()?.book.revision,s.book.revision);});
      const save=sample(reset,()=>chime.saveSession(next,s));
      assert.deepEqual(chime.readSession(),next);
      log({mode:"chime",visits:n,seed,rules:next.stay.rules,commands:next.book.commands.length,keys:next.book.collection.length,
        bytes:Buffer.byteLength(data.get(chime.CHIME_SAVE)!),load,save});
    }
    s=next;
  }
  previous=s;
}

// Classic has one independent ledger per cabinet, not multiple hotel stays.
for(const id of machines.MACHINE_IDS){
  const key=machineKey(id);
  let state=machines.changeMachineBet(machines.createMachine(id,1),5);
  for(let n=1;n<=100;n++){
    const spin=machines.beginMachineSpin(state,n), settled=machines.settleMachineSpin(spin);
    if(levels.includes(n)){
      const raw=JSON.stringify(spin);
      const reset=()=>memory.setItem(key,raw);
      // Opening a pending classic machine settles it. This is a recovery
      // timing, not a pure decode; repeating the open must not pay twice.
      const recover=sample(reset,()=>{openMachine(id,memory,1);});
      assert.deepEqual(openMachine(id,memory,1).state,settled);
      const save=sample(reset,()=>{saveMachine(id,{state:spin,raw},settled,memory);});
      assert.deepEqual(openMachine(id,memory,1).state,settled);
      log({mode:"classic-"+id,spins:n,ledger:settled.history.length,bytes:Buffer.byteLength(data.get(key)!),recover,save});
    }
    state=settled;
  }
}
