import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { dispatch, CHIME_SAVE, openStay, readSession } from "@/chime/journal";
import { makeBackup } from "@/chime/backup/backup";
import { getLanguage, setLanguage } from "@/i18n/language";

vi.mock("@/presentation/audio",()=>({playSfx:vi.fn(),playLeverDetentTone:vi.fn(),unlockAudio:vi.fn(),playMechanicalBed:vi.fn(()=>vi.fn())}));
const lang=getLanguage();
const pull=()=>fireEvent.click(document.querySelector(".pull-button")!);
const click=(name:RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
const tick=(ms=400)=>act(()=>vi.advanceTimersByTime(ms));
const local=new Map<string,string>();
beforeEach(()=>{
  local.clear();
  local.set("midnight-lucky-hotel.reduce-flash","1");
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>local.get(key)??null,
    setItem:(key:string,value:string)=>{local.set(key,value);},
    removeItem:(key:string)=>{local.delete(key);}
  });
  vi.stubGlobal("scrollTo",vi.fn());
  setLanguage("en",false);
  vi.useFakeTimers();
});
afterEach(()=>{
  cleanup();vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();
  setLanguage(lang,false);
});
it("never turns an unreadable existing stay into a writable new one; Retry reads the original ticket",()=>{
  const original=dispatch(openStay(16,"security"),{type:"pull"});
  local.set(CHIME_SAVE,"broken");
  const writes=vi.spyOn(localStorage,"setItem");
  render(<ChimeScreen seed={42} onHome={vi.fn()}/>);
  expect(document.querySelector(".pull-button")).toBeNull();
  expect(screen.queryByRole("button",{name:"Retry save"})).toBeNull();
  expect(screen.getByRole("button",{name:"Export raw copy"})).toBeVisible();
  click(/Retry loading/);
  expect(local.get(CHIME_SAVE)).toBe("broken");
  expect(document.querySelector(".pull-button")).toBeNull();
  local.set(CHIME_SAVE,JSON.stringify(original.book));
  click(/Retry loading/);
  expect(screen.queryByRole("button",{name:"Retry loading"})).toBeNull();
  expect(screen.getByRole("button",{name:/Bank & spin/})).toBeEnabled();
  expect(readSession()).toEqual(original);
  expect(writes.mock.calls.some(([key])=>key===CHIME_SAVE)).toBe(false);
});
it("can repair a damaged stay from the entry screen without a new spin or a reload",async()=>{
  vi.useRealTimers();
  const original=dispatch(openStay(16,"security"),{type:"pull"});
  local.set(CHIME_SAVE,JSON.stringify(original.book));
  const good=makeBackup();
  local.set(CHIME_SAVE,"damaged");
  render(<ChimeScreen seed={42} onHome={vi.fn()}/>);
  fireEvent.change(screen.getByLabelText("Choose Chime backup"),
    {target:{files:[{size:good.length,text:async()=>good}]}});
  fireEvent.click(await screen.findByRole("checkbox",{name:"Stay & keys"}));
  fireEvent.click(screen.getByText("Copy manually"));
  const raw=screen.getByLabelText<HTMLTextAreaElement>("Local copy");
  expect(JSON.parse(raw.value).records.stay).toBe("damaged");
  fireEvent.focus(raw);
  fireEvent.click(screen.getByRole("checkbox",{name:"I saved a separate copy"}));
  expect(local.get(CHIME_SAVE)).toBe("damaged");
  click(/Confirm restore · 1/);
  expect(screen.queryByRole("button",{name:"Retry loading"})).toBeNull();
  expect(screen.getByRole("button",{name:/Bank & spin/})).toBeEnabled();
  expect(readSession()).toEqual(original);
});
it("keeps an opt-in temporary stay off disk even if storage later becomes available",()=>{
  const read=vi.spyOn(localStorage,"getItem").mockImplementation(()=>{throw Error("blocked");});
  render(<ChimeScreen seed={42} onHome={vi.fn()}/>);
  expect(document.querySelector(".pull-button")).toBeNull();
  read.mockRestore();
  click(/Play a temporary stay/);
  pull();tick();
  expect(local.has(CHIME_SAVE)).toBe(false);
  click(/Lobby/);
  expect(screen.queryByRole("button",{name:"Retry save"})).toBeNull();
  expect(JSON.parse(screen.getByLabelText<HTMLTextAreaElement>("Stay backup").value).stay)
    .toMatchObject({seed:42,commands:[{type:"pull"}]});
});

