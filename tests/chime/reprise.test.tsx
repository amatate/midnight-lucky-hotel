import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import * as random from "@/core/random";
import { begin, canRing, step, type Stay } from "@/chime/campaign";
import { Reprise, replayTicket } from "@/chime/lesson/Reprise";
import type { Action } from "@/chime/types";

const pull = {type:"pull"} as const;
const spin = (s:Stay, action:Action="keep") => step(step(s,pull), {type:"collect",action});
const button = (name:string|RegExp) => screen.getByRole("button",{name});
const click = (name:string|RegExp) => fireEvent.click(button(name));
afterEach(()=>{cleanup();vi.restoreAllMocks();});

// Capture receipts through production commands, not the function under test.
function original(s:Stay) {
  const ticket=s.spins.at(-1)!;
  const copy=structuredClone(s);
  const replay=replayTicket(s,ticket,ticket.before.core,ticket.action);
  const {payout,grid,effects,lines}=ticket;
  expect(replay.machine).toEqual(ticket.before);
  expect(replay.action).toBe(ticket.action);
  expect(replay.result).toEqual({payout,grid,effects,lines,machine:s.machine});
  expect(s).toEqual(copy);
  return replay;
}

it.each([9,10] as const)("reproduces c%i nudged Twin stem and natural diagonal charge from real tickets",rules=>{
  let kitchen=begin(1015,"kitchen",0,rules);
  for(let n=0;n<3;n++)kitchen=spin(kitchen);
  kitchen=spin(step(kitchen,{type:"install",part:"twins"}),1);
  expect(kitchen.spins.at(-1)).toMatchObject({ordinal:4,action:1,before:{parts:["twins"]}});
  const twin=original(kitchen).result.effects.find(e=>e.source==="twins");
  expect(twin?.amount??0).toBe(rules===9?20:0);

  const chapel=spin(begin(4,"chapel",0,rules));
  expect(original(chapel).result.machine.omen).toBe(rules===9?0:1);
  expect(replayTicket(chapel,chapel.spins[0]!,"chapel","chime")).toMatchObject({ring:false,action:"keep"});
});

it("can only repeat a bell with the charge and physical seven from that ticket",()=>{
  // Find a charged third ticket after two untouched draws. No forged stops or meters.
  let ready:Stay|undefined;
  for(let seed=1;seed<=32;seed++){
    const s=step(spin(spin(begin(seed,"chapel",0,10))),pull);
    if(canRing(s)){ready=s;break;}
  }
  if(!ready)throw new Error("No eligible chapel receipt");
  const banked=step(ready,{type:"collect",action:"chime"});
  const ticket=banked.spins[2]!;
  expect(banked.machine.omen).toBe(0);
  expect(original(banked)).toMatchObject({ring:true,action:"chime",machine:{omen:2}});
  const swap=replayTicket(banked,ticket,"repair","chime");
  expect(swap).toMatchObject({ring:false,action:"keep"});
  expect(swap.result.effects.some(e=>e.source==="chapel")).toBe(false);
  const s=step(banked,{type:"leave"});
  const copy=structuredClone(s),onTry=vi.fn();
  render(<Reprise s={s} ticket={ticket} english reduce onClose={vi.fn()} onTry={onTry}/>);
  expect(button("Ring")).toHaveAttribute("aria-pressed","true");
  click("Hold");
  expect(document.querySelector("output")).toHaveTextContent("-45");
  click("Repair");
  expect(screen.queryByRole("button",{name:"Ring"})).toBeNull();
  expect(onTry).not.toHaveBeenCalled();
  click("Try next stay");
  expect(onTry.mock.calls).toEqual([["repair"]]);
  click("Original");
  expect(button("Chapel")).toHaveAttribute("aria-pressed","true");
  expect(button("Ring")).toHaveAttribute("aria-pressed","true");
  expect(document.querySelector("output")).toHaveTextContent("±0");
  expect(s).toEqual(copy);
});

it("cannot borrow a refilled notch, but the player can still undo a core change",()=>{
  const s=spin(spin(spin(begin(2,"security"),1)));
  const ticket=s.spins[2]!;
  expect(s.gear).toBe(true);
  expect(ticket.gear).toBe(false);
  const held=original(s);
  for(const move of [0,1,2,"chime"] as const)expect(replayTicket(s,ticket,"security",move)).toEqual(held);
  const {container}=render(<Reprise s={s} ticket={ticket} english reduce onClose={vi.fn()} onTry={undefined}/>);
  expect(container).toHaveTextContent("No notch");
  expect(container.querySelector(".chime-reel-touch, .wl-nudges")).toBeNull();
  click("Chapel");
  expect(screen.queryByRole("button",{name:"Ring"})).toBeNull();
  click("Original");
  expect(button("Security")).toHaveAttribute("aria-pressed","true");
  expect(container.querySelector("output")).toHaveTextContent("±0");
});

it("tries a different core and nudge without drawing, banking a pending ticket or saving",()=>{
  const s=step(spin(begin(2,"security"),1),pull);
  const ticket=s.spins[0]!;
  expect(s).toMatchObject({phase:"choose",gear:false});
  expect(s.pending).not.toBeNull();
  const copy=structuredClone(s);
  const draw=vi.spyOn(random,"nextInt");
  const set=vi.spyOn(Storage.prototype,"setItem");
  const remove=vi.spyOn(Storage.prototype,"removeItem");
  const onClose=vi.fn();
  const {container}=render(<Reprise s={s} ticket={ticket} english={false} reduce onClose={onClose} onTry={undefined}/>);
  const board=()=>Array.from(container.querySelectorAll(".chime-reel-touch"),n=>n.getAttribute("aria-label"));
  const before=board();
  expect(before).toHaveLength(3);
  expect(screen.queryByRole("button",{name:"下次试这枚"})).toBeNull();
  click("维修间");
  click(/第1轮/);
  expect(button("↑ 拨左")).toHaveAttribute("aria-pressed","true");
  expect(board()).not.toEqual(before);
  click("还原当时");
  expect(button("保安室")).toHaveAttribute("aria-pressed","true");
  expect(button("↑ 拨中")).toHaveAttribute("aria-pressed","true");
  expect(board()).toEqual(before);
  expect(container.querySelector("output")).toHaveTextContent("±0");
  click("返回");
  expect(onClose).toHaveBeenCalledOnce();
  expect(s).toEqual(copy);
  for(const spy of [draw,set,remove])expect(spy).not.toHaveBeenCalled();
});
