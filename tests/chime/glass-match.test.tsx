/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { GlassMatch } from "@/chime/lesson/GlassMatch";
import { practiceRounds, practiceSheet, ceiling } from "@/chime/lesson/glass";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import type { Command } from "@/chime/campaign";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio", () => ({
  unlockAudio: () => true, playSfx: vi.fn(), playLeverDetentTone: vi.fn(), playMechanicalBed: vi.fn(() => vi.fn())
}));
const language=getLanguage();
afterEach(()=>{cleanup();vi.unstubAllGlobals();setLanguage(language,false)});
function hit(name:RegExp|string){
  fireEvent.click(screen.getByRole("button",{name}));
}

function day(end:boolean){
  let s=openStay(351,"kitchen");
  function doIt(command:Command){
    const prev=s;
    s=dispatch(s,command);
    if(s===prev)throw Error("fixture rejected: "+command.type);
  }
  const play=(right=false)=>{
    doIt({type:"pull"});
    doIt({type:"collect",action:right?2:"keep"});
  };
  for(let room=0;room<3;room++){
    while(s.stay.phase!=="bill"){
      if(s.stay.phase==="rest")doIt({type:"install",part:null});
      play();
    }
    doIt({type:"pay",index:0});
    doIt({type:"next"});
  }
  doIt({type:"contract"});
  play();play();play(true);
  if(end){doIt({type:"install",part:null});play();play();play();}
  return s;
}

function mount(end:boolean){
  const s=day(end), files=new Map([[CHIME_SAVE,JSON.stringify(s.book)],["midnight-lucky-hotel.reduce-flash","1"]]);
  const writes:string[]=[];
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>files.get(key)??null,
    setItem:(key:string,value:string)=>{if(key===CHIME_SAVE)writes.push(value);files.set(key,value)},
    removeItem:(key:string)=>{files.delete(key)}
  });
  vi.stubGlobal("scrollTo",vi.fn());
  setLanguage("zh",false);
  const view=render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  return {...view,s,writes};
}

it("uses the three actual public stops and has just one way to beat Akane on steady",()=>{
  const fixture=practiceSheet();
  const original=day(false).stay;
  expect(fixture.spins.map(t=>t.stops)).toEqual(original.spins.map(t=>t.stops));
  expect(fixture.spins[0]?.before).toEqual(original.spins[0]?.before);
  const {takes}=practiceRounds(fixture)[0]!;
  expect(takes).toHaveLength(10);
  expect(takes.filter(x=>x.tickets.every(t=>t.payout>=50)).map(x=>x.total)).toEqual([340]);
  const back=vi.fn();
  const {container}=render(<GlassMatch english={false} reduce back={back}/>);
  hit(/↑ 拨左/);
  expect(container).toHaveTextContent("合计 · 你 350 赤音 350");
  hit(/#3 你/);
  hit(/↑ 拨右/);
  expect(screen.getByRole("status")).toHaveTextContent("你 3 : 2 赤音");
  expect(container).toHaveTextContent("合计 · 你 340 赤音 350");
  hit("收起");
  expect(back).toHaveBeenCalledOnce();
});

it("requires deliberate consent to drop a completed task, then locks one actual switch",()=>{
  const {s,writes}=mount(false);
  hit(/改为单次爆发/);
  expect(screen.getByRole("alert")).toHaveTextContent("不能换回");
  hit("保留原题");
  expect(writes).toHaveLength(0);
  expect(readSession()).toEqual(s);
  hit(/改为单次爆发/);
  hit("仍要改题");
  expect(readSession()?.stay).toMatchObject({spins:s.stay.spins,contract:"burst",changed:true});
  expect(screen.getByText("已改题 · 前三盘也算，不能再换。")).toBeInTheDocument();
  expect(writes).toHaveLength(1);
});

it("separates both trial halves, a paper-only rescore and the original bill",()=>{
  const {s,writes}=mount(true);
  const rounds=practiceRounds(s.stay);
  for(const mode of ["burst","steady"] as const){
    const peak=Math.max(...rounds[0]!.takes.flatMap(a=>rounds[1]!.takes.map(b=>{
      const tickets=[...a.tickets,...b.tickets];
      return mode==="steady"?tickets.filter(x=>x.payout>=50).length:Math.max(...tickets.map(x=>x.payout));
    })));
    expect(ceiling(rounds,mode,50)).toBe(peak);
  }
  hit(/翻练习单/);
  const status=screen.getByRole("status");
  expect(status).toHaveTextContent("你 4 : 4 赤音");
  hit(/#6 你/);
  hit("↑ 拨中");
  expect(status).toHaveTextContent("你 5 : 4 赤音");
  hit(/#1 你/);
  hit("↑ 拨左");
  expect(screen.getByRole("button",{name:/#6 你 拨中 60/})).toBeVisible();
  expect(status).toHaveTextContent("你 4 : 4 赤音");
  hit("试比爆发");
  expect(status).toHaveTextContent("你 305 : 305 赤音");
  hit("恢复实战");
  expect(status).toHaveTextContent("你 4 : 4 赤音");
  hit("收起");
  expect(writes).toHaveLength(0);
  expect(readSession()).toEqual(s);
  expect(screen.getByText("675")).toBeVisible();
});
