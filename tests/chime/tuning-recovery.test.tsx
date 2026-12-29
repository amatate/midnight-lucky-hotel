/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import { score } from "@/chime/score";
import { TuningBench } from "@/chime/TuningBench";
import { tune } from "@/chime/tuning";
import { newMachine, type Machine } from "@/chime/types";

const kitchen=newMachine("kitchen",BASE_REELS);
const painted=score({...kitchen,parts:["lacquer"]},[0,1,1],"keep",10,true,null).machine;
const twice=score(painted,[1,0,2],"keep",10,true,null).machine;
const reset={kind:"reset",reel:1} as const;
afterEach(cleanup);

it("previews a real two-round paint loss and waits for explicit confirmation",()=>{
  const onApply=vi.fn(), before=structuredClone(twice);
  render(<TuningBench machine={twice} english={false} onApply={onApply}/>);
  const offer=screen.getByRole("button",{name:/预览还原/});
  expect(offer).toHaveTextContent("中轮水果 5/12");
  fireEvent.click(offer);
  expect(screen.getByRole("button",{name:"第 2 轮",pressed:true})).toBeVisible();
  expect(screen.getByRole("button",{name:"退磁器",pressed:true})).toBeVisible();
  const preview=screen.getByRole("status");
  expect(preview).toHaveTextContent("中轮水果 5/12 → 7/12");
  expect(preview).toHaveTextContent("消耗一次强化，清除中轮的所有改动");
  expect(preview).toHaveTextContent(/黄铜漆仍装着.*铃铛/);
  expect(twice).toEqual(before);
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:/确认使用 · 退磁器/}));
  expect(onApply).toHaveBeenCalledExactlyOnceWith(reset);
  const restored=tune(twice,reset)!;
  expect(restored.reels).toEqual(BASE_REELS);
  expect(score(restored,[0,1,1],"keep",10,true,null).machine.reels).toEqual(painted.reels);
});

it("offers a neutral comparison for intentionally shortened tape and clears the shortcut on close",async()=>{
  const trim={kind:"trim",reel:1,index:0} as const;
  const cut=tune(tune(kitchen,trim)!,trim)!;
  const onApply=vi.fn();
  render(<TuningBench machine={cut} english onApply={onApply}/>);
  const offer=screen.getByRole("button",{name:/Middle reel fruit 5\/10.*Preview reset/});
  fireEvent.click(offer);
  expect(screen.getByRole("status")).toHaveTextContent(/5\/10 → 7\/12.*one upgrade.*clears all edits/);
  expect(screen.getByRole("status")).not.toHaveTextContent(/paint/i);
  fireEvent.click(screen.getByRole("button",{name:"Reel 3"}));
  fireEvent.click(screen.getByRole("button",{name:"Copy"}));
  fireEvent.click(offer);
  expect(screen.getByRole("button",{name:"Reset",pressed:true})).toBeVisible();
  expect(screen.getByRole("button",{name:"Reel 2",pressed:true})).toBeVisible();
  fireEvent.click(screen.getByText("Edit reel strips"));
  await waitFor(()=>expect(document.querySelector(".tune-tray")).toBeNull());
  fireEvent.click(screen.getByText("Edit reel strips"));
  expect(await screen.findByRole("button",{name:"Trim",pressed:true})).toBeVisible();
  expect(screen.getByRole("button",{name:/Apply/})).toBeDisabled();
  expect(onApply).not.toHaveBeenCalled();
});

it("leaves the normal bench alone in practice, other builds, or with fewer than two fruits missing",()=>{
  const onApply=vi.fn();
  const bench=(machine:Machine,sandbox=false)=><TuningBench machine={machine} english onApply={onApply} sandbox={sandbox}/>;
  const {rerender}=render(bench(twice,true));
  expect(screen.queryByRole("button",{name:/Preview reset/})).toBeNull();
  for(const machine of [kitchen,painted,{...twice,core:"repair" as const}]){
    rerender(bench(machine));
    expect(screen.queryByRole("button",{name:/Preview reset/})).toBeNull();
  }
  rerender(bench(twice));
  fireEvent.click(screen.getByRole("button",{name:/Preview reset/}));
  expect(screen.getByRole("status")).toHaveTextContent(/Brass paint stays fitted/);
  rerender(bench({...twice,core:"repair"}));
  expect(screen.getByRole("button",{name:/Apply/})).toBeDisabled();
  rerender(bench(twice));
  expect(screen.getByRole("button",{name:/Apply/})).toBeDisabled();
  fireEvent.click(screen.getByRole("button",{name:/Preview reset/}));
  rerender(bench(painted));
  expect(screen.getByRole("button",{name:/Apply/})).toBeDisabled();
  expect(onApply).not.toHaveBeenCalled();
});
