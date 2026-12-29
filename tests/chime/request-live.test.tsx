import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { openStay, readSession } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";
import { k, play, pull } from "./royal-route";
import { resume } from "./resume-screen";

const lang=getLanguage();
afterEach(()=>{
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setLanguage(lang,false);
});
const ready=()=>play(openStay(6,"repair"),0);
const ask=(request:0|1|2)=>({type:"pull",request} as const);
const keep={type:"collect",action:k} as const;
const key=(name:string|RegExp)=>screen.getByRole("button",{name});
const tap=(name:string|RegExp)=>fireEvent.click(key(name));
const frame=()=>act(()=>{vi.advanceTimersByTime(200)});
const outline=()=>document.querySelector('[data-request="ask"]');

it("keeps a draft off the journal and never charges for switching, deselecting or cancelling it",()=>{
  const session=ready(),writes=resume(session);
  tap(/点单 · 左列/);
  expect(outline()?.querySelectorAll("[data-cell]")).toHaveLength(3);
  expect(outline()?.querySelector('[data-cell="0-0"]')).toBeTruthy();
  tap(/点单 · 中列/);
  expect(key(/点单 · 左列/)).toHaveAttribute("aria-pressed","false");
  expect(key("拉动一转")).toHaveAccessibleDescription(/1 张券.*装后.*水果线.*6/);
  tap(/点单 · 中列/);
  expect(outline()).toBeNull();
  tap(/点单 · 右列/);
  tap(/撤单/);
  expect(writes).toHaveLength(0);
  expect(outline()).toBeNull();
  tap("拉动一转");
  expect(readSession()).toEqual(play(session,pull));
  frame();frame();
  expect(readSession()).toEqual(play(session,k));
  expect(writes).toHaveLength(2);
});

it("banks just one request and marks the exact landing without treating it as a line win",()=>{
  const session=ready(),writes=resume(session);
  tap(/点单 · 左列/);
  tap("拉动一转");
  expect(readSession()).toEqual(play(session,ask(0)));
  frame();frame();
  expect(readSession()).toEqual(play(session,ask(0),keep));
  expect(writes).toHaveLength(2);
  expect(document.querySelector('[data-request="matched"]')).toHaveAttribute("data-cell","0-0");
  expect(document.querySelector(".c-strip")).toHaveTextContent("点单成功 · 加选黄铜漆");
  expect(screen.queryByRole("button",{name:/点单 · 左列/})).toBeNull();
  tap("拉动一转");frame();frame();
  expect(key("试装黄铜漆")).toBeEnabled();
  expect(readSession()).toEqual(play(session,ask(0),keep,k));
});

it.each([0,2] as const)("shows the actual request result after interruption on reel %i, before banking",reel=>{
  const session=play(ready(),ask(reel));
  const writes=resume(session,"en");
  expect(document.querySelector(".c-strip")).toHaveTextContent(reel===0?"Bank to add Brass paint":"No match on that reel");
  expect(writes).toHaveLength(0);
  tap("Bank & spin");
  frame();frame();
  expect(readSession()).toEqual(play(session,{...keep,again:true},keep));
  expect(writes).toHaveLength(2);
  expect(!!screen.queryByRole("button",{name:"Try Brass paint"})).toBe(reel===0);
});
