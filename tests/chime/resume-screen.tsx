import { render } from "@testing-library/react";
import { expect, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, readSession, type Session } from "@/chime/journal";
import { setLanguage } from "@/i18n/language";

export function resume(session:Session,lang:"zh"|"en"="zh"){
  const store=new Map([[CHIME_SAVE,JSON.stringify(session.book)],["midnight-lucky-hotel.reduce-flash","1"]]);
  const writes:string[]=[];
  vi.useFakeTimers();
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>{
      store.set(key,value);
      if(key===CHIME_SAVE)writes.push(value);
    },
    removeItem:(key:string)=>store.delete(key)
  });
  vi.stubGlobal("scrollTo",vi.fn());
  setLanguage(lang,false);
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  expect(readSession()).toEqual(session);
  return writes;
}
