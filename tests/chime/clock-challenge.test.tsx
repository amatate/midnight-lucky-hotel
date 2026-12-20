import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClockChallenge } from "@/chime/lesson/ClockChallenge";
import { BASE_REELS } from "@/content/base-machine";
import { newMachine } from "@/chime/types";
import { score } from "@/chime/score";

const button = (name: string | RegExp) => screen.getByRole("button",{name});
const click = (name: string | RegExp) => fireEvent.click(button(name));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("One notch apart · same [0,1,0] ticket", () => {
  it("opens all four cores immediately and keeps a practice-only visit separate from a stay", () => {
    const close = vi.fn();
    const {container} = render(<ClockChallenge english reduce initialCore="security" onClose={close}/>);
    expect(button("Security")).toHaveAttribute("aria-pressed","true");
    for(const name of ["Kitchen","Security","Repair","Chapel"])expect(button(name)).toBeEnabled();
    expect(container).toHaveTextContent("Your stay is unchanged");
    expect(screen.queryByRole("button",{name:"Use this core"})).toBeNull();
    click(/↑ Right/);
    expect(container).toHaveTextContent("Lines 6 + Security 6 = 12");
    click("Reset");
    expect(button("Security")).toHaveAttribute("aria-pressed","true");
    click("Kitchen");
    click(/↑ Left/);
    click(/Try the same board/);
    click("Repair");
    expect(screen.queryByText(/Review · Jam/)).toBeNull();
    click(/↑ Left/);
    expect(button(/Reel 1:/)).toHaveAttribute("aria-label",expect.stringContaining("Wild"));
    click("Kitchen");
    expect(screen.getByText("Jam 2/3")).toBeVisible();
    expect(button(/Reel 1:/)).not.toHaveAttribute("aria-label",expect.stringContaining("Wild"));
    expect(screen.getByLabelText("Score").textContent).toBe("—");
    click("Back");
    expect(close).toHaveBeenCalledOnce();
  });

  it("only confirms the chosen core ID, never the practice result or a close event", () => {
    const choose=vi.fn(), close=vi.fn(), writes=vi.spyOn(Storage.prototype,"setItem");
    const props={initialCore:"repair",onChoose:choose,onClose:close,reduce:true} as const;
    const view=render(<ClockChallenge {...props} english={false}/>);
    expect(button("维修间")).toHaveAttribute("aria-pressed","true");
    click(/↑ 拨左/);
    expect(view.container).toHaveTextContent("永久百搭");
    expect(choose).not.toHaveBeenCalled();
    click("用这枚机芯");
    expect(choose.mock.calls).toEqual([["repair"]]);
    click("小教堂");
    click(/不拨 · 留住/);
    expect(view.container).toHaveTextContent("钟声 0→1/2");
    view.rerender(<ClockChallenge {...props} english/>);
    expect(button("Chapel")).toHaveAttribute("aria-pressed","true");
    click("Use this core");
    expect(choose.mock.calls).toEqual([["repair"],["chapel"]]);
    expect(close).not.toHaveBeenCalled();
    expect(writes).not.toHaveBeenCalled();
  });

  it("hides untried scores, uses the engine for each starting meter and never writes to storage", () => {
    const set = vi.spyOn(Storage.prototype,"setItem");
    const remove = vi.spyOn(Storage.prototype,"removeItem");
    const clear = vi.spyOn(Storage.prototype,"clear");
    const close = vi.fn();
    const {container} = render(<ClockChallenge english reduce onClose={close}/>);
    const value = screen.getByLabelText("Score");
    const reels = () => Array.from(container.querySelectorAll(".chime-reel-touch"), n => n.getAttribute("aria-label"));
    const start = reels();
    expect(start).toEqual(["Reel 1: Cherry, Lemon, Cherry","Reel 2: Cherry, Bell, Cherry","Reel 3: Bell, Cherry, Lemon"]);
    expect(container).not.toHaveTextContent(/15|26/);
    expect(container.querySelectorAll(".wl-nudges b")).toHaveLength(0);
    expect(value.textContent).toBe("—");
    for (const fruit of [1,2]) {
      const machine = {...newMachine("kitchen",BASE_REELS),fruit};
      expect(reels()).toEqual(start);
      for(const col of [1,0,2] as const) {
        click(new RegExp("Reel "+(col+1)+":"));
        const reference = score(machine,[0,1,0],col,10,false,null,true);
        expect(value.textContent).toBe(String(reference.payout));
        const lines=Array.from(container.querySelectorAll("polyline[data-line]"),n=>n.getAttribute("data-line"));
        expect(lines).toEqual(reference.lines.map(l=>l.lineId));
      }
      if (fruit===1) {
        expect(value.textContent).toBe("6");
        expect(screen.getByText("Jam 1→2/3")).toBeVisible();
        click(/Try the same board/);
        expect(value.textContent).toBe("—");
        expect(screen.getByText("Jam 2/3")).toBeVisible();
        expect(container.querySelectorAll(".wl-nudges b")).toHaveLength(0);
      }
    }
    expect(container).toHaveTextContent("Lines 6 + Kitchen 20 = 26");
    expect(Array.from(container.querySelectorAll("[data-best]"),n=>n.textContent)).toEqual(["Left 15","Right 26"]);
    expect(container.querySelectorAll("[data-motion=up]")).toHaveLength(0);
    click("Reset");
    expect(reels()).toEqual(start);
    expect(screen.queryByText("Done")).toBeNull();
    click("Back");
    expect(close).toHaveBeenCalledOnce();
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
  });

  it("allows a single upward swipe, replay, and different goals on each core in Chinese", () => {
    const close = vi.fn();
    const {container} = render(<ClockChallenge english={false} reduce={false} onClose={close}/>);
    const left=button(/第1轮/);
    fireEvent.pointerDown(left,{isPrimary:true,button:0,pointerId:1,clientX:50,clientY:155});
    fireEvent.pointerUp(left,{pointerId:1,clientX:50,clientY:60});
    fireEvent.click(left,{detail:1});
    expect(container.querySelectorAll("[data-motion=up]")).toHaveLength(1);
    expect(screen.getByLabelText("本次得分").textContent).toBe("15");
    click(/同盘再试/);
    click(/↑ 拨左/);
    expect(screen.queryByText("完成")).toBeNull();
    click(/↑ 拨右/);
    click(/果酱 1\/3.*拨左/);
    click(/↑ 拨右/);
    expect(screen.getByLabelText("本次得分").textContent).toBe("6");

    click("维修间");
    click(/↑ 拨左/);
    expect(container.querySelector("[data-part]")).toHaveAttribute("data-cell","0-2");
    expect(button(/第1轮/)).toHaveAttribute("aria-label",expect.stringMatching(/百搭/));
    click("保安室");
    expect(button(/第1轮/)).not.toHaveAttribute("aria-label",expect.stringMatching(/百搭/));
    click(/↑ 拨右/);
    expect(container).toHaveTextContent("连线 6 + 保安室 6 = 12");
    expect(container.querySelector("[data-part]")).toHaveAttribute("data-cell","2-2");
    click("小教堂");
    click(/↑ 拨中/);
    expect(container).toHaveTextContent("用掉这颗齿");
    click(/不拨 · 留住/);
    expect(container).toHaveTextContent("钟声 0→1/2");
    expect(container).toHaveTextContent("没动齿");
    expect(screen.getByLabelText("本次得分").textContent).toBe("0");
    click("完成");
    expect(close).toHaveBeenCalledOnce();
  });
});

