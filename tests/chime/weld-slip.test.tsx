import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { preview, projectTicket, type Command } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, openStay, readSession, type Session } from "@/chime/journal";
import { translateFor } from "@/chime/copy";
import { weldBook } from "@/chime/feedback/weld-trace";
import { compareWeld, seams, weldLine } from "@/chime/feedback/weld";
import { WeldSlip } from "@/chime/feedback/WeldSlip";
import { getLanguage, setLanguage } from "@/i18n/language";
import ChimeScreen from "@/chime/ChimeScreen";
import type { Action } from "@/chime/types";

vi.mock("@/presentation/audio",()=>({
  unlockAudio:()=>true,playSfx:vi.fn(),playLeverDetentTone:vi.fn(),playMechanicalBed:vi.fn(()=>vi.fn())
}));
const language=getLanguage();
afterEach(()=>{cleanup();vi.unstubAllGlobals();setLanguage(language,false)});

const t=translateFor(false);
const keep="keep";
const pull:Command={type:"pull"};
function play(s:Session,...moves:(Action|Command)[]){
  for(const move of moves){
    const list:Command[]=typeof move==="object"?[move]:[pull,{type:"collect",action:move}];
    for(const cmd of list){
      const next=dispatch(s,cmd);
      if(next===s)throw Error(JSON.stringify(cmd));
      s=next;
    }
  }
  return s;
}
function wager(session:Session,action:Action){
  const s=session.stay,book=weldBook(session);
  const ticket=projectTicket(s,action,preview(s,action)).spins.at(-1)!;
  const marks=seams(ticket,book.live);
  return {ticket,marks};
}
it("replaces only Standard #6, not the factory star or the nudge (913004)",()=>{
  const g=play(openStay(913004,"repair"),keep,keep,0,{type:"install",part:"curtain"},0,keep,keep,
    {type:"pay",index:0},{type:"next"},keep,keep,2,{type:"install",part:"supper"},pull);
  const original=structuredClone(g);
  const {ticket,marks}=wager(g,0);
  expect(marks).toEqual([{kind:"old",cell:[1,0],from:{room:0,ordinal:6,index:11,reel:1}}]);
  const {alt,net,rows}=compareWeld(g.stay,ticket,marks[0]!);
  expect([preview(g.stay,keep).payout,alt.payout,ticket.payout,net]).toEqual([0,30,60,30]);
  expect(alt.grid[2][0]).toBe("wild");
  expect(rows).toEqual([{source:"base",delta:18},{source:"curtain",delta:12}]);
  render(<WeldSlip s={g.stay} t={t} ticket={ticket} marks={marks} pending/>);
  expect(screen.getByText("标准房 #6 焊的星")).toBeVisible();
  expect(g).toEqual(original);
});

it("sends no commands for inspection and separates the nudge, the weld and two accessories",()=>{
  const g=play(openStay(1499,"repair",2),keep,keep,keep,{type:"install",part:"echo"},pull);
  const {ticket,marks}=wager(g,0);
  const {alt,net,rows}=compareWeld(g.stay,ticket,marks[0]!);
  expect([preview(g.stay,keep).payout,alt.payout,ticket.payout,net]).toEqual([0,45,120,75]);
  expect(marks).toEqual([{kind:"spot",cell:[0,2]}]);
  expect(rows).toEqual([{source:"recheck",delta:27},{source:"curtain",delta:18},{source:"echo",delta:30}]);
  const data=new Map([[CHIME_SAVE,JSON.stringify(g.book)],["midnight-lucky-hotel.reduce-flash","1"]]);
  const writes:string[]=[];
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>{
      if(key===CHIME_SAVE)writes.push(value);
      data.set(key,value);
    },
    removeItem:(key:string)=>data.delete(key)
  });
  vi.stubGlobal("scrollTo",vi.fn());
  setLanguage("zh",false);
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  const press=(name:string|RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
  const left=screen.getByRole("button",{name:"↑ 左"});
  expect(left).toHaveAttribute("data-bell");
  press("↑ 左");
  expect(document.querySelector('[data-cell="0-2"]')).toHaveAttribute("data-weld","spot");
  expect(document.querySelector(".c-strip")).toHaveTextContent("点焊补↗ · 两窗齐 · 复调针 +30");
  press(/焊星账本/);
  expect(document.querySelector(".ws-baseline")).toHaveTextContent("拨左·不焊 45");
  expect(screen.getByText("焊星净差 +75")).toBeVisible();
  expect(screen.getByText(/拨左 · 预览未收/)).toBeVisible();
  press("关闭");
  press(/复原/);
  expect(document.querySelector("[data-weld]")).toBeNull();
  expect(writes).toEqual([]);
  expect(readSession()).toEqual(g);
  press("↑ 左");
  press("确认拨动");
  expect(writes).toHaveLength(1);
  expect(readSession()!.stay.spins.at(-1)).toEqual(ticket);
});

it("a physical weld can pay zero now without losing its value on the strip",()=>{
  const g=play(openStay(1,"repair"),pull);
  const {ticket,marks}=wager(g,"keep");
  expect(marks[0]?.kind).toBe("fixed");
  const {net,alt}=compareWeld(g.stay,ticket,marks[0]!);
  expect(net).toBe(0);
  expect(alt.machine.silver).toBe(0);
  expect(weldLine(ticket,marks,t)).toContain("焊牢");
  const {container}=render(<WeldSlip s={g.stay} t={translateFor(true)} marks={marks} ticket={ticket}/>);
  expect(container).toHaveTextContent("Same score");
  expect(container.textContent).not.toMatch(/\p{Script=Han}/u);
});
