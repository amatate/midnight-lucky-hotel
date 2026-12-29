/** @jsxImportSource react */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { roomAt, total, type Command } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { chooseTake, dispatch, openStay, playlist, rebookStay, spareTake, type Session } from "@/chime/journal";
import { voiceOf } from "@/chime/keepsakes/band";
import { renderBand } from "@/chime/keepsakes/bandMusic";
import { KeyAlbum } from "@/chime/keepsakes/KeyAlbum";
import { Bill } from "@/chime/Panels";
import type { Action } from "@/chime/types";

const audio=vi.hoisted(()=>({
  stop:vi.fn(),
  play:vi.fn((_data:Float32Array):(()=>void)=>audio.stop)
}));
vi.mock("@/presentation/audio",()=>({playMechanicalBed:audio.play,unlockAudio:()=>true}));
vi.mock("@/presentation/audio-settings",()=>({useAudioSettings:()=>({muted:false,sfx:1})}));

beforeEach(()=>{
  vi.useFakeTimers();
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
  vi.spyOn(Storage.prototype,"getItem").mockReturnValue(null);
  vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{});
});
afterEach(()=>{
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
});

const button=(name:RegExp)=>screen.getByRole("button",{name});
const hit=(name:RegExp)=>fireEvent.click(button(name));
function bill(s:Session,first:Action) {
  for(let i=0;i<6;i++) {
    if(i===3)s=dispatch(s,{type:"install",part:null});
    s=dispatch(dispatch(s,{type:"pull"}),{type:"collect",action:i===0?first:"keep"});
  }
  return s;
}
const repair=()=>bill(openStay(12,"repair"),2);
function reprinted() {
  const first=dispatch(repair(),{type:"pay",index:0});
  const next=bill(rebookStay(first,1,"kitchen"),"keep");
  return dispatch(next,{type:"pay",index:1});
}

function preview(initial:Session,english:boolean) {
  const song=playlist(initial.book);
  const send=vi.fn();
  render(<Bill s={initial.stay} t={translateFor(english)} send={send}
    selectedSong={song} previousTake={song[0]} spareTake={spareTake(initial.book,0)}/>);
  return send;
}

