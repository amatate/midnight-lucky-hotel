import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Bill, BreakRoom } from "@/chime/Panels";
import { begin, offers, step, total, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import type { Action } from "@/chime/types";

afterEach(cleanup);
const zh=translateFor(false),en=translateFor(true);

function round(s:Stay,...actions:Action[]) {
  return actions.reduce((stay,action)=>step(step(stay,{type:"pull"}),{type:"collect",action}),s);
}
function garden(){
  let s=round(begin(314003),0,"keep","keep");
  s=round(step(s,{type:"install",part:"twins"}),2,"keep","keep");
  s=round(step(step(s,{type:"pay",index:0}),{type:"next"}),1,"keep","keep");
  s=round(step(s,{type:"install",part:"pastry"}),"keep","keep","keep");
  return round(step(s,{type:"install",part:"infection"}),"keep",0,"keep");
}

it("marks the first Garden task even with no bonus and keeps the highest prize selected",()=>{
  const s=garden(),send=vi.fn();
  const view=render(<Bill s={s} t={zh} send={send}/>);
  const tickets=view.container.querySelectorAll(".c-ticket-picker button");
  expect(tickets).toHaveLength(9);
  expect(tickets[1]).toHaveTextContent("#2+12完成委托");
  expect(tickets[2]).toHaveTextContent("#3+82最高奖");
  expect(tickets[2]).toHaveAttribute("aria-pressed","true");
  expect(view.container).toHaveTextContent("委托 · 第 2 盘 ↗ + 深夜厨房");
  fireEvent.click(tickets[1]!);
  fireEvent.click(screen.getByText(/交房费 · 烫印/));
  expect(send).toHaveBeenCalledWith({type:"pay",index:1});
  expect(total(s)).toBe(252);
});

it("combines the stamps when one ticket wins both, using its original vine direction",()=>{
  const s=garden();
  const spins=s.spins.map((spin,i)=>i===1?{...spin,payout:100}:spin);
  const view=render(<Bill s={{...s,spins,lamp:"diagonal-down"}} t={en} send={vi.fn()}/>);
  expect(view.container.querySelectorAll(".cl-medal")).toHaveLength(1);
  expect(view.container.querySelector("button[aria-pressed=true]")).toHaveTextContent("Task · Best");
  expect(view.container).toHaveTextContent("Task · #2 ↗ + Kitchen");
});

it("demonstrates missed first-round triggers without drawing, installing or banking",()=>{
  const s=round(begin(314012),"keep",2,"keep"),send=vi.fn(),old=structuredClone(s);
  expect(offers(s)).toEqual(["twins","curtain","pastry"]);
  const view=render(<BreakRoom s={s} t={zh} send={send}/>);
  const parts=view.container.querySelectorAll(".c-offers button");
  for(const [i,amount] of ["6 → 26","24 → 30","0 → 15"].entries()){
    fireEvent.click(parts[i]!);
    expect(view.container.querySelector(".cl-slip")).toHaveTextContent("固定例盘 · 不入账");
    expect(view.container.querySelector(".cl-slip")).toHaveTextContent(amount);
    expect(view.container.querySelector(".cl-next")).toHaveTextContent("装好后");
  }
  view.rerender(<BreakRoom s={s} t={en} send={send}/>);
  expect(view.container.textContent).not.toMatch(/\p{Script=Han}/u);
  expect(s).toEqual(old);
  expect(send).not.toHaveBeenCalled();
});

it("shows the alternative contract progress and star choice before fitting",()=>{
  const s=round(begin(314003),0,"keep","keep"),send=vi.fn();
  const view=render(<BreakRoom s={{...s,room:3}} t={en} send={send}/>);
  const choices=view.container.querySelector(".c-offers")!;
  const contract=screen.getByRole("button",{name:/Switch to three steady/});
  expect(contract).toHaveTextContent("Win ≥50 · 1/3");
  expect(contract.compareDocumentPosition(choices)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(contract);
  expect(send).toHaveBeenCalledWith({type:"contract"});
  view.rerender(<BreakRoom s={{...s,room:5,firstStar:true}} t={en} send={send}/>);
  const star=screen.getByText("Keep natural star");
  expect(star.compareDocumentPosition(choices)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(star);
  expect(send).toHaveBeenCalledWith({type:"star",used:false});
});
