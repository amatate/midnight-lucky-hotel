import { afterEach, expect, it, vi } from "vitest";
import { CHIME_SAVE, dispatch, openStay, readSession, restore, saveSession, type Session } from "@/chime/journal";
import { CORES, type Command } from "@/chime/campaign";
import { makeRescueBackup, previewBackup } from "@/chime/backup/backup";
import { duoState } from "@/chime/duo/duo";

function disk(raw:string|null=null) {
  const data=new Map<string,string>();
  if(raw!==null)data.set(CHIME_SAVE,raw);
  const storage={
    data,
    getItem:vi.fn((key:string)=>data.get(key)??null),
    setItem:vi.fn((key:string,value:string)=>{data.set(key,value)}),
    removeItem:vi.fn((key:string)=>{data.delete(key)})
  };
  vi.stubGlobal("localStorage",storage);
  return storage;
}
afterEach(()=>vi.unstubAllGlobals());

const pull={type:"pull"} as const;
const keep={type:"collect",action:"keep"} as const;
function failReadback(storage:ReturnType<typeof disk>){
  storage.setItem.mockImplementationOnce((key,value)=>{
    storage.data.set(key,value);
    storage.getItem.mockImplementationOnce(()=>{throw new Error("unreadable")});
  });
}
const first=[pull,keep,pull,keep,pull,keep] as const;
const pass={type:"install",part:null} as const;
const paid=[...first,pass,...first,{type:"pay",index:1}] as const;
function play(s:Session,commands:readonly Command[]) {
  for(const cmd of commands) {
    const next=dispatch(s,cmd);
    expect(next).not.toBe(s);
    s=next;
  }
  return s;
}

it("accepts reordered V1 keys without changing the disk token, and still checks actual paid tickets",()=>{
  const v1={...openStay(4,"kitchen").book,rules:undefined};
  const paidRoom=play(restore(JSON.stringify(v1)),paid);
  const raw=JSON.stringify(paidRoom.book,(_key,value)=>value && typeof value==="object" && !Array.isArray(value)?
    Object.fromEntries(Object.entries(value).reverse()):value,2);
  const storage=disk(raw);
  const before=readSession()!;
  expect(before.stay).toEqual(paidRoom.stay);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.data.get(CHIME_SAVE)).toBe(raw);
  const next=dispatch(before,{type:"next"});
  saveSession(next,before);
  const pending=dispatch(next,pull);
  saveSession(pending,next);
  expect(readSession()).toEqual(pending);
  expect(readSession()!.stay.rules).toBe(9);
  const tampered=JSON.parse(raw);
  tampered.collection[0].spin.action=1;
  expect(()=>restore(JSON.stringify(tampered))).toThrow();
});

it("recognizes the same session's new bytes, but not a different writer's formatting change",()=>{
  const storage=disk(JSON.stringify(openStay(6,"chapel").book,null,2));
  const loaded=readSession()!;
  saveSession(loaded,loaded);
  const next=dispatch(loaded,pull);
  saveSession(next,loaded);
  expect(readSession()).toEqual(next);
  const changed=JSON.stringify(next.book,null,1);
  storage.data.set(CHIME_SAVE,changed);
  expect(()=>saveSession(dispatch(next,keep),next)).toThrow("another tab");
  expect(storage.data.get(CHIME_SAVE)).toBe(changed);
  expect(storage.setItem).toHaveBeenCalledTimes(2);
});

it("does not clobber a writer that intervenes during the initial check",()=>{
  const s=openStay(42,"repair"),raw=JSON.stringify(s.book);
  const other=JSON.stringify(openStay(7,"security").book);
  const storage=disk(raw);
  storage.getItem.mockImplementationOnce(key=>{
    storage.data.set(key,other);
    return raw;
  });
  expect(()=>saveSession(dispatch(s,pull),s)).toThrow("another tab");
  expect(storage.data.get(CHIME_SAVE)).toBe(other);
  expect(storage.setItem).not.toHaveBeenCalled();
});

it("never acknowledges or rolls back a lost write; the uncommitted spin can still be exported",()=>{
  const s=openStay(42,"repair"),pending=dispatch(s,pull);
  const other=JSON.stringify(openStay(8,"chapel").book);
  const storage=disk(JSON.stringify(s.book));
  storage.setItem.mockImplementationOnce(key=>{storage.data.set(key,other)});
  expect(()=>saveSession(pending,s)).toThrow("another tab");
  const recovery=JSON.parse(makeRescueBackup(pending).text);
  expect(restore(JSON.stringify(recovery.stay))).toEqual(pending);
  expect(storage.data.get(CHIME_SAVE)).toBe(other);
  expect(storage.setItem).toHaveBeenCalledOnce();
});

