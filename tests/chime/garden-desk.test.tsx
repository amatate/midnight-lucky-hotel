import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { pair, total, cleared, type Command } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, openStay, readSession, type Session } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio",()=>({
  unlockAudio:()=>true,playSfx:vi.fn(),playLeverDetentTone:vi.fn(),playMechanicalBed:vi.fn(()=>vi.fn())
}));
const language=getLanguage();
afterEach(()=>{
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(language,false);
});
const keep:Command[]=[{type:"pull"},{type:"collect",action:"keep"}];
const round=[...keep,...keep,...keep];
const pass:Command={type:"install",part:null};
const play=(start:Session,...cmds:Command[])=>cmds.reduce((s,c)=>{
  const next=dispatch(s,c);
  if(next===s)throw Error(JSON.stringify(c));
  return next;
},start);
const paid=(repair=true)=>play(repair?openStay(318,"repair"):openStay(15,"chapel"),...round,
  {type:"install",part:repair?"echo":"supper"},...round,{type:"pay",index:0});
function mount(s:Session,english=false){
  const data=new Map([[CHIME_SAVE,JSON.stringify(s.book)],["midnight-lucky-hotel.reduce-flash","1"]]);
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
  setLanguage(english?"en":"zh",false);
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  return writes;
}
const press=(name:string|RegExp)=>fireEvent.click(screen.getByRole("button",{name}));

it("pays off Akane’s invite; try, demo, reset and exit never write a core or a slip",()=>{
  const start=paid();
  const writes=mount(start);
  expect(screen.getByText(/我带了张练习票/)).toBeVisible();
  press(/上楼 ·/);
  expect(writes).toHaveLength(1);
  const entered=play(start,{type:"next"});
  press("小教堂");
  expect(screen.getByText(/缺少能改本盘图案的搭档/)).toBeVisible();
  press(/铅笔赛/);
  expect(screen.getByText(/拨中.*94/)).toBeVisible();
  press("↑ 拨中");
  expect(screen.getByText(/还差机芯/)).toBeVisible();
  press("看解法");
  expect(screen.getByText(/示范.*原盘 12/)).toBeVisible();
  press("再试一次");
  press("原盘");
  expect(screen.getByText(/斜线留齿，蓄钟 1\/2/)).toBeVisible();
  press(/返回选芯/);
  expect(screen.getByRole("button",{name:"小教堂"})).toHaveAttribute("aria-pressed","true");
  press("关闭");
  expect(readSession()).toEqual(entered);
  expect(writes).toHaveLength(1);

  press(/花园房 回合/);
  expect(screen.getByRole("button",{name:"维修间"})).toHaveAttribute("aria-pressed","true");
  press("小教堂");
  press(/装上小教堂/);
  expect(writes).toHaveLength(2);
  const fitted=readSession()!;
  expect(fitted).toEqual(play(entered,{type:"core",core:"chapel"}));
  const end=[...round,pass,...round,pass,...round];
  const a=play(entered,...end), b=play(fitted,...end);
  expect(b.stay.spins.map(x=>x.stops)).toEqual(a.stay.spins.map(x=>x.stops));
  expect([a,b].map(s=>[s.stay.spins[0]!.payout,pair(s.stay.spins[0]!),total(s.stay),cleared(s.stay)]))
    .toEqual([[12,false,310,false],[12,true,248,true]]);
});

it("keeps a real turn of the dial while an English try-on is discarded",()=>{
  const entered=play(paid(),{type:"next"});
  const writes=mount(entered,true);
  press(/Garden Round/);
  press("Security");
  press(/Turn before spinning/);
  press(/pencil match/);
  press("Show me");
  expect(screen.getByText(/Demo · Middle/)).toBeVisible();
  press(/Back to cores/);
  press("Close");
  expect(writes).toHaveLength(1);
  expect(readSession()).toEqual(play(entered,{type:"flip"}));
});

it("stamps the actual first part event in the ledger and gives Akane the same slip",()=>{
  const entered=play(paid(false),{type:"next"});
  const s=play(entered,...round);
  mount(s);
  expect(screen.getByText(/#1，夜班餐车独自点亮了机件灯/)).toBeVisible();
  press(/菜单/);
  press(/本房小票/);
  expect(screen.getByText(/夜班餐车 · 首次触发，独自点亮机件灯/)).toBeVisible();
  expect(readSession()).toEqual(s);
});

it("rebooking from a refitted Garden restores the entry core, not the trial or the last core",()=>{
  const failed=play(openStay(2,"kitchen"),...round,{type:"install",part:"twins"},...round,{type:"pay",index:0},
    {type:"next"},{type:"core",core:"repair"},{type:"flip"},...round,pass,...round,pass,...round);
  mount(failed);
  expect(screen.getByText(/改签会换回深夜厨房/)).toBeVisible();
  press(/改签 · 回到入房时/);
  expect(readSession()).toEqual(failed);
  press("确认改签");
  expect(readSession()!.stay).toMatchObject({machine:{core:"kitchen",parts:["twins"]},lamp:"diagonal-up",spins:[]});
});
