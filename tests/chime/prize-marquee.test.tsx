/** @jsxImportSource react */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach,beforeEach,expect,it,vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { begin, preview, step } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import { PrizeMarquee } from "@/chime/feedback/PrizeMarquee";
import { prizeLeadMs, prizeTier, receiptDevices } from "@/chime/feedback/prize-tiers";
import { playPrizeChord } from "@/chime/feedback/prize-chord";
import { playMechanicalBed, playSfx } from "@/presentation/audio";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import { DEFAULT_AUDIO,setAudioSettings } from "@/presentation/audio-settings";

vi.mock("@/presentation/audio",()=>({
  playMechanicalBed:vi.fn(()=>vi.fn()),playSfx:vi.fn(),unlockAudio:vi.fn(),playLeverDetentTone:vi.fn()
}));

const chain={type:"collect",action:"keep",again:true} as const;
const pending=dispatch(dispatch(openStay(1308,"kitchen"),{type:"pull"}),chain);
const booked=dispatch(pending,chain);
const ticket=booked.stay.spins.at(-1)!;
const saved=new Map<string,string>();
const mount=()=>render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
const tap=()=>fireEvent.click(document.querySelector<HTMLButtonElement>(".pull-button")!);
const tick=(ms:number)=>act(()=>{vi.advanceTimersByTime(ms)});
const spinCount=()=>vi.mocked(playSfx).mock.calls.filter(([id])=>id==="spin").length;
const marquee=()=>document.querySelector(".pm-stage");
const thirdReady=()=>{
  expect(readSession()).toEqual(booked);
  expect(readSession()?.stay.spins).toHaveLength(2);
  const faces=Array.from(document.querySelectorAll<HTMLElement>(".chime-drums [data-symbol]"),el=>el.dataset.symbol);
  expect(faces).toEqual(preview(booked.stay,"keep").grid.flat());
  expect(document.querySelector(".pull-button")).toBeEnabled();
  expect(marquee()).toBeNull();
};

beforeEach(()=>{
  vi.useFakeTimers();
  saved.set(CHIME_SAVE,JSON.stringify(pending.book));
  vi.stubGlobal("localStorage",{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>saved.set(k,v)});
  vi.stubGlobal("scrollTo",vi.fn());
  vi.stubGlobal("matchMedia",()=>({matches:false}));
});
afterEach(()=>{
  cleanup();setAudioSettings(DEFAULT_AUDIO);saved.clear();
  vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();vi.clearAllMocks();
});

it("only celebrates the bank, skip starts exactly the already-reserved third spin and can continue",()=>{
  expect(ticket.payout).toBe(99);
  mount();
  expect(marquee()).toBeNull();
  expect(playMechanicalBed).not.toHaveBeenCalled();
  tap();
  expect(marquee()).toHaveAttribute("data-tier","jackpot");
  expect(marquee()).toHaveTextContent("×9.9");
  expect(readSession()).toEqual(booked);
  expect(spinCount()).toBe(0);
  const stop=vi.mocked(playMechanicalBed).mock.results.at(-1)!.value;
  tick(90);
  fireEvent.click(screen.getByRole("button",{name:"跳过演出"}));
  expect(stop).toHaveBeenCalledOnce();
  expect(marquee()).toBeNull();
  expect(document.querySelector(".cr-count")).toHaveTextContent("+99");
  expect(document.querySelector(".chime-drums")).toHaveAttribute("aria-busy","true");
  tap();
  tick(1420);
  expect(spinCount()).toBe(1);
  thirdReady();
  tap();
  expect(readSession()?.stay.spins).toHaveLength(3);
  expect(readSession()?.stay.phase).toBe("rest");
});

it("waits for the jackpot cadence when not skipped, without consuming ticket three",()=>{
  mount();tap();tick(1099);
  expect(marquee()).toBeVisible();
  expect(spinCount()).toBe(0);
  tick(1);expect(spinCount()).toBe(1);
  tick(1420);thirdReady();
});

it("short-circuits a hidden page and a restored draw without repeating the jackpot",()=>{
  const hidden=vi.spyOn(document,"hidden","get").mockReturnValue(false);
  const view=mount();tap();tick(140);
  hidden.mockReturnValue(true);fireEvent(document,new Event("visibilitychange"));
  vi.clearAllMocks();tick(1900);
  hidden.mockReturnValue(false);fireEvent(document,new Event("visibilitychange"));
  thirdReady();
  view.unmount();mount();thirdReady();
  expect(playSfx).not.toHaveBeenCalled();
  expect(playMechanicalBed).not.toHaveBeenCalled();
});

it("bypasses marquee and long lead in reduced motion",()=>{
  saved.set("midnight-lucky-hotel.reduce-flash","1");
  mount();tap();expect(marquee()).toBeNull();
  tick(80);expect(document.querySelector(".chime-drums")).toHaveAttribute("aria-busy","false");
  tick(80);thirdReady(); // 50 ms impact + 110 ms physical button return.
});

it("classifies actual Standard receipts, keeps the ordinary motor lead and supports English on light devices",()=>{
  const spin=(seed:number)=>step(step(begin(seed),{type:"pull"}),{type:"collect",action:"keep"}).spins[0]!;
  expect([spin(2),spin(4),spin(78),spin(43),ticket].map(p=>prizeTier(p,10))).toEqual(["none","ordinary","big","mega","jackpot"]);
  expect([spin(4),spin(78),spin(43),ticket].map(p=>prizeLeadMs(p,10))).toEqual([500,720,900,1100]);
  const skip=vi.fn();
  render(<PrizeMarquee ticket={spin(43)} bet={10} english light reduce={false} onSkip={skip}/>);
  expect(marquee()).toHaveAttribute("data-quiet","true");
  fireEvent.click(screen.getByRole("button",{name:"Skip celebration"}));
  expect(skip).toHaveBeenCalledOnce();
});

it("counts only distinct physical devices, including no-score preparation on a winning ticket",()=>{
  const linked={...ticket,payout:26,effects:[
    {source:"base",amount:6},{source:"kitchen",amount:20},{source:"pastry",amount:0}
  ] as const};
  expect(receiptDevices(linked)).toEqual(["kitchen","pastry"]);
  expect(prizeTier(linked,10)).toBe("chain");
  expect(prizeTier({...linked,effects:[...linked.effects.slice(0,2),{source:"kitchen",amount:0},
    {source:"lamp",amount:0},{source:"recheck",amount:0}]},10)).toBe("ordinary");
  expect(prizeTier({...linked,payout:0},10)).toBe("none");
});

it("delivers distinct bounded phrases through the existing effects bus and respects zero volume",()=>{
  for(const tier of ["chain","big","mega","jackpot"] as const)playPrizeChord(tier);
  const sounds=vi.mocked(playMechanicalBed).mock.calls.map(([data])=>data);
  expect(sounds.map(data=>Math.round(data.length/SAMPLE_RATE*1000))).toEqual([380,720,900,1100]);
  for(const sound of sounds){
    expect(sound.some(x=>Math.abs(x)>.1)).toBe(true);
    expect(sound.every(x=>Math.abs(x)<.6)).toBe(true);
  }
  setAudioSettings({sfx:0});playPrizeChord("big");
  setAudioSettings({muted:true,sfx:1});playPrizeChord("mega");
  expect(playMechanicalBed).toHaveBeenCalledTimes(4);
});
