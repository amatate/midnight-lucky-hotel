import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { begin, royalNotchTrial, step, total, type Command, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { FeePlan } from "@/chime/feedback/FeePlan";
import { checkout, royalNotchCost } from "@/chime/keepsakes/checkout";
import { Departure } from "@/chime/keepsakes/Departure";
import { Bill } from "@/chime/Panels";
import { Handover } from "@/chime/story/Handover";
import type { Action, Part } from "@/chime/types";

afterEach(cleanup);
const hold = "keep", pull = { type: "pull" } as const;
const pay = { type: "pay", index: 0 } as const, up = { type: "next" } as const;
const fit = (part: Part | null): Command => ({ type: "install", part });
const pass = fit(null), change = { type: "contract" } as const;
const play = (s: Stay, ...moves: (Command | Action)[]) =>
  moves.reduce<Stay>((stay, move) => typeof move === "object" ? step(stay, move)
    : step(step(stay, pull), { type: "collect", action: move }), s);

// Seed 28 supports all three finishes from the same untouched final break.
const arrival = play(begin(28, "security"),
  hold,hold,hold,fit("rivet"),2,hold,hold,pay,up,
  hold,hold,1,fit("sugar"),2,hold,hold,fit("watchmaker"),hold,hold,1,pay,up,
  hold,1,hold,fit("echo"),hold,1,hold,pay,up,
  change,2,hold,hold,change,pass,2,hold,hold,pay,up,
  1,{type:"record",index:0},hold,hold,pass,1,hold,hold,pass,1,hold,hold,pay,up,
  1,hold,hold,pass,1,hold,hold,pay,up);
const rest = play(arrival, 1,hold,hold,pass,hold,0,hold);
const pending = play(rest, pass,0,hold,pull);

it("describes the option at entry and the last fitting, not after a redraw or on older rules", () => {
  const t = translateFor(false);
  const view = render(<FeePlan s={arrival} t={t}/>);
  expect(view.container).toHaveTextContent("100 旅费换备用齿");
  view.rerender(<FeePlan s={rest} t={t}/>);
  expect(view.container).toHaveTextContent("重抽、换齿、补差只能选一项");
  view.rerender(<FeePlan s={{...rest, rules:9}} t={t}/>);
  expect(view.container).not.toHaveTextContent("备用齿");
  view.rerender(<FeePlan s={{...rest, bag:99}} t={t}/>);
  expect(view.container).not.toHaveTextContent("备用齿");
  view.rerender(<FeePlan s={{...rest, exchanged:true}} t={t}/>);
  expect(view.container).toHaveTextContent("不能补款或换齿");
});

it.each([false,true])("lists the spare once, from bill through the final bag (english=%s)", english => {
  const t = translateFor(english);
  expect(royalNotchCost(royalNotchTrial(pending)!)).toBe(0);
  const bill = step(pending, {type:"collect",action:0,royalNotch:true});
  expect([pending.bag, bill.bag, total(bill)]).toEqual([783,683,1880]);
  const view = render(<Bill s={bill} t={t} send={vi.fn()} active={false}/>);
  const charge = english ? "Spare notch · Bag −100" : "末盘备用齿 · 旅费 −100";
  expect(view.container).toHaveTextContent(charge);
  expect(view.container).toHaveTextContent(english ? "No top-up · After payment +130" : "不再补差 · 交费后入袋 +130");
  expect(view.container).toHaveTextContent(english ? /Bag after payment\s*813/ : /交付后旅费\s*813/);
  const paid = step(bill, pay);
  view.rerender(<Handover s={paid} t={t}>{null}</Handover>);
  expect(view.container).toHaveTextContent(charge);
  expect(view.container).toHaveTextContent(english ? "Credited +130" : "已入袋 +130");
  expect(view.container).toHaveTextContent(english ? "Travel bag 813" : "旅费余额 813");
  const left = step(paid, {type:"leave"});
  expect(checkout(left)).toMatchObject({inflow:913, royalNotch:100, topups:0, exchanges:0, spent:100, bag:813});
  view.rerender(<Departure s={left} t={t} onReplay={vi.fn()} onSave={vi.fn()}/>);
  fireEvent.click(screen.getByText(english ? "How the bag adds up" : "旅费怎么算？"));
  expect(view.container).toHaveTextContent(english ? /Royal · spare notch\s*−100/ : /皇家末盘备用齿\s*−100/);
  expect(view.container).toHaveTextContent("913 − 0 − 0 − 100 = 813");
});

it("never calls an ordinary top-up or a naturally available nudge a spare notch", () => {
  const topUp = play(rest, pass,hold,1,hold);
  const normal = play(rest, pass,hold,hold,0);
  expect(checkout(step(topUp, pay))).toMatchObject({topups:10, royalNotch:0, exchanges:0, bag:773});
  expect(checkout(step(normal, pay))).toMatchObject({topups:0, royalNotch:0, exchanges:0, bag:823});
  for (const bill of [topUp, normal]) {
    const t = translateFor(false);
    const view = render(<Bill s={bill} t={t} send={vi.fn()} active={false}/>);
    expect(view.container).not.toHaveTextContent("备用齿");
    view.rerender(<Handover s={step(bill,pay)} t={t}>{null}</Handover>);
    expect(view.container).not.toHaveTextContent("备用齿");
    view.unmount();
  }
});
