/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { downloadText } from "@/app/download-text";
import { inspectChime, makeBackup, planRecovery, previewBackup } from "@/chime/backup/backup";
import { ChimeBackup } from "@/chime/backup/ChimeBackup";
import { CHIME_SAVE, dispatch, openStay, restore } from "@/chime/journal";
import { STORAGE_LAB } from "@/chime/lab/recipes";
import { CHIME_STORY_KEY } from "@/chime/story/journal";
import { pending, recoverTransfer } from "@/transfer/transaction";

vi.mock("@/app/download-text",()=>({downloadText:vi.fn()}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks();});
const damaged="  {broken 🌘\n";
const lab=JSON.stringify({version:1,recipes:[]});
function device(seed:number) {
  const stay=dispatch(openStay(seed,"chapel"),{type:"pull"});
  const map=new Map([
    [CHIME_SAVE,JSON.stringify(stay.book)],
    [CHIME_STORY_KEY,JSON.stringify({version:1,step:seed,completed:[],choices:{},positions:{},bookmark:null})],
    [STORAGE_LAB,lab],
    ["unrelated","keep me"]
  ]);
  return {map,getItem:(key:string)=>map.get(key)??null,
    setItem:vi.fn((k:string,v:string)=>{map.set(k,v);}),removeItem:vi.fn((k:string)=>{map.delete(k);})};
}

it("separates exact raw bytes from an importable partial copy and rejects untrusted input",()=>{
  const store=device(3);
  store.map.set(STORAGE_LAB,damaged);
  const local=inspectChime(store);
  expect(local.unreadable).toEqual(["lab"]);
  expect(JSON.parse(local.raw).records.lab).toEqual(damaged);
  expect(local.raw).not.toContain("keep me");
  expect(()=>planRecovery(local.raw,store)).toThrow("invalid");
  const copy=local.portable();
  expect(JSON.parse(copy).lab).toBeNull();
  expect(()=>previewBackup(copy,device(1))).not.toThrow();
  const bad=JSON.stringify({...JSON.parse(copy),lab:{version:99}});
  expect(()=>planRecovery(bad,store)).toThrow("invalid");
  expect(store.setItem).not.toHaveBeenCalled();
});

it("requires a selection and prior copy; keeps broken and healthy siblings byte-for-byte",()=>{
  const store=device(2);
  store.map.set(STORAGE_LAB,damaged);
  const story=store.map.get(CHIME_STORY_KEY);
  const plan=planRecovery(makeBackup(device(1)),store);
  expect(()=>plan.apply([],true)).toThrow("invalid");
  expect(()=>plan.apply(["stay"],false)).toThrow("local");
  expect(()=>plan.apply(["lab"],false)).toThrow("local");
  expect(()=>plan.apply(["story","story"],true)).toThrow("invalid");
  expect(store.setItem).not.toHaveBeenCalled();
  plan.apply(["stay"],true);
  expect(restore(store.map.get(CHIME_SAVE)!).stay.seed).toBe(1);
  expect(store.map.get(CHIME_STORY_KEY)).toBe(story);
  expect(store.map.get(STORAGE_LAB)).toBe(damaged);
  expect(store.map.get("unrelated")).toBe("keep me");
  expect(store.map.has(pending)).toBe(false);
  expect(()=>plan.apply(["lab"],true)).toThrow("stale");
});

it("preserves foreign changes both before commit and during a journaled replacement",()=>{
  const text=makeBackup(device(1));
  const store=device(2);
  store.map.set(CHIME_SAVE,damaged);
  const plan=planRecovery(text,store);
  store.map.set(CHIME_STORY_KEY,"newer");
  expect(()=>plan.apply(["stay"],true)).toThrow("stale");
  expect(store.setItem).not.toHaveBeenCalled();
  const current=planRecovery(text,store);
  store.setItem.mockImplementation((key,value)=>{store.map.set(key,key===CHIME_SAVE?"other tab":value);});
  expect(()=>current.apply(["stay"],true)).toThrow("stale");
  expect(store.map.get(CHIME_SAVE)).toBe("other tab");
  expect(store.map.get(CHIME_STORY_KEY)).toBe("newer");
  expect(store.map.has(pending)).toBe(false);
});

it("rolls back a failed second write and recovers interrupted rollback on boot",()=>{
  const store=device(2), text=makeBackup(device(1));
  store.map.set(CHIME_SAVE,damaged);
  const original=new Map(store.map);
  const save=(key:string,value:string)=>{store.map.set(key,value);};
  // Story has no net size increase and is written first.
  store.setItem.mockImplementation((key,value)=>{
    if(key===CHIME_SAVE)throw Error("quota");
    save(key,value);
  });
  expect(()=>planRecovery(text,store).apply(["story","stay"],true)).toThrow("storage");
  expect(store.map).toEqual(original);
  store.setItem.mockImplementation((key,value)=>{
    if(key===CHIME_SAVE||key===CHIME_STORY_KEY&&value===original.get(key))throw Error("interrupted");
    save(key,value);
  });
  expect(()=>planRecovery(text,store).apply(["story","stay"],true)).toThrow("partial");
  expect(store.map.has(pending)).toBe(true);
  expect(()=>planRecovery(text,store)).toThrow("partial");
  store.setItem.mockImplementation(save);
  recoverTransfer(store);
  expect(store.map).toEqual(original);
});

it("repairs only the selected recipe shelf after exporting and acknowledging its original",async()=>{
  const store=device(2),text=makeBackup(device(1)),done=vi.fn();
  store.map.delete(CHIME_STORY_KEY);
  const original=new Map(store.map);
  store.map.set(STORAGE_LAB,damaged);
  vi.stubGlobal("localStorage",store);
  render(<ChimeBackup english onRestored={done}/>);
  const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
  click("Export readable data");
  expect(JSON.parse(vi.mocked(downloadText).mock.calls[0]![1]).lab).toBeNull();
  fireEvent.change(screen.getByLabelText("Choose Chime backup"),{target:{files:[{size:text.length,text:async()=>text}]}});
  fireEvent.click(await screen.findByRole("checkbox",{name:"Recipes"}));
  expect(screen.getByRole("checkbox",{name:"Story"})).not.toBeChecked();
  const acknowledge=screen.getByRole("checkbox",{name:"I saved a separate copy"});
  expect(acknowledge).toBeDisabled();
  click("Export raw copy");
  expect(JSON.parse(vi.mocked(downloadText).mock.calls[1]![1]).records.lab).toBe(damaged);
  expect(store.setItem).not.toHaveBeenCalled();
  expect(screen.getByRole("button",{name:"Confirm restore · 1"})).toBeDisabled();
  fireEvent.click(acknowledge);
  click("Confirm restore · 1");
  expect(done).toHaveBeenCalledOnce();
  expect(store.map).toEqual(original);
});
