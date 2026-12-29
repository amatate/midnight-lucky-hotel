/** @jsxImportSource react */
import {act,cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import {CHIME_SAVE,readSession,type Session} from "@/chime/journal";
import {getLanguage,setLanguage} from "@/i18n/language";
import {play,kitchen,chapel,pass,k} from "./royal-route";

vi.mock("@/presentation/audio",()=>({
  playSfx:vi.fn(),playLeverDetentTone:vi.fn(),unlockAudio:vi.fn(),playMechanicalBed:vi.fn(()=>vi.fn())
}));
const language=getLanguage();
const local=new Map<string,string>();
const click=(name:RegExp)=>{
  fireEvent.click(screen.getByRole("button",{name}));
  act(()=>vi.advanceTimersByTime(450)); // let the lever return before the next pull
};
const mount=(s?:Session)=>{
  if(s)local.set(CHIME_SAVE,JSON.stringify(s.book));
  return render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
};
beforeEach(()=>{
  local.clear();
  local.set("midnight-lucky-hotel.reduce-flash","1");
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>local.get(key)??null,
    setItem:(key:string,value:string)=>{local.set(key,value);}
  });
  vi.stubGlobal("scrollTo",vi.fn());
  setLanguage("en",false);
  vi.useFakeTimers();
});
afterEach(()=>{
  cleanup();vi.useRealTimers();vi.unstubAllGlobals();setLanguage(language,false);
});

it("stops auto-bank only for a solvable last ticket and never buys on a double tap, preview or reload",()=>{
  const view=mount(play(kitchen(),pass,0,k));
  click(/Pull to spin/);
  act(()=>vi.advanceTimersByTime(3000));
  const draw=readSession()!;
  expect(draw.stay).toMatchObject({phase:"choose",gear:false,bag:1156});
  click(/↑ L/);click(/↑ L/);click(/spare notch/);
  expect(screen.queryByRole("button",{name:/Spend 100/})).toBeNull();
  click(/Back to reels/);click(/↑ M/);click(/Review move/);
  expect(screen.getByRole("dialog")).toHaveTextContent("1570 + 100 top-up / 1750");
  expect(readSession()).toEqual(draw);
  view.unmount();mount();
  click(/↑ R/);click(/Review move/);click(/Spend 100 · Nudge right/);
  act(()=>vi.advanceTimersByTime(3000));
  const paid=readSession()!;
  expect(paid.stay).toMatchObject({phase:"bill",bag:1056,royalNotch:true});
  expect(paid.book.commands).toEqual([...draw.book.commands,{type:"collect",action:2,royalNotch:true}]);
  expect(screen.getByText(/Spare notch · Bag −100/)).toBeVisible();
});

it("offers a legal bell, then lets the player return to an uncharged hold",()=>{
  const saved=chapel();
  mount(saved);
  click(/^Ring/);click(/Review move/);
  expect(screen.getByRole("button",{name:/Spend 100 · Ring/})).toBeVisible();
  click(/Back to reels/);click(/Cancel/);click(/spare notch/);click(/Keep original/);
  act(()=>vi.advanceTimersByTime(3000));
  expect(readSession()!.stay).toMatchObject({phase:"bill",bag:saved.stay.bag});
  expect(readSession()!.stay.royalNotch).toBeUndefined();
});
