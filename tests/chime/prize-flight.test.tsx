/** @jsxImportSource react */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {readFileSync} from "node:fs";
import { begin, step, type Print } from "@/chime/campaign";
import { PrizeFlight } from "@/chime/feedback/PrizeFlight";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import ChimeScreen from "@/chime/ChimeScreen";

vi.mock("@/app/components/HotelDrums",()=>({HotelDrums:()=>null}));
vi.mock("@/presentation/audio",()=>({
  playSfx:vi.fn(),playLeverDetentTone:vi.fn(),unlockAudio:vi.fn(),playMechanicalBed:vi.fn(()=>vi.fn())
}));

const flightCss=readFileSync("src/chime/feedback/prize-flight.css","utf8");
const ticket=step(step(begin(4),{type:"pull"}),{type:"collect",action:"keep"}).spins[0]!;
const tick=(ms:number)=>act(()=>vi.advanceTimersByTime(ms));
const coins=()=>screen.queryAllByTestId("coin-particle");
let hidden=false;
beforeEach(()=>{
  vi.useFakeTimers();
  hidden=false;
  vi.spyOn(document,"hidden","get").mockImplementation(()=>hidden);
  // Simulate a short 320px-wide phone. CoinBurst must convert from viewport
  // coordinates to the local cabinet, not the window or the score display.
  vi.spyOn(HTMLElement.prototype,"getBoundingClientRect").mockImplementation(function(this:HTMLElement){
    if(this.dataset.coinCabinet)return new DOMRect(8,56,304,480);
    if(this.dataset.coinSource)return new DOMRect(24,176,232,155);
    if(this.dataset.coinDestination)return new DOMRect(32,83,100,26);
    return new DOMRect();
  });
});
afterEach(()=>{
  cleanup();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();
});

function frame(ticket:Print,banking=true,disabled=false){
  return <div className="chime">
    <style>{flightCss}</style>
    <div data-coin-cabinet="true" className="c-cabinet">
      <button className="c-bill"><span><b data-coin-destination="true">Room</b></span></button>
      <div data-coin-source="true"/>
      <PrizeFlight ticket={ticket} bet={10} banking={banking} disabled={disabled}/>
    </div>
  </div>;
}

it("lands all 25 coins inside the bill before the ordinary reveal ends, below labels",()=>{
  render(frame({...ticket,payout:40}));
  const burst=screen.getByTestId("coin-burst"), layer=burst.parentElement!;
  expect(burst).toHaveAttribute("aria-hidden","true");
  expect(getComputedStyle(layer).pointerEvents).toBe("none");
  expect(getComputedStyle(layer).position).toBe("absolute");
  const bill=screen.getByRole("button",{name:"Room"});
  expect(Number(getComputedStyle(bill.firstElementChild!).zIndex)).toBeGreaterThan(Number(getComputedStyle(layer).zIndex));
  expect(burst).toHaveAttribute("data-source-x","132");
  expect(burst).toHaveAttribute("data-target-y","40");
  expect(coins()).toHaveLength(25);
  for(const coin of coins()){
    const value=(name:string)=>parseFloat(coin.style.getPropertyValue("--coin-"+name));
    expect(value("end-x")).toBeGreaterThan(24);
    expect(value("end-x")).toBeLessThan(124);
    expect(value("end-y")).toBeGreaterThan(27);
    expect(value("end-y")).toBeLessThan(53);
    expect(value("apex-y")).toBeGreaterThanOrEqual(7);
    expect(parseFloat(getComputedStyle(coin).animationDuration)+value("delay")).toBeLessThan(620);
  }
});

it("finishes one flight across the next pull and never replays the same bank",()=>{
  const view=render(frame(ticket,false));
  expect(coins()).toHaveLength(0);
  view.rerender(frame(ticket));
  expect(coins()).toHaveLength(8);
  const particle=coins()[0];
  tick(160);
  view.rerender(frame(ticket,false));
  tick(250);
  view.rerender(frame(ticket));
  expect(coins()[0]).toBe(particle);
  tick(400);
  expect(coins()).toHaveLength(0);
  view.rerender(frame({...ticket}));
  expect(coins()).toHaveLength(0);
  view.rerender(frame({...ticket,ordinal:2}));
  expect(coins()).toHaveLength(8);
});

it("suppresses small, disabled and interrupted wins, including returning from a hidden page",()=>{
  const view=render(frame({...ticket,payout:10}));
  expect(coins()).toHaveLength(0);
  view.rerender(frame(ticket,true,true));
  view.rerender(frame(ticket));
  expect(coins()).toHaveLength(0);
  const second={...ticket,ordinal:2};
  view.rerender(frame(second));
  expect(coins()).toHaveLength(8);
  hidden=true;fireEvent(document,new Event("visibilitychange"));
  expect(coins()).toHaveLength(0);
  hidden=false;fireEvent(document,new Event("visibilitychange"));
  view.rerender(frame(second));
  expect(coins()).toHaveLength(0);
  view.rerender(frame({...ticket,ordinal:3}));
  expect(coins()).toHaveLength(8);
  fireEvent(window,new Event("pagehide"));
  expect(coins()).toHaveLength(0);
});

it("connects the live drum window to the room bill on Bank & spin without a second charge",()=>{
  const pending=dispatch(openStay(4,"kitchen"),{type:"pull"});
  const copy=new Map([[CHIME_SAVE,JSON.stringify(pending.book)]]);
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>copy.get(key)??null,setItem:(key:string,value:string)=>copy.set(key,value)
  });
  vi.stubGlobal("scrollTo",vi.fn());
  vi.stubGlobal("matchMedia",()=>({matches:false}));
  const view=render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  expect(coins()).toHaveLength(0);
  const button=view.container.querySelector(".pull-button")!;
  fireEvent.click(button);
  expect(coins()).toHaveLength(8);
  const flight=screen.getByTestId("coin-burst");
  expect(flight.closest("[data-coin-cabinet=true]")).toHaveClass("c-cabinet");
  expect(view.container.querySelector("[data-coin-source=true]")).toHaveClass("c-window");
  expect(view.container.querySelector(".c-bill [data-coin-destination=true]")).toHaveTextContent("15");
  fireEvent.click(button);
  tick(350);
  expect(screen.getByTestId("coin-burst")).toBe(flight);
  expect(readSession()?.stay.spins).toHaveLength(1);
  expect(readSession()?.stay.pending).not.toBeNull();
  tick(480);
  expect(coins()).toHaveLength(0);
});