it("only fits the selected core on a fresh stay; changing next stay is a draft",async()=>{
  const {default:ChimeScreen}=await import("@/chime/ChimeScreen");
  const {CHIME_SAVE,readSession}=await import("@/chime/journal");
  const local=new Map<string,string>();
  vi.stubGlobal("localStorage",{getItem:(k:string)=>local.get(k)??null,setItem:(k:string,v:string)=>local.set(k,v)});
  vi.stubGlobal("scrollTo",vi.fn());
  const tap=(name:RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
  try{
    render(<ChimeScreen seed={822} onHome={()=>{}}/>);
    tap(/菜单/);tap(/机芯练习/);tap(/^小教堂$/);tap(/留住一齿/);
    expect(local.has(CHIME_SAVE)).toBe(false);
    tap(/用这枚机芯/);
    const stay=readSession()!.stay;
    expect(stay.machine).toMatchObject({core:"chapel",omen:0});
    expect(stay.spins).toHaveLength(0);
    const raw=local.get(CHIME_SAVE);
    tap(/菜单/);tap(/重新入住/);tap(/下次机芯/);tap(/^保安室$/);tap(/用这枚机芯/);
    expect(local.get(CHIME_SAVE)).toBe(raw);
    tap(/从标准房开始/);
    expect(readSession()!.stay.machine.core).toBe("security");
  }finally{vi.unstubAllGlobals()}
});
