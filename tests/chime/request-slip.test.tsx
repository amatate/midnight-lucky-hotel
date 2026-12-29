/** @jsxImportSource react */
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {BreakRoom,Facts} from "@/chime/Panels";
import type {Command} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {openStay} from "@/chime/journal";
import {k,play} from "./royal-route";

afterEach(cleanup);
const zh=translateFor(false),en=translateFor(true);
const order=(seed:number,request:0|1|2)=>play(openStay(seed,"kitchen"),0,{type:"pull",request},{type:"collect",action:k},k);
const button=(name:RegExp)=>screen.getByRole("button",{name});

it("offers the matched request as a fourth trial, never an automatic fitting",()=>{
  const session=order(1,1);
  const send=vi.fn<(cmd:Command)=>void>();
  const view=render(<BreakRoom s={session.stay} t={zh} send={send}/>);
  expect(screen.getByRole("status")).toHaveTextContent("#2 · 中列出了樱桃，铃音带来双生枝");
  expect(screen.getByRole("status")).toHaveTextContent("免费 4 选 1 · 换机芯暂时收起第 4 项");
  const shortcut=button(/^试装双生枝$/);
  const offer=button(/点单.*双生枝/);
  expect(offer).toHaveAttribute("aria-pressed","false");
  fireEvent.click(shortcut);
  expect(offer).toHaveAttribute("aria-pressed","true");
  const trial=button(/装上并继续.*双生枝/).closest("section")!;
  expect(trial).toHaveFocus();
  shortcut.focus();
  fireEvent.click(shortcut);
  expect(trial).toHaveFocus();
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(button(/装上并继续.*双生枝/));
  expect(send.mock.calls).toEqual([[{type:"install",part:"twins",slot:0}]]);
  const fitted=play(session,send.mock.calls[0]![0]);
  expect(fitted.stay.machine.parts).toEqual(["twins"]);
  view.rerender(<Facts spin={fitted.stay.spins[1]!} t={en}/>);
  expect(view.container).toHaveTextContent("Request · Cherry on the middle reel · Suzu offered Twin stem");
  view.rerender(<Facts spin={fitted.stay.spins[2]!} t={en}/>);
  expect(view.container).not.toHaveTextContent("Request");
});

it("distinguishes Suzu's requested paint from the same part in Repair's regular tray",()=>{
  const session=order(3,2);
  const switched=play(session,{type:"core",core:"repair"});
  const back=play(switched,{type:"core",core:"kitchen"});
  const send=vi.fn();
  const view=render(<BreakRoom s={switched.stay} t={en} send={send}/>);
  expect(screen.getByRole("status")).toHaveTextContent("Lemon on the right reel · Suzu offered Brass paint");
  expect(screen.getByRole("status")).toHaveTextContent("Switch back to Kitchen");
  expect(button(/Brass paint/)).not.toHaveTextContent("Request");
  expect(screen.queryByRole("button",{name:"Try Brass paint"})).toBeNull();
  view.rerender(<BreakRoom s={back.stay} t={en} send={send}/>);
  expect(screen.getByRole("status")).toHaveTextContent("Pick 1 of 4");
  const offer=button(/Request.*Brass paint/);
  fireEvent.click(offer);
  expect(offer).toHaveAttribute("aria-pressed","true");
  fireEvent.click(button(/^Try Brass paint$/));
  expect(button(/Fit & continue.*Brass paint/)).toBeEnabled();
  expect(send).not.toHaveBeenCalled();
});

it("prints a miss on the requested slip only and leaves the regular tray alone",()=>{
  const {stay}=order(1,0);
  const view=render(<BreakRoom s={stay} t={en} send={vi.fn()}/>);
  expect(screen.getByRole("status")).toHaveTextContent("#2 · No Bell on the left reel · Missed Chapel bell");
  expect(screen.queryByRole("button",{name:/Request/})).toBeNull();
  expect(screen.queryByRole("button",{name:"Try Chapel bell"})).toBeNull();
  view.rerender(<Facts spin={stay.spins[1]!} t={zh}/>);
  expect(view.container).toHaveTextContent("点单 · 左列没出铃铛，没接到礼拜铃");
  view.rerender(<BreakRoom s={play(openStay(1,"kitchen"),0,k,k).stay} t={zh} send={vi.fn()}/>);
  expect(screen.queryByRole("status")).toBeNull();
});
