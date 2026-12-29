/** @jsxImportSource react */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import { LIGHT_DRUM_KEY } from "@/chime/feedback/motion-budget";
import * as cue from "@/chime/feedback/partner-cue";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio",()=>({
  unlockAudio:vi.fn(),playSfx:vi.fn(),playLeverDetentTone:vi.fn(),playMechanicalBed:vi.fn(()=>vi.fn())
}));
const lang=getLanguage();
const button=(name:RegExp)=>screen.getByRole("button",{name});
const click=(name:RegExp)=>fireEvent.click(button(name));
const settle=()=>act(()=>{vi.advanceTimersByTime(1800);});
const mount=(seed:number|null)=>render(<ChimeScreen seed={seed} onHome={vi.fn()}/>);

beforeEach(()=>{
  // Keep the signature animation, but use the paper reels in jsdom.
  const local=new Map([[LIGHT_DRUM_KEY,"1"]]);
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>local.get(key)??null,
    setItem:(key:string,value:string)=>{local.set(key,value);},
    removeItem:(key:string)=>{local.delete(key);}
  });
  vi.stubGlobal("scrollTo",vi.fn());
  vi.useFakeTimers();
  setLanguage("zh",false);
});
afterEach(()=>{
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setLanguage(lang,false);
});

it("signs Rika's real weld once, never on preview, undo, rapid repeat, or resume",()=>{
  const encore=vi.spyOn(cue,"playPartnerEncore").mockReturnValue(vi.fn());
  const view=mount(1);
  click(/邀请莉卡/);
  expect(button(/邀请莉卡/)).toHaveAttribute("aria-pressed","true");
  click(/拉动一转/);
  settle();
  const pending=localStorage.getItem(CHIME_SAVE);
  const right=/↑\s*右/;
  expect(button(right)).toHaveAttribute("data-note","true");
  expect(button(right)).toHaveAccessibleDescription(/可得签名/);
  click(right);
  expect(button(/合拍册 0\/4.*莉卡.*签名/)).toBeEnabled();
  expect(localStorage.getItem(CHIME_SAVE)).toBe(pending);
  click(/复原/);
  expect(button(/合拍册 0\/4.*莉卡/)).toBeEnabled();
  expect(localStorage.getItem(CHIME_SAVE)).toBe(pending);
  expect(encore).not.toHaveBeenCalled();

  click(right);
  const bank=button(/确认拨动/);
  fireEvent.click(bank);
  fireEvent.click(bank);
  expect(screen.getByRole("status",{name:/莉卡已签名/})).toBeVisible();
  expect(button(/合拍册 1\/4.*莉卡/)).toBeDisabled();
  expect(encore).toHaveBeenCalledExactlyOnceWith("repair");
  expect(readSession()?.stay.spins).toMatchObject([{ordinal:1,action:2}]);
  const saved=localStorage.getItem(CHIME_SAVE);

  // Reload during the flourish, before the first bank animation can finish.
  view.unmount();
  mount(null);
  settle();
  expect(button(/合拍册 1\/4.*莉卡/)).toBeEnabled();
  expect(screen.queryByRole("status",{name:/已签名/})).toBeNull();
  expect(encore).toHaveBeenCalledOnce();
  expect(localStorage.getItem(CHIME_SAVE)).toBe(saved);
});

it("changes partners from the intermission playbill without spending or rewriting the signed round",()=>{
  let s=openStay(1,"repair");
  for(const action of [2,"keep","keep"] as const){
    s=dispatch(dispatch(s,{type:"pull"}),{type:"collect",action});
  }
  localStorage.setItem(CHIME_SAVE,JSON.stringify(s.book));
  mount(null);
  click(/合拍册 1\/4.*莉卡/);
  expect(button(/莉卡 · 维修间 · 已签名/)).toBeEnabled();
  click(/铃音 · 深夜厨房 · 未签名/);
  click(/换上深夜厨房机芯/);
  expect(button(/合拍册 1\/4.*铃音/)).toBeEnabled();
  const switched=readSession()!;
  expect(switched.stay.phase).toBe("rest");
  expect(switched.stay.machine.core).toBe("kitchen");
  expect(switched.stay.spins).toEqual(s.stay.spins);
  expect(switched.book.commands).toEqual([...s.book.commands,{type:"core",core:"kitchen"}]);
});

it("points back to Ring from a reel preview and keeps a last-round signature on the bill after reload",()=>{
  vi.spyOn(cue,"playPartnerEncore").mockReturnValue(vi.fn());
  let s=openStay(16,"kitchen");
  for(let i=0;i<5;i++){
    if(i===3){
      s=dispatch(s,{type:"core",core:"chapel"});
      s=dispatch(s,{type:"install",part:"supper"});
    }
    s=dispatch(dispatch(s,{type:"pull"}),{type:"collect",action:"keep"});
  }
  s=dispatch(s,{type:"pull"});
  localStorage.setItem(CHIME_SAVE,JSON.stringify(s.book));
  localStorage.setItem("midnight-lucky-hotel.reduce-flash","1");
  const view=mount(null);
  click(/↑\s*左/);
  expect(button(/合拍册 0.*先复原，再点敲钟/)).toBeVisible();
  click(/^× 复原/);
  click(/^敲钟 \+45/);
  expect(readSession()).toEqual(s);
  click(/^敲钟(?: |$)/);
  expect(button(/合拍册 1.*瑟蕾丝/)).toBeDisabled();
  expect(document.querySelector(".c-strip")).toHaveTextContent("齿已用");
  expect(screen.queryByRole("button",{name:/瑟蕾丝在第 6 盘签了名/})).toBeNull();
  settle();
  const newStamp=/瑟蕾丝在第 6 盘签了名.*合拍册 1\/4/;
  expect(button(newStamp)).toBeVisible();
  const saved=readSession();
  expect(saved?.stay.phase).toBe("bill");
  view.unmount();
  mount(null);
  click(newStamp);
  expect(screen.getByRole("dialog")).toHaveTextContent("标准房 · 第 6 盘");
  expect(readSession()).toEqual(saved);
});

it("leaves the decision to the guest, and names only the signature a rebooking would undo",()=>{
  vi.spyOn(cue,"playPartnerEncore").mockReturnValue(vi.fn());
  let s=dispatch(openStay(222,"kitchen"),{type:"core",core:"repair"});
  for(const action of ["keep",2,"keep","keep","keep"] as const){
    if(s.stay.phase==="rest")s=dispatch(s,{type:"install",part:"hymn"});
    s=dispatch(dispatch(s,{type:"pull"}),{type:"collect",action});
  }
  s=dispatch(s,{type:"pull"});
  localStorage.setItem(CHIME_SAVE,JSON.stringify(s.book));
  mount(null);
  expect(button(/↑\s*右/)).not.toHaveAttribute("data-note");
  click(/↑\s*右/);
  expect(button(/合拍册 0.*能签名，房费还差 5/)).toBeVisible();
  click(/↑\s*左/);
  expect(screen.queryByText(/能签名，房费还差/)).toBeNull();
  expect(readSession()).toEqual(s);
  click(/↑\s*右/);
  click(/确认拨动/);
  settle();
  const bill=readSession();
  expect(bill?.stay.phase).toBe("bill");
  click(/改签 · 回到/);
  expect(screen.getByRole("dialog")).toHaveTextContent("改签 · 维修间");
  expect(screen.getByRole("dialog")).toHaveTextContent("撤回本房签名：莉卡");
  click(/先不改签/);
  expect(readSession()).toEqual(bill);
});
