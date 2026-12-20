import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { begin } from "@/chime/campaign";
import { MachineLab } from "@/chime/lab/MachineLab";
import { parseShelf, STORAGE_LAB } from "@/chime/lab/recipes";

vi.mock("@/presentation/audio",()=>({playSfx:vi.fn(),unlockAudio:vi.fn(),playLeverDetentTone:vi.fn(),playMechanicalBed:vi.fn(()=>vi.fn())}));
const hit=(name:string|RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
const tick=(ms:number)=>act(()=>{vi.advanceTimersByTime(ms);});
beforeEach(()=>{vi.useFakeTimers();});
afterEach(()=>{cleanup();vi.useRealTimers();localStorage.removeItem(STORAGE_LAB);});
function show(){
  const stay=begin(42);
  const exit=vi.fn();
  const view=render(<MachineLab machine={stay.machine} reduce english onClose={exit}/>);
  return {...view,exit,stay};
}

describe("MachineLab controls",()=>{
  it("previews a nudge, banks the selected result, and keeps the original stay untouched",()=>{
    const {exit,stay}=show();
    hit("Pull to spin");tick(250);
    expect(screen.getByRole("button",{name:"Recipes"})).toBeDisabled();
    hit(/Reel 2/);
    expect(screen.getByText("Preview")).toBeVisible();
    hit("Nudge reel");tick(250);
    hit(/Results/);
    expect(screen.getByText(/#1 · Nudge 2/)).toBeVisible();
    hit("Replay seed");
    hit(/Back/);
    expect(exit).toHaveBeenCalledOnce();
    expect(stay).toEqual(begin(42));
    expect(localStorage.getItem(STORAGE_LAB)).toBeNull();
  });
  it("stops mid-spin with no further automatic decisions or future draws",()=>{
    show();
    hit("Demo");tick(360);
    hit("Stop");tick(2000);
    expect(screen.getByRole("button",{name:"Keep result"})).toBeEnabled();
    hit("Keep result");tick(300);
    hit("Demo");tick(360);tick(120);tick(600);tick(120);
    fireEvent.blur(window);tick(5000);
    hit(/Results/);
    expect(screen.getByText(/2 spins · Average/)).toBeVisible();
  });
  it("fits another core and part, saves, exports, checks and loads a working recipe",()=>{
    const {stay}=show();
    hit(/Workshop/);hit("Security");hit("Sugared cog");hit("Fit slot 1");hit("Fit & return");
    hit("Recipes");
    fireEvent.change(screen.getByLabelText("Name"),{target:{value:"tart"}});
    hit("Save locally");
    expect(parseShelf(localStorage.getItem(STORAGE_LAB))[0]?.run.machine)
      .toMatchObject({core:"security",parts:["sugar"]});
    hit("Export text");hit("Check import");hit("Try without saving");
    expect(screen.getByText("Sugared cog")).toBeVisible();
    expect(stay.machine).toEqual(begin(42).machine);
  });
  it("opens the tapped slot directly and keeps the ordered chain only after applying",()=>{
    const machine=begin(3,"security").machine;
    machine.parts=["pastry","sugar"];
    render(<MachineLab machine={machine} reduce english onClose={vi.fn()}/>);
    hit("Sugared cog");
    expect(screen.getByText(/Move Sugared cog/)).toBeVisible();
    hit(/Earlier/);
    expect(screen.queryByText(/Move Sugared cog/)).toBeNull();
    hit("Discard");hit("Sugared cog");
    expect(screen.getByText(/Move Sugared cog/)).toBeVisible();
    hit(/Earlier/);hit("Fit & return");hit("Recipes");hit("Save locally");
    expect(parseShelf(localStorage.getItem(STORAGE_LAB))[0]?.run.machine.parts).toEqual(["sugar","pastry"]);
    expect(machine.parts).toEqual(["pastry","sugar"]);
  });
});
