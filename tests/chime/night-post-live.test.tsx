/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { begin, preview, projectTicket, step, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { MissionPlate } from "@/chime/feedback/MissionPlate";
import { cityHint, cityView, postChoice, postOffer } from "@/chime/feedback/panorama";
import {openStay} from "@/chime/journal";
import {play,k,next,pay,pull} from "./royal-route";
import { NightPost } from "@/chime/keepsakes/NightPost";
import { Bill, BreakRoom } from "@/chime/Panels";
import type { Action } from "@/chime/types";

afterEach(cleanup);
const t=translateFor(false);
const draw=(s:Stay)=>step(s,{type:"pull"});
const bank=(s:Stay,action:Action="keep")=>step(draw(s),{type:"collect",action});
const project=(s:Stay,a:Action="keep")=>projectTicket(s,a,preview(s,a));
const round=(s:Stay)=>bank(bank(bank(s)));
const pass=(s:Stay)=>step(s,{type:"install",part:null});
const up=(s:Stay)=>step(step(s,{type:"pay",index:0}),{type:"next"});
function fullStay(){
  const garden=up(round(pass(round(begin(506)))));
  return up(round(pass(round(pass(round(garden))))));
}

it("shows both postmarks when even the high prize buys a Moon stamp",()=>{
  const city=play(openStay(33,"kitchen"),0,k,k,{type:"install",part:"infection"},k,k,k,pay,next,
    0,k,k,{type:"install",part:"twins"},2,k,k,{type:"install",part:"curtain"},k,0,k,pay,next,
    k,k,0,{type:"install",part:"pastry"},k,k,pull);
  const offer=postChoice(city.stay)!;
  expect(postOffer(offer,t)).toEqual([
    {action:0,label:"左 141",result:"月夜戳"},
    {action:2,label:"右 78",result:"破晓戳"}
  ]);
  expect(postOffer(offer,translateFor(true)).map(x=>x.result)).toEqual(["Moon stamp","Dawn stamp"]);
});

it("compares cash and windows on the same stops without banking either option",()=>{
  const s=draw(bank(bank(begin(15,"kitchen",2))));
  const before=structuredClone(s);
  const left=project(s,0),right=project(s,2);
  expect([left,right].map(x=>x.spins.at(-1)?.payout)).toEqual([132,168]);
  const {container,rerender}=render(<MissionPlate s={s} next={left} t={t}/>);
  expect(screen.getByRole("img")).toHaveAccessibleName(/3 → 5\/5.*待收 ↘ · ↗/);
  expect(container.querySelectorAll(".ct-sky [data-state=preview]")).toHaveLength(2);
  rerender(<MissionPlate s={s} next={right} t={t}/>);
  expect(container.querySelectorAll(".ct-sky [data-state=lit]")).toHaveLength(3);
  expect(container.querySelectorAll(".ct-sky [data-state=preview]")).toHaveLength(0);
  expect(cityHint(s,right,preview(s,"keep"),t)).toMatch(/复原可保月夜戳/);
  expect(s).toEqual(before);
});

it("distinguishes the fee gap from a possible top-up and counts repeat wins only once",()=>{
  const s=draw(fullStay());
  expect(cityView(s).proposed).toBeUndefined();
  const {container}=render(<MissionPlate s={s} next={project(s)} t={t}/>);
  expect(container).toHaveTextContent("收后差 162 · 可补 30");
  const second=draw(project(s));
  expect(project(second).spins[1]?.payout).toBe(18);
  expect(cityView(second,project(second))).toMatchObject({lit:["top"],fresh:[],count:1});
  expect(cityHint(second,project(second),null,t)).toMatch(/重复线/);
});

it("changes only the foil on the proof; an old slip never claims the whole street",()=>{
  const s=round(pass(round(fullStay())));
  const send=vi.fn();
  const {container,rerender}=render(<Bill s={s} send={send} t={t}/>);
  expect(container.querySelector(".c-bill-totals")).toHaveTextContent("已亮 5 扇窗");
  const slips=container.querySelectorAll(".c-ticket-picker button");
  expect(slips[3]).toHaveAttribute("aria-pressed","true");
  fireEvent.click(slips[5]!);
  expect(container.querySelector(".cp-post .cp-street-moon")).toBeTruthy();
  expect(container.querySelectorAll(".cp-post [data-state=lit]")).toHaveLength(5);
  fireEvent.click(slips[2]!);
  expect(container.querySelector(".cp-post")).toHaveTextContent("金窗 · 中排 · ↘ · ↗");
  expect(container.querySelectorAll(".cp-post [data-state=gold]")).toHaveLength(3);
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:/交房费 · 烫印第 3 盘/}));
  expect(send).toHaveBeenCalledExactlyOnceWith({type:"pay",index:2});
  rerender(<NightPost t={t} spin={s.spins[2]!} lit={undefined} paid/>);
  expect(container).toHaveTextContent("单票夜景");
  expect(container.querySelector(".cp-seal")).toBeNull();
});

it("lets the guest trace a third-slip loss back to the first slip before fitting",()=>{
  const s=round(begin(2,"kitchen",2)), send=vi.fn();
  const {container}=render(<BreakRoom s={s} send={send} t={t}/>);
  fireEvent.click(screen.getByRole("button",{name:/黄铜漆/}));
  expect(screen.getByRole("button",{name:/^点漆/})).toHaveAttribute("aria-pressed","true");
  fireEvent.click(screen.getByRole("button",{name:/^厚涂/}));
  expect(container.querySelector(".cp-gross")).toHaveTextContent("114 → 36");
  expect(container.querySelector(".cp-sum")).toHaveTextContent("2 → 1 · 不够两窗");
  expect(container.querySelector(".cp-receipt")).toHaveTextContent("此前 #1 触发黄铜漆");
  expect(container.querySelector(".cp-receipt")).toHaveTextContent("失去 ↗");
  fireEvent.click(container.querySelector(".cp-tabs button")!);
  expect(container.querySelector(".cp-receipt")).toHaveTextContent("#1 · 当前");
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:/装上并继续/}));
  expect(send).toHaveBeenCalledExactlyOnceWith({type:"install",part:"lacquer",slot:0});
});

it("explains an illegal bell replay instead of displaying made-up winnings",()=>{
  const s=bank(bank(bank(pass(round(begin(322,"chapel",4))))),"chime");
  const {container}=render(<BreakRoom s={s} send={vi.fn()} t={t}/>);
  fireEvent.click(screen.getByRole("button",{name:/柠檬菌/}));
  fireEvent.click(container.querySelector(".cl-replace button")!);
  expect(container).toHaveTextContent("无法照原样敲钟");
  expect(container.querySelector(".cp-proof")).toBeNull();
});
