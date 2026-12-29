/** @jsxImportSource react */
import {cleanup,render} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {begin,canExchange,step,total,type Stay} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {FeePlan,feePlan} from "@/chime/feedback/FeePlan";
import {BreakRoom} from "@/chime/Panels";

afterEach(cleanup);
const zh=translateFor(false), en=translateFor(true);
const start:Stay={...begin(5),room:6,bag:629};
const pull=(s:Stay)=>step(s,{type:"pull"});
const bank=(s:Stay)=>step(pull(s),{type:"collect",action:"keep"});

it("separates a large travel bag from the one-ticket allowance even with a pending spin",()=>{
  expect(feePlan(start)).toEqual({limit:100,required:1650,left:9,pace:184});
  const pending=pull(start);
  const view=render(<FeePlan s={pending} t={zh}/>);
  expect(view.container).toHaveTextContent("旅费 629 · 本房最多补 100");
  expect(view.container).toHaveTextContent("余 9 盘");
  expect(view.container).toHaveTextContent("得分尚未入账");
  expect(feePlan(pending)).toEqual(feePlan(start));
  const shortBag={...pending,bag:17};
  view.rerender(<FeePlan s={shortBag} t={en}/>);
  expect(view.container.textContent).not.toMatch(/\p{Script=Han}/u);
  expect(feePlan(shortBag).required).toBe(1733);
});

it("quotes the exact increase in points needed before the one redraw",()=>{
  const s=bank(bank(bank(start)));
  expect(canExchange(s)).toBe(true);
  const send=vi.fn();
  const view=render(<BreakRoom s={s} t={zh} send={send}/>);
  const required=1650-total(s);
  expect(view.container).toHaveTextContent("还需得分 "+required+" → "+(required+100));
  const exchanged=step(s,{type:"exchange"});
  expect(exchanged.bag).toBe(529);
  expect(feePlan(exchanged)).toMatchObject({left:6,limit:0,required:required+100});
  view.rerender(<FeePlan s={exchanged} t={zh}/>);
  expect(view.container).toHaveTextContent("不能补款");
  expect(send).not.toHaveBeenCalled();
});
