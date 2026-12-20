/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { Bill, BreakRoom } from "@/chime/Panels";
import { begin, offers, step, total, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { fittingCue } from "@/chime/feedback/FirstFitting";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio", () => ({
  unlockAudio: () => true, playSfx: vi.fn(), playLeverDetentTone: vi.fn(), playMechanicalBed: vi.fn(() => vi.fn())
}));

const en=translateFor(true), zh=translateFor(false);
const lang=getLanguage();
const pull={type:"pull"} as const;
const keep={type:"collect",action:"keep"} as const;
const roll=(s:Stay)=>step(step(s,pull),keep);
const hold=(s:Stay)=>roll(roll(roll(s)));
afterEach(()=>{
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(lang,false);
});

it("teaches the same move on a helpful and a harmful opening without revealing the best reel",()=>{
  for(const seed of [4,10]){
    const session=dispatch(openStay(seed,"kitchen"),pull);
    const raw=JSON.stringify(session.book);
    const setItem=vi.fn();
    vi.stubGlobal("localStorage",{
      getItem:(key:string)=>key===CHIME_SAVE?raw:null,setItem,removeItem:vi.fn()
    });
    vi.stubGlobal("scrollTo",vi.fn());
    setLanguage("zh",false);
    render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
    expect(screen.getByText(/莉卡：点一列/)).toBeVisible();
    expect(document.querySelector(".ct-coupons")).toHaveTextContent("123› 工房");
    expect(document.querySelector(".ct-stubs")).toHaveTextContent(seed===4?"收后 15 · 差 17":"收后 9 · 差 23");
    expect(document.querySelector(".pull-button")).toHaveTextContent("再用 1 张券");
    fireEvent.click(screen.getByRole("button",{name:"↑ 中"}));
    expect(document.querySelector(".pull-button")).toHaveTextContent(seed===4?"收下 18 分":"收下 0 分");
    expect(document.querySelector(".pull-button")).toHaveTextContent("用掉一齿");
    expect(document.querySelector(".c-bill b")).toHaveTextContent("0 / 32");
    fireEvent.click(screen.getByRole("button",{name:"× 复原"}));
    expect(screen.getByText(/莉卡：点一列/)).toBeVisible();
    expect(readSession()).toEqual(session);
    expect(setItem.mock.calls.filter(([key])=>key===CHIME_SAVE)).toHaveLength(0);
    cleanup();
  }
});

it("separates canceled gains, missing partners and a later actual gain",()=>{
  const s=hold(begin(4)), send=vi.fn();
  const view=render(<BreakRoom s={s} t={zh} send={send}/>);
  const choices=view.container.querySelectorAll(".c-offers button");
  expect(choices[offers(s).indexOf("twins")]).toHaveTextContent("抵消");
  expect(choices[offers(s).indexOf("echo")]).toHaveTextContent("缺改图件");
  fireEvent.click(choices[offers(s).indexOf("echo")]!);
  expect(view.container.querySelector(".cf-rule")).toHaveTextContent("单装不会触发");
  expect(view.container.querySelector(".cl-slip")).toHaveTextContent("两边都配了柠檬菌");
  expect(send).not.toHaveBeenCalled();
  const fitted=step(s,{type:"install",part:"twins"});
  expect(fittingCue(fitted,fitted,zh)).toContain("樱桃连线别拨");
  const due=hold(fitted);
  view.rerender(<Bill s={due} t={zh} send={send}/>);
  expect(view.container.querySelector(".cf-bill")).toHaveTextContent("后三盘 +20");
  fireEvent.click(view.container.querySelector(".cf-bill summary")!);
  expect(view.container.querySelector(".cf-bill")).toHaveTextContent("#6 果酱开罐");
  expect(view.container.querySelector(".cf-bill")).toHaveTextContent("12 → 32");
  expect(send).not.toHaveBeenCalled();
  expect(total(due)).toBe(88);
  view.rerender(<Bill s={due} t={en} send={send}/>);
  expect(view.container.querySelector(".cf-bill")!.textContent).not.toMatch(/\p{Script=Han}/u);
});
