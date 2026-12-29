/** @jsxImportSource react */
import {cleanup,render,screen} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {canRing,preview,type Stay} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {Clockwork} from "@/chime/feedback/Clockwork";
import {openStay} from "@/chime/journal";
import type {Action} from "@/chime/types";
import {k,pass,play,pull,ring} from "./royal-route";

afterEach(cleanup);

function gauge(s:Stay,action:Action=k,english=false){
  const next=s.pending?preview(s,action):null;
  const last=s.spins.at(-1);
  return <Clockwork machine={s.machine} preview={next?.machine} before={last?.before}
    bell={{gear:s.gear,canRing:canRing(s),nudging:typeof action==="number"}}
    hits={next?.effects??last?.effects??[]} t={translateFor(english)}
    banking={!next} disabled={!next} onInspect={()=>{}}/>;
}

it("doesn't offer a ring on the 7 that would fill the bell only after banking",()=>{
  const third=play(openStay(2,"chapel"),k,k,pull);
  expect(preview(third.stay,k).grid.flat()).toContain("seven");
  expect(canRing(third.stay)).toBe(false);
  const view=render(gauge(third.stay));
  expect(screen.getByRole("button",{name:/钟声 1\/2 · 预览 · 收下蓄满/})).toBeVisible();
  const banked=play(third,{type:"collect",action:k});
  view.rerender(gauge(banked.stay));
  expect(screen.getByText("钟已满")).toBeVisible();
  const fourth=play(banked,pass,pull);
  view.rerender(gauge(fourth.stay));
  expect(screen.getByText("钟满等7")).toBeVisible();
  const spent=play(fourth,{type:"collect",action:1},pull);
  expect(preview(spent.stay,k).grid.flat()).toContain("seven");
  view.rerender(gauge(spent.stay));
  expect(screen.getByText("满·无齿")).toBeVisible();
});

it("separates ring availability, cancelling a nudge, a preview and the banked bonus",()=>{
  const fifth=play(openStay(2,"chapel"),k,k,k,pass,k,pull);
  expect(canRing(fifth.stay)).toBe(true);
  const view=render(gauge(fifth.stay,k,true));
  expect(screen.getByText("Ring now")).toBeVisible();
  view.rerender(gauge(fifth.stay,0,true));
  expect(screen.getByText("Undo: ring")).toBeVisible();
  view.rerender(gauge(fifth.stay,ring,true));
  expect(screen.getByRole("button",{name:/Chime 2\/2 · Preview · Try \+45/})).toBeVisible();
  const banked=play(fifth,{type:"collect",action:ring});
  view.rerender(gauge(banked.stay,k,true));
  expect(screen.getByRole("button",{name:/Chime 0\/2 · Rang \+45/})).toBeVisible();
});
