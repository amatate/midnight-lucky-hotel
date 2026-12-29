import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { begin, cleared, preview, projectTicket, step, total, twinSheet } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { MissionPlate } from "@/chime/feedback/MissionPlate";
import { taskHint } from "@/chime/feedback/mission";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import { TwinChallenge } from "@/chime/lesson/TwinChallenge";
import { twinReplay } from "@/chime/lesson/twinReplay";
import { getLanguage, setLanguage } from "@/i18n/language";

const en=translateFor(true);
const lang=getLanguage();
const button=(name:RegExp|string)=>screen.getByRole("button",{name});
const click=(name:RegExp|string)=>fireEvent.click(button(name));
const star=(kind:"natural"|"spent")=>document.querySelector('[data-star="'+kind+'"]');

afterEach(()=>{
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setLanguage(lang,false);
});

// Reach the room independently using journal commands, so the real screen
// resumes a legal stay with an unpulled ticket rather than a mocked game.
function arrive(seed:838|412){
  let session=openStay(seed,"kitchen",4);
  for(let i=0;i<9;i++){
    session=dispatch(dispatch(session,{type:"pull"}),{type:"collect",action:"keep"});
    if(i===(seed===838?1:0))session=dispatch(session,{type:"record",index:i});
    if(session.stay.phase==="rest")session=dispatch(session,{type:"install",part:null});
  }
  return dispatch(dispatch(session,{type:"pay",index:0}),{type:"next"});
}

it.each([
  {seed:838, stops:[10,3,11], room:632, bag:0, payouts:[312,144,48,48], stars:[1,2,2,2], winner:0},
  {seed:412, stops:[6,7,8], room:752, bag:108, payouts:[168,0,72,0], stars:[1,1,2,1], winner:1}
] as const)("replays $seed with exactly one successful move, not the highest prize",c=>{
  const s=twinReplay(c.seed)!;
  expect(s).toMatchObject({rules:10,room:5,phase:"choose",bag:c.bag,gear:true,pending:c.stops});
  expect(total(s)).toBe(c.room);
  const prior=structuredClone(s);
  for(const [i,action] of (["keep",0,1,2] as const).entries()){
    const next=projectTicket(s,action,preview(s,action));
    expect(next).toEqual(step(s,{type:"collect",action}));
    expect(next.spins.at(-1)?.payout).toBe(c.payouts[i]);
    expect(twinSheet(next).count).toBe(c.stars[i]);
    expect(cleared(next)).toBe(action===c.winner);
  }
  expect(s).toEqual(prior);
});

it("distinguishes a missing star from a fee gap and clears attempts on swap without writing saves",()=>{
  const set=vi.spyOn(Storage.prototype,"setItem");
  const remove=vi.spyOn(Storage.prototype,"removeItem");
  const clear=vi.spyOn(Storage.prototype,"clear");
  const close=vi.fn();
  const view=render(<TwinChallenge english reduce onClose={close}/>);
  const slip=()=>view.container.querySelector(".tc-slip");
  const scores=()=>view.container.querySelectorAll(".tc-picks b");
  const lines=()=>Array.from(view.container.querySelectorAll("polyline[data-line]"),line=>line.getAttribute("data-line"));
  expect(scores()).toHaveLength(0);
  expect(star("natural")).toHaveTextContent("#3");
  expect(star("spent")).toHaveAttribute("data-state","idle");
  click("Keep");
  expect(view.container).toHaveTextContent("944 / 760");
  expect(slip()).toHaveTextContent("Missing the notch star");
  click("Middle");
  expect(star("spent")).toHaveTextContent("#6");
  expect(slip()).toHaveTextContent("80 short");
  click(/Reel 1:/);
  expect(slip()).toHaveAttribute("data-win","true");
  expect(lines()).toEqual(["top","diagonal-down"]);
  expect(view.container).toHaveTextContent("776 / 760");
  expect(scores()).toHaveLength(3);
  click(/Next/);
  expect(scores()).toHaveLength(0);
  expect(star("natural")).toHaveTextContent("#1");
  expect(star("spent")).toHaveAttribute("data-state","idle");
  expect(button("Reset")).toBeDisabled();
  view.rerender(<TwinChallenge english={false} reduce onClose={close}/>);
  click("拨左");
  expect(star("spent")).toHaveAttribute("data-state","idle");
  expect(slip()).toHaveTextContent("用齿却没得分");
  const middle=button(/第2轮/);
  fireEvent.pointerDown(middle,{isPrimary:true,button:0,pointerId:1,clientX:55,clientY:160});
  fireEvent.pointerUp(middle,{pointerId:1,clientX:55,clientY:62});
  expect(slip()).toHaveTextContent("拿到房卡");
  expect(lines()).toEqual(["diagonal-up"]);
  expect(view.container).toHaveTextContent("824 / 760");
  click("重试");
  expect(scores()).toHaveLength(0);
  expect(star("spent")).toHaveAttribute("data-state","idle");
  click(/第一题/);
  expect(view.container).toHaveTextContent("632 / 760");
  click("返回");
  expect(close).toHaveBeenCalledOnce();
  for(const spy of [set,remove,clear])expect(spy).not.toHaveBeenCalled();
});

