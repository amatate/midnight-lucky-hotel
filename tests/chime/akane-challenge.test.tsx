import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import { ClockChallenge } from "@/chime/lesson/ClockChallenge";
import { score } from "@/chime/score";
import { newMachine } from "@/chime/types";
import * as random from "@/core/random";

afterEach(()=>{cleanup(); vi.restoreAllMocks();});
const button=(name:string|RegExp)=>screen.getByRole("button",{name});
const click=(name:string|RegExp)=>fireEvent.click(button(name));

it("matches both predictions against c10 on each fresh board without signaling an answer",()=>{
  const {container}=render(<ClockChallenge english reduce onClose={vi.fn()}/>);
  click(/Akane’s challenge/);
  for(const [index,stops] of ([[3,2,9],[2,2,9],[1,3,9]] as const).entries()){
    const labels=["Keep","↑ Left","↑ Middle","↑ Right"];
    function predict(core:"security"|"repair") {
      const m=newMachine(core,BASE_REELS);
      m.parts=core==="security"?["watchmaker","curtain"]:["curtain"];
      const results=(["keep",0,1,2] as const).map(action=>score(m,stops,action,10,false,null,true,10));
      const wins=results.filter(r=>r.effects.some(e=>e.source==="curtain"));
      expect(wins).toHaveLength(1);
      return {spin:wins[0]!,label:labels[results.indexOf(wins[0]!)]!};
    }
    const left=predict("security"),right=predict("repair");
    expect(left.label).not.toBe(right.label);
    expect(button("Reveal")).toBeDisabled();
    const board=()=>Array.from(container.querySelectorAll(".chime-reel-touch"),el=>el.getAttribute("aria-label"));
    const before=board();
    expect(before).toHaveLength(3);
    click(left.label);
    expect(button("Reveal")).toBeDisabled();
    expect(button(/Repair ·/)).toHaveAttribute("aria-pressed","true");
    click(right.label);
    expect(board()).toEqual(before);
    expect(container.querySelector("[data-line],[data-win],[data-part],.ac-tabs small,output")).toBeNull();
    expect(container).not.toHaveTextContent(/\d\d/);
    click("Reveal");
    expect(container).toHaveTextContent("Both lit");
    expect(button(/Security ·/)).toHaveTextContent("+"+left.spin.payout);
    expect(button(/Repair ·/)).toHaveTextContent("+"+right.spin.payout);
    expect(container).toHaveTextContent("First try "+(index+1)*2+"/"+(index+1)*2);
    for(const [tab,expected] of [[/Security ·/,left],[/Repair ·/,right]] as const) {
      click(tab);
      expect(Array.from(container.querySelectorAll("polyline[data-line]"),n=>n.getAttribute("data-line")))
        .toEqual(expected.spin.lines.map(line=>line.lineId));
      expect(screen.getByRole("status")).toHaveTextContent("= "+expected.spin.payout);
    }
    if(index===2)expect(container).toHaveTextContent("this spin only");
    click(index===2?"Play again":"Next");
  }
  expect(button("Reveal")).toBeDisabled();
});

it("keeps first attempts, allows a swipe and a retry, and never carries a result back into the stay",()=>{
  const set=vi.spyOn(Storage.prototype,"setItem"),remove=vi.spyOn(Storage.prototype,"removeItem");
  const draw=vi.spyOn(random,"nextInt");
  const props={reduce:true,initialCore:"chapel",onClose:vi.fn(),onChoose:vi.fn()} as const;
  const view=render(<ClockChallenge {...props} english={false}/>);
  click(/不拨 · 留住/);
  click(/赤音出题/);
  expect(view.container.querySelector('.cs-portrait[data-actor="akane"]')).toBeVisible();
  click("不拨");
  click("↑ 拨左");
  click("揭晓");
  expect(view.container).toHaveTextContent("首答 0/2");
  click("重试");
  const reel=button(/第1轮/);
  fireEvent.pointerDown(reel,{pointerId:3,isPrimary:true,button:0,clientX:30,clientY:158});
  fireEvent.pointerUp(reel,{pointerId:3,clientX:31,clientY:60});
  fireEvent.click(reel,{detail:1});
  expect(button("保安室 · 拨左")).toBeVisible();
  expect(button("维修间 · —")).toHaveAttribute("aria-pressed","true");
  click("↑ 拨右");
  click("不拨");
  click("揭晓");
  expect(view.container).toHaveTextContent("两盏谢幕灯");
  expect(view.container).toHaveTextContent("首答 0/2");
  view.rerender(<ClockChallenge {...props} english/>);
  expect(button(/Repair · Keep/)).toHaveTextContent("+27");
  click("Practice");
  expect(button("Chapel")).toHaveAttribute("aria-pressed","true");
  expect(view.container).toHaveTextContent("Chime 0→1/2");
  expect(props.onClose).not.toHaveBeenCalled();
  expect(props.onChoose).not.toHaveBeenCalled();
  expect(draw).not.toHaveBeenCalled();
  expect(set).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  click("Use this core");
  expect(props.onChoose.mock.calls).toEqual([["chapel"]]);
});
