import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, openStay, readSession } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";
import { k, pass, play } from "./royal-route";

const audio=vi.hoisted(()=>({
  play:vi.fn((_samples:Float32Array)=>vi.fn()),
  unlock:vi.fn(()=>true), mix:{muted:false,sfx:1}
}));
vi.mock("@/presentation/audio",()=>({
  playMechanicalBed:audio.play, unlockAudio:audio.unlock, playSfx:vi.fn()
}));
vi.mock("@/presentation/audio-settings",()=>({useAudioSettings:()=>audio.mix}));

const language=getLanguage();
const button=(name:RegExp)=>screen.getByRole("button",{name});
const advance=()=>act(()=>vi.advanceTimersByTime(100));
afterEach(()=>{
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  setLanguage(language,false);
  audio.mix.muted=false;
});

function payForNinth(lang:"zh"|"en"){
  const bill=play(openStay(838,"kitchen",4),k,k,{type:"record",index:1},k,pass,k,k,k,pass,k,k,k);
  const store=new Map([[CHIME_SAVE,JSON.stringify(bill.book)],["midnight-lucky-hotel.reduce-flash","1"]]);
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>store.set(key,value),
    removeItem:(key:string)=>store.delete(key)
  });
  vi.stubGlobal("scrollTo",vi.fn());
  vi.useFakeTimers();
  setLanguage(lang,false);
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  expect(document.querySelector("button[data-pressing-toggle]")).toBeNull();
  fireEvent.click(button(lang==="zh"?/交房费 · 烫印第 9 盘/:/Pay & emboss #9/));
  advance();
  const paid=readSession()!;
  expect(paid.stay.cards[0]?.spin).toMatchObject({ordinal:9,payout:342});
  const side=button(lang==="zh"?/金唱片/:/Gold record/);
  expect(side).toHaveAttribute("data-pressing-toggle");
  expect(side).toBeVisible();
  expect(side).toHaveTextContent(/#2\D+204\D+#4\D+234/);
  expect(side).not.toHaveTextContent(/#9|342/);
  expect(side).toHaveAttribute("aria-pressed","false");
  expect(audio.play).not.toHaveBeenCalled();
  return {side,paid};
}

it.each(["zh","en"] as const)("keeps the gold record and its embossed key separate and mutually exclusive (%s)",lang=>{
  const {side,paid}=payForNinth(lang);
  const key=lang==="zh"?/听这张/:/Play key/;
  expect(side).toHaveAccessibleName(lang==="zh"?/试听/:/Hear/);
  fireEvent.click(button(key));
  advance();
  expect(audio.play).toHaveBeenCalledOnce();
  const stopKey=audio.play.mock.results[0]!.value;
  fireEvent.click(side);
  expect(stopKey).toHaveBeenCalledOnce();
  expect(side).toHaveAttribute("aria-pressed","true");
  advance();
  expect(audio.play).toHaveBeenCalledTimes(2);
  const keyClip=audio.play.mock.calls[0]![0], sideClip=audio.play.mock.calls[1]![0];
  expect(sideClip.some((sample,i)=>sample!==0&&sample!==keyClip[i])).toBe(true);
  const stopSide=audio.play.mock.results[1]!.value;
  fireEvent.click(button(lang==="zh"?/翻看留言/:/Read the inscription/));
  expect(stopSide).toHaveBeenCalledOnce();
  expect(side).toHaveAttribute("aria-pressed","false");
  expect(readSession()).toEqual(paid);
});

it.each(["zh","en"] as const)("shows the paid record but never starts a preview while muted (%s)",lang=>{
  audio.mix.muted=true;
  const {side,paid}=payForNinth(lang);
  expect(side).toHaveAccessibleName(lang==="zh"?/静音/:/Muted/);
  expect(side).toBeDisabled();
  fireEvent.click(side);
  advance();
  expect(audio.play).not.toHaveBeenCalled();
  expect(side).toHaveAttribute("aria-pressed","false");
  expect(readSession()).toEqual(paid);
});