it("shows one pinned first-round star and a second option, never two banked stars",()=>{
  const start=arrive(412).stay;
  const first=step(step(start,{type:"pull"}),{type:"collect",action:"keep"});
  const second=step(step(first,{type:"pull"}),{type:"collect",action:0});
  const rest=step(step(second,{type:"pull"}),{type:"collect",action:"keep"});
  expect(rest.phase).toBe("rest");
  const view=render(<MissionPlate s={rest} t={en}/>);
  expect(star("natural")).toHaveTextContent("#1");
  expect(star("spent")).toHaveAttribute("data-state","option");
  expect(view.container).toHaveTextContent("Twin Star 1/2");
  const swapped=step(rest,{type:"star",used:true});
  view.rerender(<MissionPlate s={swapped} t={en}/>);
  expect(star("natural")).toHaveAttribute("data-state","option");
  expect(star("spent")).toHaveTextContent("#2");
  expect(view.container).toHaveTextContent("Twin Star 1/2");
  expect(view.container.querySelector("[data-complete]")).toBeNull();
});

it("does not hint on empty or unchanged tickets and explains a final losing nudge",()=>{
  for(const room of [2,4,5]){
    const empty={...begin(1),room};
    expect(taskHint(empty,empty,en)).toBeNull();
  }
  const s=twinReplay(412)!;
  expect(taskHint(s,s,en)).toBeNull();
  const hint=(action:0|1|2|"keep")=>taskHint(s,projectTicket(s,action,preview(s,action)),en);
  expect(hint("keep")).toContain("win with notch");
  expect(hint(0)).toContain("No prize");
  expect(hint(2)).toContain("No prize");
  expect(hint(1)).toContain("fee covered");
});

it("waits for the reels, then projects the selected star without banking or revealing another move",()=>{
  let session=arrive(838);
  for(let i=0;i<5;i++){
    session=dispatch(dispatch(session,{type:"pull"}),{type:"collect",action:"keep"});
    if(session.stay.phase==="rest")session=dispatch(session,{type:"install",part:null});
  }
  const map=new Map([[CHIME_SAVE,JSON.stringify(session.book)],["midnight-lucky-hotel.reduce-flash","1"]]);
  vi.stubGlobal("localStorage",{
    getItem:(k:string)=>map.get(k)??null,
    setItem:(k:string,v:string)=>map.set(k,v)
  });
  vi.stubGlobal("scrollTo",vi.fn());
  vi.useFakeTimers();
  setLanguage("en",false);
  const {container}=render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  const hint=()=>container.querySelector(".c-strip");
  const fee=()=>container.querySelector(".ct-panel");
  expect(hint()).not.toHaveTextContent(/Last ticket|Both stars/);
  fireEvent.click(container.querySelector(".pull-button")!);
  expect(readSession()?.stay).toEqual(twinReplay(838));
  expect(hint()).toHaveTextContent("Listen");
  expect(star("spent")).toHaveAttribute("data-state","idle");
  const raw=map.get(CHIME_SAVE);
  act(()=>vi.advanceTimersByTime(120));
  expect(hint()).toHaveTextContent("Last ticket · win with notch");
  expect(button("Bank prize")).toHaveAccessibleDescription(/Task open.*Won’t clear/);
  const risky=button(/Reel 2:/);
  fireEvent.pointerDown(risky,{isPrimary:true,button:0,pointerId:1,clientX:55,clientY:160});
  fireEvent.pointerUp(risky,{pointerId:1,clientX:55,clientY:62});
  expect(map.get(CHIME_SAVE)).toBe(raw);
  expect(hint()).toHaveTextContent("short 80");
  expect(button("Nudge reel")).toHaveAccessibleDescription(/Short 80/);
  expect(star("spent")).toHaveAttribute("data-state","preview");
  expect(star("spent")).not.toHaveTextContent("#6");
  click(/Reel 1:/);
  expect(hint()).toHaveTextContent("Both stars · fee covered");
  expect(button("Nudge reel")).toHaveAccessibleDescription(/Ready to pay/);
  expect(fee()).toHaveTextContent("632 / 760");
  expect(fee()).toHaveTextContent("Twin Star 1/2 → 2/2");
  expect(container.querySelector("[data-complete]")).toBeNull();
  expect(star("natural")).toHaveTextContent("#3");
  click(/Cancel/);
  expect(fee()).not.toHaveTextContent("→ 2/2");
  expect(star("spent")).toHaveAttribute("data-state","idle");
  expect(map.get(CHIME_SAVE)).toBe(raw);
});