it("confirms a failed read-back only for this exact commit, without writing it twice",()=>{
  const raw=JSON.stringify(openStay(1,"repair").book,null,2);
  const storage=disk(raw),before=readSession()!;
  const pending=dispatch(before,pull);
  failReadback(storage);
  expect(()=>saveSession(pending,before)).toThrow("unreadable");
  storage.getItem.mockImplementationOnce(()=>{throw new Error("unreadable")});
  expect(()=>saveSession(pending,before)).toThrow("unreadable");
  expect(()=>saveSession(dispatch(before,pull),before)).toThrow("another tab");
  expect(()=>saveSession(pending,restore(raw))).toThrow("another tab");
  expect(()=>saveSession(readSession()!,before)).toThrow("another tab");
  saveSession(pending,before);
  expect(storage.setItem).toHaveBeenCalledOnce();
  const banked=dispatch(pending,keep);
  saveSession(banked,pending);
  expect(readSession()).toEqual(banked);
});

it("handles repeated read-back failures, auto-collection and continued play from the first save",()=>{
  const storage=disk(),pending=dispatch(openStay(1,"repair"),pull);
  failReadback(storage);
  expect(()=>saveSession(pending,null)).toThrow("unreadable");
  const second=dispatch(dispatch(pending,{type:"collect",action:2}),pull);
  failReadback(storage);
  expect(()=>saveSession(second,null)).toThrow("unreadable");
  const next=dispatch(second,keep);
  saveSession(next,null);
  expect(readSession()).toEqual(next);
  expect(next.stay.spins).toHaveLength(2);
  expect(storage.setItem).toHaveBeenCalledTimes(3);
});

it("never inherits permission to overwrite a conflicting branch after an uncertain write",()=>{
  const pull1=dispatch(openStay(1,"repair"),pull);
  const storage=disk(JSON.stringify(pull1.book));
  const mine=dispatch(pull1,keep),other=dispatch(pull1,{type:"collect",action:2});
  const raw=JSON.stringify(other.book);
  failReadback(storage);
  expect(()=>saveSession(mine,pull1)).toThrow("unreadable");
  const later=dispatch(dispatch(mine,pull),keep);
  storage.getItem.mockImplementationOnce(key=>{
    const original=storage.data.get(key)!;
    storage.data.set(key,raw);
    return original;
  });
  expect(()=>saveSession(later,pull1)).toThrow("another tab");
  expect(()=>saveSession(mine,pull1)).toThrow("another tab");
  expect(storage.data.get(CHIME_SAVE)).toBe(raw);
  expect(storage.setItem).toHaveBeenCalledOnce();
});

it("does not claim equal bytes after a failed setItem",()=>{
  const storage=disk(),pending=dispatch(openStay(1,"repair"),pull);
  storage.setItem.mockImplementationOnce(()=>{throw new Error("quota")});
  expect(()=>saveSession(pending,null)).toThrow("quota");
  storage.data.set(CHIME_SAVE,JSON.stringify(pending.book));
  expect(()=>saveSession(pending,null)).toThrow("another tab");
  expect(storage.setItem).toHaveBeenCalledOnce();
});

it.each([9,10])("keeps a full c%i log playable by condensing adjacent only-core edits at the cap",rules=>{
  const base=openStay(4,"kitchen").book;
  const edits=(n:number):Command[]=>Array.from({length:n},(_,i)=>({type:"core",core:CORES[i%4]!}));
  const commands:Command[]=[...edits(5999),{type:"core",core:"kitchen"},...paid,{type:"next"},
    ...edits(5981),{type:"flip"},{type:"core",core:"repair"},{type:"core",core:"security"},{type:"flip"}];
  expect(commands).toHaveLength(12000);
  const raw=JSON.stringify({...base,rules:rules===9?undefined:rules,revision:12001,commands,
    collection:play(restore(JSON.stringify({...base,rules})),paid).book.collection});
  const storage=disk(raw);
  const before=readSession()!;
  expect(before.book.commands.length).toBe(12000);
  const pending=dispatch(before,pull);
  expect(pending.book.commands).toEqual([{type:"core",core:"kitchen"},...paid,{type:"next"},
    {type:"core",core:"kitchen"},{type:"flip"},{type:"core",core:"security"},{type:"flip"},pull]);
  expect(pending.book.revision).toBe(12002);
  expect(duoState(pending)).toEqual(duoState(before));
  expect(storage.data.get(CHIME_SAVE)).toBe(raw);
  saveSession(pending,before);
  expect(readSession()).toEqual(pending);
  const rescue=makeRescueBackup(pending);
  const other=disk();
  previewBackup(rescue.text,other).apply();
  expect(readSession()).toEqual(pending);
  expect(()=>restore(JSON.stringify({...base,commands:[...commands,pull],revision:12002}))).toThrow();
});
