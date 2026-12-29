import {cleanup,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {openStay} from "@/chime/journal";
import {translateFor} from "@/chime/copy";
import {Host,greeting} from "@/chime/story/Host";
import {play,k,ring,next} from "./royal-route";

afterEach(cleanup);
const zh=translateFor(false);
const first=play(openStay(16,"kitchen"),k,k,k,{type:"core",core:"chapel"},{type:"install",part:"supper"},
  k,k,ring,{type:"pay",index:5},next,k,k,k);
const second=play(first,{type:"install",part:"curtain"},k,k,k);

it("moves on from the first double light, and recomputes the bill on redraw",()=>{
  const props={heading:"工房",letter:"没有标准答案",english:false,onRead:vi.fn(),t:zh};
  expect(greeting(first.stay,zh).text).toContain("第 1 盘");
  const {rerender}=render(<Host s={second.stay} {...props}/>);
  expect(screen.getByText(/最后三盘/)).toBeVisible();
  expect(screen.getByText("房费 138 / 220")).toBeVisible();
  expect(screen.getByText("补 20 后还差 62")).toBeVisible();
  const redrawn=play(second,{type:"exchange"});
  rerender(<Host s={redrawn.stay} {...props}/>);
  expect(screen.getByText("还差 82")).toBeVisible();
  expect(screen.queryByText(/补 20/)).toBeNull();
});

it("distinguishes fee coverage from the stamp at the Panorama break",()=>{
  const city=play(second,{type:"install",part:"warmth"},k,k,k,{type:"pay",index:8},next,2,k,k);
  render(<Host s={city.stay} heading="Fitting" letter="Post" english onRead={vi.fn()} t={translateFor(true)}/>);
  expect(screen.getByText("Fee 312 / 240")).toBeVisible();
  expect(screen.getByText("Fee covered")).toBeVisible();
  expect(screen.getByText(/moon on the envelope/i)).toBeVisible();
});
