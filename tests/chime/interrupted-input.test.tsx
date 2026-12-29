import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PullLever } from "@/app/components/PullLever";
import { ChimeDrums } from "@/chime/ChimeDrums";
import { playLeverDetentTone } from "@/presentation/audio";
import { vibrateLeverDetent } from "@/presentation/haptics";

vi.mock("@/presentation/audio",()=>({playLeverDetentTone:vi.fn(),unlockAudio:vi.fn()}));
vi.mock("@/presentation/haptics",()=>({vibrateLeverDetent:vi.fn()}));
afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();vi.clearAllMocks()});

const start={pointerId:2,isPrimary:true,pointerType:"touch",button:0,clientY:150,clientX:50};
const pull={...start,clientY:280};
const swipe={...start,clientY:65};
function interrupt(cause:string,target:HTMLElement){
  if(cause==="capture")fireEvent.lostPointerCapture(target,start);
  else if(cause==="hidden"){
    const hidden=vi.spyOn(document,"hidden","get").mockReturnValue(true);
    fireEvent(document,new Event("visibilitychange"));
    hidden.mockReturnValue(false);
    fireEvent(document,new Event("visibilitychange"));
  }else fireEvent(window,new Event(cause));
}

it.each(["blur","hidden","pagehide","capture"])("aborts an unfinished lever pull on %s, admitting a fresh pull",cause=>{
  const onPull=vi.fn();
  render(<PullLever onPull={onPull} reducedMotion={false}/>);
  const track=screen.getByTestId("pull-gesture");
  fireEvent.pointerDown(track,start);
  fireEvent.pointerMove(track,{...start,clientY:200});
  interrupt(cause,track);
  fireEvent.pointerUp(track,pull);
  expect(onPull).not.toHaveBeenCalled();
  expect(playLeverDetentTone).not.toHaveBeenCalled();
  expect(vibrateLeverDetent).not.toHaveBeenCalled();
  expect(track).toHaveAttribute("data-pull-progress","0");
  fireEvent.pointerDown(track,{...start,pointerId:3});
  fireEvent.pointerUp(track,{...pull,pointerId:3});
  expect(onPull).toHaveBeenCalledOnce();
  expect(playLeverDetentTone).toHaveBeenCalledOnce();
  expect(vibrateLeverDetent).toHaveBeenCalledOnce();
});

it("does not arm a pull with the right mouse button or a secondary touch",()=>{
  const onPull=vi.fn();
  render(<PullLever onPull={onPull} reducedMotion/>);
  const track=screen.getByTestId("pull-gesture");
  for(const gesture of [{pointerType:"mouse",button:2,isPrimary:true},{pointerType:"touch",button:0,isPrimary:false}]){
    fireEvent.pointerDown(track,{...start,...gesture});
    fireEvent.pointerUp(track,{...pull,...gesture});
  }
  expect(onPull).not.toHaveBeenCalled();
});

it("does not start one roll with the button and bank the next one with a drag still down",()=>{
  vi.useFakeTimers();
  const onPull=vi.fn();
  render(<PullLever onPull={onPull} reducedMotion/>);
  const track=screen.getByTestId("pull-gesture");
  fireEvent.pointerDown(track,start);
  fireEvent.click(screen.getByRole("button"));
  expect(onPull).not.toHaveBeenCalled();
  act(()=>vi.advanceTimersByTime(500));
  fireEvent.pointerUp(track,pull);
  expect(onPull).toHaveBeenCalledOnce();
});

it("drops a delayed button click after losing focus, while keyboard activation stays available",()=>{
  const onPull=vi.fn();
  render(<PullLever onPull={onPull} reducedMotion/>);
  const key=screen.getByRole("button");
  fireEvent.pointerDown(key,start);
  fireEvent(window,new Event("blur"));
  fireEvent.click(key,{detail:1});
  expect(onPull).not.toHaveBeenCalled();
  fireEvent.click(key,{detail:0});
  expect(onPull).toHaveBeenCalledOnce();
});

