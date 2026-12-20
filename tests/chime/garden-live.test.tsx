import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { ChimeDrums } from "@/chime/ChimeDrums";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import { step, pair } from "@/chime/campaign";
import { score } from "@/chime/score";
import { getLanguage, setLanguage } from "@/i18n/language";
import { TaskSettings } from "@/chime/Panels";
import { translateFor } from "@/chime/copy";
import { MissionPlate } from "@/chime/feedback/MissionPlate";

vi.mock("@/presentation/audio", () => ({
  unlockAudio:()=>true, playSfx:vi.fn(), playLeverDetentTone:vi.fn(), playMechanicalBed:vi.fn(()=>vi.fn())
}));
const lang=getLanguage();
const t=translateFor(false);
afterEach(()=>{cleanup();vi.unstubAllGlobals();setLanguage(lang,false);});

function sample(seed:number){
  let session=openStay(seed,"kitchen");
  for(let i=0;i<6;i++){
    if(i===3)session=dispatch(session,{type:"install",part:null});
    session=dispatch(dispatch(session,{type:"pull"}),{type:"collect",action:"keep"});
  }
  return dispatch(dispatch(session,{type:"pay",index:0}),{type:"next"});
}
function open(seed:number,atRest=false){
  let session=sample(seed);
  for(let i=0;i<(atRest?3:1);i++){
    session=dispatch(session,{type:"pull"});
    if(atRest)session=dispatch(session,{type:"collect",action:"keep"});
  }
  const book=JSON.stringify(session.book);
  const store=new Map([[CHIME_SAVE,book],["midnight-lucky-hotel.reduce-flash","1"]]);
  const writes:string[]=[];
  vi.stubGlobal("localStorage",{
    getItem:(k:string)=>store.get(k)??null,
    setItem:(k:string,v:string)=>{store.set(k,v);if(k===CHIME_SAVE)writes.push(v);},
    removeItem:(k:string)=>store.delete(k)
  });
  vi.stubGlobal("scrollTo",vi.fn());
  setLanguage("zh",false);
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  expect(readSession()).toEqual(session);
  return {session,writes};
}
const button=(name:RegExp)=>screen.getByRole("button",{name});
const tap=(name:RegExp)=>fireEvent.click(button(name));
function swipe(){
  const mid=button(/第2轮:/);
  fireEvent.pointerDown(mid,{isPrimary:true,button:0,pointerId:1,clientX:44,clientY:150});
  fireEvent.pointerUp(mid,{pointerId:1,clientX:47,clientY:70});
  fireEvent.click(mid,{detail:1});
}

it("stops a swipe on the 12 → 42 preview if it would discard the pair; cancel restores the original ticket",()=>{
  const {session,writes}=open(31);
  expect(button(/券面 20 0 \/ 220/)).toBeEnabled();
  expect(document.querySelectorAll(".cg-wire [data-on]")).toHaveLength(2);
  expect(document.querySelector("[data-vine-line]")).toHaveAttribute("data-line","diagonal-up");
  expect(document.querySelector("[data-banked]")).toBeNull();
  swipe();
  expect(button(/预览\s*12\s*→\s*\+42/)).toBeEnabled();
  expect(document.querySelectorAll(".cg-wire [data-on]")).toHaveLength(1);
  expect(document.querySelector("[data-vine-lit]")).toBeNull();
  expect(document.querySelector(".c-strip")).toHaveTextContent("复原可保双灯");
  tap(/复原/);
  expect(document.querySelectorAll(".cg-wire [data-on]")).toHaveLength(2);
  expect(writes).toEqual([]);
  swipe();
  swipe();
  expect(writes).toHaveLength(1);
  expect(readSession()).toEqual(dispatch(session,{type:"collect",action:1}));
});

it("lets a deliberate single swipe make a pair and credits a scoop without a cash bonus",()=>{
  const {session,writes}=open(27);
  expect(document.querySelectorAll(".cg-wire [data-on]")).toHaveLength(1);
  swipe();
  expect(writes).toHaveLength(1);
  const stored=readSession()!;
  expect(stored).toEqual(dispatch(session,{type:"collect",action:1}));
  expect(stored.stay.spins[0]!.effects).toContainEqual(expect.objectContaining({source:"kitchen",amount:0}));
  expect(document.querySelector("[data-banked]")).toHaveTextContent("#1");
});

