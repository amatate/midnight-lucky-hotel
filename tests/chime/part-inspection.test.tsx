/** @jsxImportSource react */
import { cleanup,fireEvent,render,screen,within } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { Workshop } from "@/chime/Panels";
import { preview } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { openStay,restore } from "@/chime/journal";
import { PARTS } from "@/chime/types";
import { k,next,pay,play,pull } from "./royal-route";

afterEach(cleanup);
const zh=translateFor(false),en=translateFor(true);

it("opens all twelve real parts on an empty machine without equipping anything",()=>{
  const s=openStay(42,"kitchen").stay,send=vi.fn();
  const original=structuredClone(s);
  render(<Workshop s={s} t={zh} send={send}/>);
  const album=within(screen.getByRole("region",{name:"配件册"}));
  const grid=album.getByRole("group");
  expect(within(grid).getAllByRole("button",{pressed:false})).toHaveLength(12);
  expect([...grid.querySelectorAll("[data-chime-device]")].map(el=>el.getAttribute("data-chime-device"))).toEqual(PARTS);
  fireEvent.click(album.getByRole("button",{name:/黄铜铆钉.*仅预览/}));
  expect(album.getByRole("article")).toHaveTextContent(/未装.*仅预览.*松钉.*回钉/);
  expect(within(album.getByRole("article")).queryByRole("button")).toBeNull();
  expect(s).toEqual(original);
  expect(send).not.toHaveBeenCalled();
});

it("keeps the album folded when fitted and reads a real receipt without exposing swap controls",()=>{
  const s=play(openStay(2,"kitchen",4),k,k,k).stay,send=vi.fn();
  render(<Workshop s={s} t={en} send={send}/>);
  const album=within(screen.getByRole("region",{name:"Part album"}));
  fireEvent.click(album.getByRole("button",{expanded:false}));
  expect(album.getAllByRole("button",{name:/ · Fitted$/})).toHaveLength(4);
  fireEvent.click(album.getByRole("button",{name:/Night cart.*Fitted/}));
  const card=album.getByRole("article");
  expect(card).toHaveTextContent("Last hit here #2");
  expect(card).toHaveTextContent("Part +36");
  expect(within(card).queryByRole("button")).toBeNull();
  expect(send).not.toHaveBeenCalled();
});

it("puts the inspected device first, reading the settled trigger, not a preview or its recheck bonus",()=>{
  const s=play(openStay(37,"kitchen"),k,k,k,{type:"install",part:"lacquer",paint:"dab"},pull);
  expect(preview(s.stay,2).payout).toBe(15);
  const send=vi.fn();
  const plate=()=>screen.getByRole("article",{name:"黄铜漆"});
  const view=render(<Workshop s={s.stay} t={zh} send={send} focusSlot={0}/>);
  expect(plate()).toBe(view.container.firstElementChild!.firstElementChild);
  expect(plate()).toHaveTextContent("本房还没触发过");
  expect(plate()).toHaveTextContent("拨进来的水果");
  const actual=play(s,{type:"collect",action:2});
  const saved=restore(JSON.stringify(actual.book));
  view.rerender(<Workshop s={saved.stay} t={zh} send={send} focusSlot={0}/>);
  expect(view.container.querySelectorAll('[data-chime-device="lacquer"]')).toHaveLength(1);
  expect(plate()).toHaveTextContent("点漆 · 本回合已用");
  expect(plate()).toHaveTextContent("本房最近触发 #4");
  expect(plate()).toHaveTextContent("点漆补铃");
  expect(plate()).toHaveTextContent("无直接加分");
  expect(plate()).not.toHaveTextContent("+15");
  const garden=play(saved,k,k,pay,next);
  view.rerender(<Workshop s={garden.stay} t={zh} send={send} focusSlot={0}/>);
  expect(plate()).toHaveTextContent("本房还没触发过");
  expect(send).not.toHaveBeenCalled();
});

it("reads the latest hit by device and shows only that part’s award even on a multi-hit spin",()=>{
  const s=play(openStay(2,"kitchen",4),k,k,k).stay;
  expect(s.spins[1]!.payout).toBe(360);
  const send=vi.fn();
  const view=render(<Workshop s={s} t={en} send={send} focusSlot={3}/>);
  const plate=screen.getByRole("article",{name:"Afterglow"});
  expect(plate).toHaveTextContent("Last hit here #2");
  expect(plate).toHaveTextContent("Part +24");
  expect(plate).not.toHaveTextContent("+360");
  expect(view.container.textContent).not.toMatch(/\p{Script=Han}/u);
  expect(send).not.toHaveBeenCalled();
});

it("shows all fitted sprites on an ordinary or invalid opening and keeps swaps explicit",()=>{
  const s=play(openStay(5,"kitchen",4),k,k,k,{type:"install",part:"twins",slot:2},k,k,k).stay;
  const send=vi.fn();
  const view=render(<Workshop s={s} t={en} send={send}/>);
  const strip=()=>screen.getByRole("group",{name:"Inspect fitted parts"});
  expect(strip().querySelectorAll("[data-chime-device]")).toHaveLength(4);
  view.rerender(<Workshop s={s} t={en} send={send} focusSlot={-1}/>);
  fireEvent.click(within(strip()).getByRole("button",{name:/Inspect slot 3/}));
  const inspected=screen.getByRole("article",{name:"Twin stem"});
  expect(inspected).toHaveTextContent("Slot 03");
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(within(inspected).getByRole("button",{name:"Replace slot 3"}));
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:/^Second voice/}));
  expect(send).toHaveBeenCalledExactlyOnceWith({type:"swap",index:0,slot:2});
});

it("keeps the original c9 rule on an unversioned ticket",()=>{
  const old=restore(JSON.stringify({...openStay(4,"kitchen").book,rules:undefined}));
  const s=play(old,k,k,k,{type:"install",part:"twins"}).stay;
  render(<Workshop s={s} t={zh} send={vi.fn()} focusSlot={0}/>);
  expect(screen.getByRole("article")).toHaveTextContent("拨齿也算");
});
