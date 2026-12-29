import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { begin, cleared, preview, projectTicket, step, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { Clockwork } from "@/chime/feedback/Clockwork";
import { eventNote, partStatus } from "@/chime/feedback/ledger";
import { tartCue } from "@/chime/feedback/status";
import type { Action } from "@/chime/types";

const zh = translateFor(false), en = translateFor(true);
const draw = (s: Stay) => step(s, {type:"pull"});
const hold = (s: Stay) => step(draw(s), {type:"collect",action:"keep"});
const project = (s: Stay, action: Action) => projectTicket(s, action, preview(s,action));
function seedThree() {
  const rest = hold(hold(hold(begin(3))));
  return step(rest, {type:"install", part:"pastry"});
}
afterEach(cleanup);

it("warns before spending the last notch to open the vat, and again on the one unusable spin", () => {
  const pending = draw(seedThree());
  const before = structuredClone(pending);
  const next = project(pending, 0);
  const ticket = next.spins.at(-1)!;
  expect(next.machine.pastry).toBe(true);
  expect(next.gear).toBe(false);
  const cue = tartCue(pending,zh,next);
  expect(cue?.text).toContain("下转无齿");
  expect(eventNote(zh,ticket,ticket.effects.find(e=>e.source==="pastry")!)).toBe(cue?.text);
  render(<Clockwork machine={pending.machine} preview={next.machine} hits={ticket.effects}
    tart={cue} t={zh} disabled={false} banking={false} onInspect={vi.fn()}/>);
  const part = screen.getByRole("button",{name:"发条点心"});
  expect(part).toHaveTextContent("无齿");
  expect(part).toHaveAttribute("aria-description",cue!.text);
  expect(pending).toEqual(before);

  const banked = step(pending,{type:"collect",action:0});
  expect(partStatus(en,banked.machine,"pastry",banked)).toContain("No notch next spin");
  const blocked = draw(banked), expired = project(blocked,"keep");
  expect(tartCue(blocked,zh,expired)?.text).toContain("本转无齿");
  expect(expired.machine.pastry).toBe(false);
  expect(tartCue(expired,zh)).toBeNull();
});

it("uses the banked notch for a held spin, and the refill for the third ticket", () => {
  const fitted = seedThree();
  const available: Stay = {...draw(fitted),pending:[1,0,0]};
  const kept = project(available,"keep");
  expect(kept.gear).toBe(true);
  expect(tartCue(available,zh,kept)?.text).toContain("下一转拨入水果");
  const spent = {...available, gear:false};
  expect(tartCue(spent,zh,project(spent,"keep"))?.text).toContain("下转无齿");
  const third: Stay = {...available,spins:fitted.spins.slice(0,2),pending:[0,1,0]};
  const fresh = project(third,2);
  expect(fresh.phase).toBe("rest");
  expect(fresh.gear).toBe(true);
  expect(tartCue(third,en,fresh)?.text).toContain("Notch refills");
});

it("reserves the first spin upstairs only for a cleared room below the top floor", () => {
  const fitted = seedThree();
  const final: Stay = {
    ...draw(hold(hold(fitted))), pending:[0,1,0], machine:fitted.machine
  };
  const bill = project(final,2);
  expect(cleared(bill)).toBe(true);
  expect(tartCue(final,zh,bill)?.text).toContain("上楼首转");
  const next = step(step(bill,{type:"pay",index:0}),{type:"next"});
  expect(next.gear && next.machine.pastry).toBe(true);
  const poor = {...bill,spins:bill.spins.map(s=>({...s,payout:0}))};
  expect(tartCue(poor,zh)?.text).toContain("不结转");
  expect(tartCue({...bill,room:6},en)?.text).toContain("won’t carry");
});

it("does not ask the paid Garden key for a second top-up before carrying the tart upstairs", () => {
  const round = (s:Stay) => hold(hold(hold(s)));
  const pass = (s:Stay) => step(s,{type:"install",part:null});
  const pay = (s:Stay) => step(s,{type:"pay",index:0});
  const garden = step(pay(round(pass(round(begin(88))))),{type:"next"});
  const bill = round(step(round(pass(round(garden))),{type:"install",part:"pastry"}));
  expect(bill).toMatchObject({room:1,phase:"bill",bag:27,machine:{pastry:true}});
  const paid = pay(bill);
  expect(paid.cards.at(-1)).toMatchObject({total:200,topup:20});
  expect(paid.bag).toBe(7);
  expect(partStatus(zh,paid.machine,"pastry",paid)).toContain("上楼首转");
  expect(tartCue(paid,en)).toEqual(tartCue(bill,en));
  expect(tartCue(step(paid,{type:"leave"}),en)?.text).toContain("won’t carry");
  const first = draw(step(paid,{type:"next"}));
  expect(first.room).toBe(2);
  expect(preview(first,1).effects.some(e=>e.source==="pastry")).toBe(true);
});
