/** @jsxImportSource react */
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {begin,capacity} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {Clockwork} from "@/chime/feedback/Clockwork";

afterEach(cleanup);
const t=translateFor(false),en=translateFor(true);
const idle={hits:[],disabled:false,banking:false,t};
const button=(name:string|RegExp)=>screen.getByRole("button",{name});

it("reserves the real slots before fitting and leaves the lab rack alone",()=>{
  const s=begin(7,"kitchen");
  const onInspect=vi.fn();
  const props={...idle,machine:s.machine,onInspect};
  const view=render(<Clockwork {...props} sockets={capacity(s)}/>);
  expect(screen.getAllByRole("button")).toHaveLength(3);
  expect(button(/深夜厨房/).querySelector('[data-chime-device=kitchen] svg image')).not.toBeNull();
  fireEvent.click(button(/深夜厨房/));
  fireEvent.click(button(/空槽 1/));
  fireEvent.click(button(/空槽 2/));
  expect(onInspect.mock.calls).toEqual([[],[0],[1]]);
  view.rerender(<Clockwork {...props} sockets={3} t={en} machine={{...s.machine,parts:["twins"]}}/>);
  expect(screen.queryByRole("button",{name:/Empty slot 1/})).toBeNull();
  fireEvent.click(button("Twin stem"));
  expect(onInspect).toHaveBeenLastCalledWith(0);
  expect(button(/Empty slot 2/)).toBeEnabled();
  expect(button(/Empty slot 3/)).toBeEnabled();
  view.rerender(<Clockwork {...props}/>);
  expect(button(/改装台/)).toBeEnabled();
  expect(view.container.querySelector("[data-sockets]")).toBeNull();
});

it("uses the atlas for all four slots, retains inspection order and distinguishes preview from settlement",()=>{
  const s=begin(3,"chapel",4);
  const onInspect=vi.fn();
  const props={...idle,machine:s.machine,sockets:capacity(s),onInspect,
    hits:[{source:"chapel",amount:0},{source:"warmth",amount:24}] as const};
  const after={...s.machine,omen:1};
  const view=render(<Clockwork {...props} preview={after}/>);
  const ids=[...view.container.querySelectorAll("[data-chime-device]")].map(node=>node.getAttribute("data-chime-device"));
  expect(ids).toEqual(["chapel",...s.machine.parts]);
  expect(button(/小教堂.*预览/).querySelector('[data-light="incoming"]')).not.toBeNull();
  expect(button("余温杯")).toHaveAccessibleDescription("+24");
  fireEvent.click(button("余温杯"));
  expect(onInspect).toHaveBeenCalledWith(3);
  view.rerender(<Clockwork {...props} before={s.machine} machine={after} banking disabled/>);
  expect(view.container.querySelector('[data-banking] [data-switch="fill"]')).not.toBeNull();
  expect(view.container.querySelector("[data-forecast]")).toBeNull();
  expect(screen.getAllByRole("button")).toHaveLength(5);
  screen.getAllByRole("button").forEach(b=>expect(b).toBeDisabled());
});
