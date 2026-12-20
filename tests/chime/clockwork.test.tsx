import {cleanup, render, screen} from "@testing-library/react";
import {afterEach, expect, it, vi} from "vitest";
import {begin} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {Clockwork} from "@/chime/feedback/Clockwork";
import {receiptLine} from "@/chime/feedback/status";

const t=translateFor(false);
afterEach(cleanup);
it("keeps a permanent weld identified after banking; no phantom second weld or label",()=>{
  const before=begin(9,"repair").machine;
  const machine={...before,silver:1};
  const props={t,hits:[{source:"repair",amount:0}] as const,disabled:false,onInspect:vi.fn()};
  const view=render(<Clockwork {...props} machine={before} banking={false} preview={machine}/>);
  expect(screen.getByRole("button",{name:/预览 · 永久百搭/})).toBeVisible();
  expect(view.container.querySelectorAll('[data-light="incoming"]')).toHaveLength(1);
  view.rerender(<Clockwork {...props} machine={machine} banking before={before}/>);
  expect(screen.getByText("永久百搭")).toBeVisible();
  expect(view.container.querySelectorAll('[data-light="on"]')).toHaveLength(1);
  view.rerender(<Clockwork {...props} machine={machine} banking before={machine}/>);
  expect(screen.getByText("临时百搭")).toBeVisible();
  view.rerender(<Clockwork {...props} hits={[]} banking={false} machine={begin(9).machine}/>);
  expect(screen.getByRole("button",{name:"深夜厨房 · 果酱 1/3"})).toBeVisible();
});
it("adds money bonuses but not meter or mission triggers",()=>{
  expect(receiptLine([{source:"base",amount:36},{source:"supper",amount:12},
    {source:"lamp",amount:0},{source:"curtain",amount:12}],t)).toBe("连线 36 · 加成 +24");
});