it("saves the in-memory ticket separately from the other tab and guards every exit",()=>{
  const home=vi.fn();
  render(<ChimeScreen seed={42} onHome={home}/>);
  const other=openStay(67,"chapel");
  local.set(CHIME_SAVE,JSON.stringify(other.book));
  pull();tick();
  expect(fireEvent(window,new Event("beforeunload",{cancelable:true}))).toBe(false);
  click(/Lobby/);
  const box=screen.getByLabelText("Stay backup") as HTMLTextAreaElement;
  expect(JSON.parse(box.value).stay).toMatchObject({seed:42,commands:[{type:"pull"}]});
  click(/Retry save/);
  expect(screen.getByLabelText("Stay backup")).toBeInTheDocument();
  click(/Stay here/);
  click(/Menu/);click(/New check-in/);
  click(/Discard unsaved progress/);
  expect(home).not.toHaveBeenCalled();
  click(/Confirm discard/);
  expect(home).toHaveBeenCalledOnce();
  expect(readSession()).toEqual(other);
});
it("returns to the original pending ticket when Retry confirms an interrupted first save",()=>{
  const home=vi.fn();
  render(<ChimeScreen seed={42} onHome={home}/>);
  const writes=vi.spyOn(localStorage,"setItem").mockImplementationOnce((key,value)=>{
    local.set(key,value);
    vi.spyOn(localStorage,"getItem").mockImplementationOnce(()=>{throw new Error("read interrupted")});
  });
  pull();tick();
  const pending=readSession()!;
  expect(pending.stay.phase).toBe("choose");
  click(/Lobby/);click(/Retry save/);
  expect(screen.queryByLabelText("Stay backup")).not.toBeInTheDocument();
  expect(screen.queryByText(/Not saved/)).not.toBeInTheDocument();
  expect(writes.mock.calls.filter(([key])=>key===CHIME_SAVE)).toHaveLength(1);
  expect(readSession()).toEqual(pending);
  expect(fireEvent(window,new Event("beforeunload",{cancelable:true}))).toBe(true);
  click(/Lobby/);
  expect(home).toHaveBeenCalledOnce();
});
it("does not auto-bank in the background or double count on return",()=>{
  const h=vi.spyOn(document,"hidden","get").mockReturnValue(false);
  render(<ChimeScreen seed={42} onHome={vi.fn()}/>);
  pull();tick();
  fireEvent.click(document.querySelector(".c-keys button")!);pull();tick();
  pull();
  h.mockReturnValue(true);
  fireEvent(document,new Event("visibilitychange"));
  tick(6000);
  expect(readSession()?.stay.spins).toHaveLength(1);
  h.mockReturnValue(false);
  fireEvent(document,new Event("visibilitychange"));
  tick(6000);
  expect(readSession()?.stay.spins).toHaveLength(2);
  expect(readSession()?.stay.phase).toBe("ready");
});

it("asks before using the only remaining ticket to match an eligible recording",()=>{
  let room=openStay(0,"kitchen",4);
  for(let seed=1;seed<=50;seed++){
    room=openStay(seed,"kitchen",4);
    for(let i=0;i<8;i++){
      if(room.stay.phase==="rest")room=dispatch(room,{type:"install",part:null});
      room=dispatch(dispatch(room,{type:"pull"}),{type:"collect",action:"keep"});
    }
    if(room.stay.spins[7]!.payout>=60)break;
  }
  local.set(CHIME_SAVE,JSON.stringify(room.book));
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  pull();tick();
  expect(readSession()?.stay).toEqual(room.stay);
  click(/Record this spin/);
  expect(readSession()?.stay.recording).toBe(7);
  pull();tick();
  expect(readSession()?.stay.phase).toBe("choose");
});
