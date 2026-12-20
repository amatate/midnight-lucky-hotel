import {act,renderHook} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {frameProbe,LIGHT_DRUM_KEY,useDrumBudget} from "@/chime/feedback/motion-budget";

afterEach(()=>{
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.removeItem(LIGHT_DRUM_KEY);
});

it("requires sustained pressure, not a 30Hz cap or an isolated stall",()=>{
  for(const dt of [8.33,16.67,33.34]){
    const probe=frameProbe();
    for(let n=0;n<100;n++) expect(probe(n*dt+(n>8?340:0))).toBe(false);
  }
  const probe=frameProbe();
  for(let n=0;n<9;n++)expect(probe(n*50)).toBe(false);
  expect(probe(450)).toBe(true);
});

function frames(){
  let cb:FrameRequestCallback|undefined;
  vi.stubGlobal("requestAnimationFrame",vi.fn((next:FrameRequestCallback)=>{cb=next;return 1}));
  vi.stubGlobal("cancelAnimationFrame",vi.fn(()=>{cb=undefined}));
  return ()=>{for(let i=0;i<16;i++)cb?.(i*56)};
}

it("defers switching to the end of the spin, never persists automatic choices, and honors opt-out",()=>{
  const tick=frames();
  const view=renderHook((rolling:boolean)=>useDrumBudget(rolling,false),{initialProps:true});
  act(tick);
  expect(view.result.current.lightweight).toBe(false);
  view.rerender(false);
  expect(view.result.current.automatic).toBe(true);
  expect(localStorage.getItem(LIGHT_DRUM_KEY)).toBeNull();
  act(()=>view.result.current.select(false));
  expect(view.result.current.lightweight).toBe(false);
  act(()=>view.result.current.select(true));
  expect(localStorage.getItem(LIGHT_DRUM_KEY)).toBe("1");
  view.unmount();
  const next=renderHook(()=>useDrumBudget(true,false));
  expect(next.result.current).toMatchObject({lightweight:true,automatic:false});
  next.unmount();
});

it("discards a backgrounded sample and never probes reduced motion",()=>{
  const tick=frames();
  const view=renderHook((rolling:boolean)=>useDrumBudget(rolling,false),{initialProps:true});
  window.dispatchEvent(new Event("pagehide"));
  act(tick);
  view.rerender(false);
  expect(view.result.current.automatic).toBe(false);
  view.unmount();
  vi.clearAllMocks();
  renderHook(()=>useDrumBudget(true,true)).unmount();
  expect(requestAnimationFrame).not.toHaveBeenCalled();
});
