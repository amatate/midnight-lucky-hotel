import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Bill, BreakRoom, Workshop } from "@/chime/Panels";
import { begin } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { buildLink, roomLink } from "@/chime/feedback/build-links";
import { openStay } from "@/chime/journal";
import type { Machine } from "@/chime/types";
import { k, play } from "./royal-route";

afterEach(cleanup);
const zh=translateFor(false), en=translateFor(true);

it("updates the trial on slot changes; replacing the sugar cog breaks the tart link",()=>{
  const s=play(openStay(4,"security",4),k,k,k,{type:"install",part:"sugar",slot:0},k,k,k).stay;
  const send=vi.fn();
  const {container}=render(<BreakRoom s={s} t={en} send={send}/>);
  fireEvent.click(screen.getByRole("button",{name:/^Clockwork tart/}));
  const slots=container.querySelectorAll(".cl-replace button");
  fireEvent.click(slots[1]!);
  expect(container.querySelector(".cb-link")).toHaveTextContent("Sugared cog × Clockwork tart");
  fireEvent.click(slots[0]!);
  expect(container.querySelector(".cb-link")).toBeNull();
  expect(send).not.toHaveBeenCalled();
  expect(buildLink({...s.machine,parts:["pastry","sugar"]},10,en,"pastry")).toBeUndefined();
});

it("matches the actual technique, menu, core and rules, not stale modes",()=>{
  const m:Machine={...begin(6,"security").machine,parts:["rivet","echo"],rivetMode:"pin"};
  expect(buildLink(m,10,zh,"echo")?.name).toContain("回钉 × 复调针");
  expect(buildLink(m,9,zh,"echo")).toBeUndefined();
  expect(buildLink({...m,rivetMode:"loose"},10,zh,"echo")).toBeUndefined();
  expect(buildLink({...m,core:"kitchen"},10,zh,"echo")).toBeUndefined();
  const paint:Machine={...m,parts:["lacquer","echo"],paint:"dab"};
  expect(buildLink(paint,10,en,"echo")?.name).toContain("Dab × Second voice");
  expect(buildLink({...paint,paint:"coat"},10,en,"echo")).toBeUndefined();
  const cart:Machine={...m,core:"kitchen",parts:["twins","supper"]};
  expect(buildLink(cart,10,en,"supper")?.name).toContain("Twin stem × Night cart · Fruit");
  expect(buildLink({...cart,meal:"other"},10,en,"supper")).toBeUndefined();
});

it("shows a move for the inspected part without rewriting the machine",()=>{
  const s=begin(4,"kitchen",2),send=vi.fn();
  const {container}=render(<Workshop s={s} t={zh} focusSlot={1} send={send}/>);
  const cue=container.querySelector(".ci-plate .cb-link");
  expect(cue).toHaveTextContent("深夜厨房 × 夜班餐车 · 水果");
  expect(cue).toHaveTextContent("首条水果线");
  expect(send).not.toHaveBeenCalled();
});

it("highlights one real co-hit on the bill, never a sum or hits from different spins",()=>{
  const s=play(openStay(4,"kitchen"),k,k,k,{type:"install",part:"twins"},k,k,k).stay;
  const hit=roomLink(s,zh);
  expect(hit?.name).toBe("深夜厨房 × 双生枝");
  const spin=s.spins.find(x=>x.ordinal===hit!.ordinal)!;
  const half=(id:"twins"|"kitchen")=>({...spin,effects:spin.effects.filter(e=>e.source===id)});
  expect(roomLink({...s,spins:[half("twins"),{...half("kitchen"),ordinal:19}]},zh)).toBeUndefined();
  const {container}=render(<Bill s={{...s,machine:begin(7,"chapel").machine}} t={zh} send={vi.fn()}/>);
  expect(container.querySelector(".cb-hit")).toHaveTextContent(`#${spin.ordinal} · 同盘触发深夜厨房 × 双生枝`);
  expect(container.querySelector(".cb-hit")?.textContent).not.toContain("+");
  expect(container.querySelector(".c-ticket-picker [data-link]")).toHaveTextContent("#"+spin.ordinal);
});
