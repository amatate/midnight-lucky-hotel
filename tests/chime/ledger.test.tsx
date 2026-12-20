import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BreakRoom, Facts, Workshop } from "@/chime/Panels";
import { begin, type Ticket } from "@/chime/campaign";
import { rule, translateFor } from "@/chime/copy";
import { comparison, eventNote, orderNote } from "@/chime/feedback/ledger";
import { score } from "@/chime/score";
import type { Action, Machine } from "@/chime/types";
import type { StopSet } from "@/core/types";

afterEach(cleanup);
const zh=translateFor(false), en=translateFor(true);
const stop:StopSet=[0,0,0];
function ticket(before:Machine, action:Action="keep", ordinal=1):Ticket {
  const {machine:_,...result}=score(before,stop,action,10,ordinal%3===0,null,true);
  return {...result,action,before,ordinal,stops:stop,gear:true,lamp:null};
}
const cherries:Machine={...begin(1).machine,reels:[["cherry","cherry","cherry"],["cherry","cherry","cherry"],["cherry","cherry","cherry"]]};

it("reports progress, jar opening and held charges without counting a bonus twice",()=>{
  const spin=ticket({...cherries,parts:["twins","pastry","curtain","supper"]});
  const view=render(<Facts spin={spin} t={zh}/>);
  expect(view.container).toHaveTextContent("果酱 1 → 2/3");
  expect(view.container).toHaveTextContent("满三格，开桶");
  expect(view.container).toHaveTextContent("下转拨入水果变百搭");
  expect(view.container).toHaveTextContent("本回合已送餐");
  expect(view.container.textContent).not.toContain("+0");
  const paid = Array.from(view.container.querySelectorAll(".cl-row strong"),e=>Number(e.textContent));
  expect(paid.reduce((sum,x)=>sum+x,0)).toBe(spin.payout);
  view.rerender(<Facts spin={spin} t={en}/>);
  expect(view.container.textContent).not.toMatch(/\p{Script=Han}/u);
});

it("splits permanent changes from next-spin effects and only reports the recheck increase",()=>{
  const spin=ticket({...cherries,parts:["infection","lacquer","echo"],reels:[
    ["lemon","cherry","blank"],["lemon","lemon","blank"],["lemon","lemon","blank"]
  ]});
  const notes=spin.effects.map(e=>eventNote(zh,spin,e)).join("/");
  expect(notes).toContain("第1轮中 · 永久变柠檬");
  expect(notes).toContain("第2轮上 · 下转起改为铃");
  expect(notes).toContain("只补连线差额");
  expect(notes).toContain("改图案后添了新线");
});

it("shows the real nudge restrictions and pending meal, sugar, tart, and bell",()=>{
  const s=begin(5,"security");
  s.machine={...s.machine, parts:["sugar","pastry","supper","hymn"], sugar:2, pastry:true, hymn:true,meal:"other"};
  const view=render(<Workshop s={s} send={vi.fn()} t={zh}/>);
  for (const value of ["糖 2/3","下一转拨入水果","铃、7、百搭","下一转找 7"]) expect(view.container).toHaveTextContent(value);
  expect(rule(zh,"twins",9)).toContain("拨齿也算");
  expect(rule(zh,"twins",10)).toContain("不拨齿");
  expect(rule(en,"chapel",9)).not.toContain("diagonal");
  expect(rule(en,"chapel",10)).toContain("diagonal");
  expect(orderNote(zh,{...cherries,parts:["pastry","twins"]})).toContain("点心接不到");
  view.rerender(<Workshop s={{...s,machine:{...s.machine,core:"repair",silver:2}}} send={vi.fn()} t={zh}/>);
  expect(view.container).toHaveTextContent("焊满 · 再中铃线 +8");
});

it("compares the same starting meter, action and reel stops in both builds without committing either",()=>{
  const s=begin(3,"kitchen");
  s.phase="rest";
  s.machine=cherries;
  s.spins=[1,2,3].map(i=>ticket(cherries,"keep",i));
  const old=structuredClone(s);
  const proposed={...cherries, parts:["lacquer"] as const};
  const cmp=comparison(s,proposed,"lacquer")!.rows[0]!;
  expect(cmp.from.payout).toBe(cmp.to.payout);
  expect(cmp.event?.source).toBe("lacquer");
  expect(eventNote(en,cmp.to,cmp.event!)).toContain("Bell on strip from next spin");
  const second=comparison(s,proposed,"lacquer")!.rows[1]!;
  expect(second.to.before.reels).not.toEqual(second.from.before.reels);
  expect(s).toEqual(old);
  const changed=comparison({...s,machine:{...cherries,parts:["curtain"]}},proposed,"lacquer")!.rows[0]!;
  expect(changed.changed).toEqual([{source:"curtain",amount:6}]);
  expect(changed.from.payout-changed.to.payout).toBe(6);
});

it("warns which spare will be displaced before sending an existing install command",()=>{
  const s=begin(7);
  s.phase="rest";s.machine={...cherries,parts:["curtain","warmth"]};s.bench=["echo","supper"];
  s.spins=[ticket(s.machine)];
  const send=vi.fn();
  const view=render(<BreakRoom s={s} t={zh} send={send}/>);
  fireEvent.click(view.container.querySelector(".c-offers button")!);
  expect(screen.getByText(/移除旧备件/)).toHaveTextContent("夜班餐车");
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(view.container.querySelector(".c-sample .c-gold")!);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({type:"install",slot:0}));
});