it("recovers from a failed capture after leaving the track, then accepts a normal mouse drag",()=>{
  const onPull=vi.fn();
  render(<PullLever onPull={onPull} reducedMotion={false}/>);
  const track=screen.getByTestId("pull-gesture");
  Object.defineProperty(track,"setPointerCapture",{value:()=>{throw Error("capture unavailable")}});
  fireEvent.pointerDown(track,start);
  fireEvent.pointerOut(track,{...start,relatedTarget:document.body});
  fireEvent.pointerUp(track,pull);
  expect(onPull).not.toHaveBeenCalled();
  fireEvent.pointerDown(track,{...start,pointerType:"mouse"});
  fireEvent.pointerUp(track,{...pull,pointerType:"mouse"});
  expect(onPull).toHaveBeenCalledOnce();
});

const props={grid:[["cherry","bell","lemon"],["bell","lemon","cherry"],["lemon","cherry","bell"]],
  spinning:false,spinId:1,lightweight:true,reducedMotion:true,highlighted:[],preview:null,english:true} as const;
it.each(["blur","hidden","pagehide","capture"])("discards a reel swipe and delayed click interrupted by %s",cause=>{
  const onColumn=vi.fn(),onSwipe=vi.fn();
  render(<ChimeDrums {...props} onColumn={onColumn} onSwipe={onSwipe}/>);
  const reel=screen.getByRole("button",{name:/Reel 1/});
  fireEvent.pointerDown(reel,start);
  interrupt(cause,reel);
  fireEvent.pointerUp(reel,swipe);
  fireEvent.click(reel,{detail:1});
  expect(onSwipe).not.toHaveBeenCalled();
  expect(onColumn).not.toHaveBeenCalled();
  fireEvent.pointerDown(reel,start);
  fireEvent.pointerUp(reel,swipe);
  fireEvent.lostPointerCapture(reel,start);
  fireEvent.click(reel,{detail:1});
  expect(onSwipe).toHaveBeenCalledExactlyOnceWith(0);
  expect(onColumn).not.toHaveBeenCalled();
  fireEvent.click(reel,{detail:0});
  expect(onColumn).toHaveBeenCalledExactlyOnceWith(0);
});

it("does not treat another finger being cancelled as the active reel finger",()=>{
  const onColumn=vi.fn(),onSwipe=vi.fn();
  render(<ChimeDrums {...props} onColumn={onColumn} onSwipe={onSwipe}/>);
  const reel=screen.getByRole("button",{name:/Reel 1/});
  fireEvent.pointerDown(reel,start);
  fireEvent.pointerCancel(reel,{...start,pointerId:3,isPrimary:false});
  fireEvent.pointerUp(reel,swipe);
  expect(onSwipe).toHaveBeenCalledExactlyOnceWith(0);
});

it("keeps normal taps after automatic capture loss and drops presses from a dismissed panel",()=>{
  const onColumn=vi.fn(),onSwipe=vi.fn();
  const drums=<ChimeDrums {...props} onColumn={onColumn} onSwipe={onSwipe}/>;
  const {rerender}=render(drums);
  const button=()=>screen.getByRole("button",{name:/Reel 2/});
  const reel=button();
  fireEvent.pointerDown(reel,start);
  fireEvent.pointerUp(reel,{...start,clientY:145});
  fireEvent.lostPointerCapture(reel,start);
  fireEvent.click(reel,{detail:1});
  expect(onColumn).toHaveBeenCalledExactlyOnceWith(1);
  fireEvent.pointerDown(reel,start);
  rerender(<ChimeDrums {...props}/>);
  rerender(drums);
  fireEvent.pointerUp(button(),swipe);
  fireEvent.click(button(),{detail:1});
  expect(onColumn).toHaveBeenCalledOnce();
  expect(onSwipe).not.toHaveBeenCalled();
});