it.each([false,true])("shows the take at risk only for a different print (english=%s)", english=>{
  // Rika #1 is the older print, Suzu #2 the newer. Either may be in the song.
  const paid=chooseTake(reprinted(),0,!english);
  const visit=bill(rebookStay(paid,1,"kitchen"),"keep");
  const raw=JSON.stringify(visit.book);
  const send=preview(visit,english);
  const status=()=>screen.getByRole("status");
  hit(/^#6/);
  expect(status()).toHaveTextContent(english
    ? /Keeping in song: #2 \+9 · Suzu.*Payment replaces spare: #1 \+0 · Rika/
    : /合奏保留 #1 \+0 · 莉卡.*付款会替换备用版 #2 \+9 · 铃音/);
  hit(/^#2/);
  expect(status()).not.toHaveTextContent(/替换|replaces/);
  expect(status()).toHaveTextContent(english
    ? /Reprinting your song take #2 \+9 · Suzu.*Keeping spare: #1 \+0 · Rika/
    : /合奏保留 #1 \+0 · 莉卡.*重印备用版 #2 \+9 · 铃音/);
  expect(send).not.toHaveBeenCalled();
  expect(Storage.prototype.setItem).not.toHaveBeenCalled();
  expect(JSON.stringify(visit.book)).toBe(raw);
  const retained=dispatch(visit,{type:"pay",index:1}).book;
  expect(playlist(retained)).toEqual(playlist(visit.book));
  expect(spareTake(retained,0)).toEqual(spareTake(visit.book,0));
  const replaced=dispatch(visit,{type:"pay",index:5}).book;
  expect(playlist(replaced)).toEqual(playlist(visit.book));
  expect(spareTake(replaced,0)?.spin.ordinal).toBe(6);
});

it("distinguishes filling an empty slot from reprinting the only take",()=>{
  const first=dispatch(repair(),{type:"pay",index:0});
  const send=preview(bill(rebookStay(first,12,"repair"),2),false);
  hit(/^#1/);
  expect(screen.getByRole("status")).toHaveTextContent(/重印合奏版 #1 \+0 · 莉卡.*不占新格/);
  hit(/^#2/);
  expect(screen.getByRole("status")).toHaveTextContent(/合奏保留 #1 \+0 · 莉卡.*新卡存入空位/);
  expect(send).not.toHaveBeenCalled();
  expect(Storage.prototype.setItem).not.toHaveBeenCalled();
});

it("warns when a third print has the same ticket number and score as the spare but not its weld",()=>{
  const song=chooseTake(reprinted(),0,false);
  const visit=bill(rebookStay(song,3,"kitchen"),"keep");
  const send=preview(visit,false);
  hit(/^#1/);
  expect(visit.stay.spins[0]).toMatchObject({ordinal:1,payout:0});
  expect(voiceOf(visit.stay.spins[0]!)).toBeUndefined();
  expect(screen.getByRole("status")).toHaveTextContent(/付款会替换备用版 #1 \+0 · 莉卡/);
  expect(send).not.toHaveBeenCalled();
  expect(Storage.prototype.setItem).not.toHaveBeenCalled();
});

it("previews the zero-point weld instead of the best spin without paying until confirmed",()=>{
  const initial=repair();
  const {stay}=initial;
  const best=stay.spins.reduce((a,b)=>a.payout>=b.payout?a:b);
  expect(best.payout).toBeGreaterThan(0);
  expect(stay.spins[0]!.payout).toBe(0);
  let session=initial;
  const send=vi.fn((command:Command)=>{session=dispatch(session,command);});
  render(<Bill s={stay} t={translateFor(false)} send={send} selectedSong={[]}/>);
  expect(button(new RegExp("^#"+best.ordinal))).toHaveAttribute("aria-pressed","true");
  hit(/\+莉卡\s*#1/);
  expect(button(/^#1/)).toHaveAttribute("aria-pressed","true");
  expect(button(/^#1/)).toHaveTextContent("+0");
  expect(send).not.toHaveBeenCalled();
  expect(session.book.collection).toHaveLength(0);
  hit(/交房费.*第 1 盘/);
  expect(send).toHaveBeenCalledExactlyOnceWith({type:"pay",index:0});
  expect(session.stay.phase).toBe("paid");
  expect(session.stay.bag).toBe(total(stay)-roomAt(stay).fee);
  expect(voiceOf(playlist(session.book)[0]!.spin)).toBe("repair");
  expect(Storage.prototype.setItem).not.toHaveBeenCalled();
});

it("rehearses the selected band, not the new print being previewed",()=>{
  const {book}=reprinted();
  const current=playlist(book);
  expect(voiceOf(current[0]!.spin)).toBe("repair");
  expect(voiceOf(book.collection[0]!.spin)).toBe("kitchen");
  const choose=vi.fn();
  const view=render(<KeyAlbum english={false} cards={book.collection} duets={book.duets} onChoose={choose}/>);
  hit(/新版/);
  hit(/看阵容|房卡乐队/);
  expect(audio.play).not.toHaveBeenCalled();
  hit(/听排练/);
  act(()=>{vi.advanceTimersByTime(50);});
  const expected=renderBand(current);
  const played=audio.play.mock.calls[0]![0];
  expect(played.length).toBe(expected.length);
  expect(played.every((v,i)=>v===expected[i])).toBe(true);
  expect(choose).not.toHaveBeenCalled();
  view.unmount();
  expect(audio.stop).toHaveBeenCalledOnce();
  expect(Storage.prototype.setItem).not.toHaveBeenCalled();
});

it("warns about replacing the only weld and keeps the old take until the guest selects the new one",()=>{
  const original=reprinted();
  let session=original;
  const choose=vi.fn((room:number,earlier:boolean)=>{session=chooseTake(session,room,earlier);});
  const album=()=> <KeyAlbum english={false} cards={session.book.collection} duets={session.book.duets} onChoose={choose}/>;
  const view=render(album());
  expect(button(/旧版/)).toHaveAttribute("aria-pressed","true");
  hit(/新版/);
  expect(screen.getByRole("status")).toHaveTextContent(/换下莉卡.*加入铃音/);
  expect(choose).not.toHaveBeenCalled();
  expect(voiceOf(playlist(session.book)[0]!.spin)).toBe("repair");
  hit(/选入合奏/);
  view.rerender(album());
  expect(choose).toHaveBeenCalledExactlyOnceWith(0,false);
  expect(voiceOf(playlist(session.book)[0]!.spin)).toBe("kitchen");
  expect(session.stay).toBe(original.stay);
  expect(session.book.commands).toBe(original.book.commands);
  expect(screen.queryByText(/换下莉卡/)).toBeNull();
  expect(Storage.prototype.setItem).not.toHaveBeenCalled();
});