it("distinguishes a real turn at the break from a counterfactual on the previous slip",()=>{
  const {session,writes}=open(10,true);
  tap(/#3\s*如果先转/);
  expect(screen.getByText(/原方向无解/)).toBeVisible();
  tap(/试转灯/);
  expect(screen.getByText(/须提前转灯/)).toBeVisible();
  tap(/还原当时/);
  tap(/看转向示例/);
  expect(document.querySelector("[data-vine-line]")).toHaveAttribute("data-line","diagonal-down");
  tap(/^返回$/);
  expect(writes).toEqual([]);
  tap(/下回合转向/);
  expect(writes).toHaveLength(1);
  expect(readSession()).toEqual(dispatch(session,{type:"flip"}));
  tap(/#3\s*如果先转/);
  expect(button(/试转灯 ↗ → ↘/)).toBeEnabled();
});

it("does not light the target when three horizontal wins cross its three cells",()=>{
  const s=sample(31).stay;
  const result=score(s.machine,[6,7,4],"keep",20,false,s.lamp);
  const view=render(<ChimeDrums grid={result.grid} vine={s.lamp} spinning={false} highlighted={result.lines}
    spinId={1} reducedMotion preview={null} english={false}/>);
  expect(view.container.querySelectorAll("[data-win][data-vine]")).toHaveLength(3);
  expect(view.container.querySelector("[data-vine-lit]")).toBeNull();
  expect(view.container.querySelector("[data-vine-line]")).toBeNull();
});

it("keeps the stamped direction when an old stay has since turned the lamp",()=>{
  const s=sample(31).stay;
  const winner=step(step(s,{type:"pull"}),{type:"collect",action:"keep"});
  expect(pair(winner.spins[0]!)).toBe(true);
  const stamped={...winner,lamp:"diagonal-down" as const};
  const view=render(<><MissionPlate s={stamped} t={t}/><TaskSettings s={stamped} t={t} send={vi.fn()}/></>);
  expect(view.container.querySelector(".cg-earned")).toHaveTextContent("#1 · ↗ + 深夜厨房");
  expect(view.container.querySelector(".cg-lights")).toHaveTextContent("↗");
  expect(view.container).not.toHaveTextContent("↘");
});

it("does not retroactively light a winning diagonal or an old accessory when turning at a break",()=>{
  open(10,true);
  tap(/下回合转向/);
  tap(/保持原样，继续/);
  expect(document.querySelector(".chime-drums")).toHaveAttribute("data-vine-target","diagonal-down");
  expect(document.querySelector("[data-vine-lit],[data-part],[data-win]")).toBeNull();
  expect(document.querySelectorAll(".chime-drum-lamps [data-vine]")).toHaveLength(3);
  expect(document.querySelector(".c-score")).toHaveTextContent("上轮末盘");
  expect(readSession()?.stay.spins[2]?.lamp).toBe("diagonal-up");
});

it("offers a paired salvage over an 84-point miss, with the old lamp despite a real turn",()=>{
  const {writes}=open(8,true);
  tap(/下回合转向/);
  tap(/赤音.*双灯/);
  expect(document.querySelector(".cex-stage")).toHaveAttribute("data-core","security");
  tap(/看她的解法/);
  expect(document.querySelector(".cex-stage")).toHaveAttribute("data-won","true");
  expect(document.querySelector(".cex-stage [data-pair]")).toHaveTextContent("#2");
  expect(document.querySelector(".cex-stage [data-vine-line]")).toHaveAttribute("data-line","diagonal-up");
  expect(document.querySelector(".cex-totals")).toHaveTextContent("三盘试分72");
  tap(/不换，回工房/);
  expect(writes).toHaveLength(1);
  expect(readSession()?.stay.lamp).toBe("diagonal-down");
});
