import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { begin, capacity, cleared, met, offers, roomAt, ROOMS, stars, step, type Command, type Stay } from "@/chime/campaign";
import { CHIME_SAVE, readSession } from "@/chime/journal";
import { CHIME_STORY_KEY, parseChimeJournal } from "@/chime/story/journal";
import { scenes } from "@/chime/story/script";
import type { Part } from "@/chime/types";
import { getLanguage, setLanguage } from "@/i18n/language";

const play = vi.hoisted(()=>vi.fn((_samples:Float32Array)=>vi.fn()));
vi.mock("@/presentation/audio",()=>({
  unlockAudio:()=>true, playSfx:vi.fn(), playLeverDetentTone:vi.fn(), playMechanicalBed:play
}));
const originalLanguage = getLanguage();
afterEach(()=>{
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setLanguage(originalLanguage,false);
  vi.clearAllMocks();
});

// Find a playable route from public offers and current-ticket previews. The
// seed, amounts and arrangement of fitting offers can change with the balance.
const parts: Part[] = ["twins","infection","supper","pastry","curtain","warmth"];
function choose(s:Stay):Command {
  const last = s.spins.at(-1);
  if (s.room===4 && last && (s.phase==="ready"||s.phase==="rest") && !met(s)
    && last.payout>=roomAt(s).bet && (s.recording===null||last.payout<s.spins[s.recording]!.payout)) {
    return {type:"record",index:s.spins.length-1};
  }
  switch (s.phase) {
    case "ready": return {type:"pull"};
    case "choose": {
      const choices = (["keep",0,1,2] as const).slice(0,s.gear?4:1);
      const {action} = choices.map(action=>{
        const next = step(s,{type:"collect",action});
        const task = s.room===5?stars(next):s.room===6?next.royal.filter(r=>met(next,r)).length:Number(met(next));
        const hold = action==="keep" && next.spins.length%3 ? 0.8 : 0;
        const score = next.spins.at(-1)!.payout/roomAt(s).bet + 3*task + hold;
        return {action,score};
      }).sort((a,b)=>b.score-a.score)[0]!;
      return {type:"collect",action,again:action==="keep" && s.spins.length%3!==2 && s.room!==4 && s.gear};
    }
    case "rest": {
      const available=offers(s);
      const part = s.machine.parts.length<capacity(s) ? parts.find(p=>available.includes(p)) : null;
      return {type:"install",part:part??null};
    }
    case "bill": return cleared(s)?{type:"pay",index:0}:{type:"leave"};
    case "paid": return {type:"next"};
    case "checkout": throw new Error("Unexpected checkout");
  }
}
function route() {
  for (let seed=1;seed<=96;seed++) {
    let s = begin(seed);
    const moves: Command[] = [];
    while (s.phase!=="checkout" && moves.length<160) {
      if(s.cards.length===ROOMS.length) return {seed,moves};
      const cmd = choose(s);
      s = step(s,cmd);
      moves.push(cmd);
    }
  }
  throw new Error("No full stay found; check the route strategy against the current balance.");
}

function click(selector:string,index=0) {
  const button = document.querySelectorAll<HTMLButtonElement>(selector)[index];
  expect(button, selector).toBeEnabled();
  fireEvent.click(button!);
}
const hit = (name:string|RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
const settle = ()=>act(()=>{vi.advanceTimersByTime(220);});

it("plays all seven rooms, restores an unbanked ticket, hears both finale scenes and checks out",async()=>{
  const {seed,moves} = route();
  const storage = new Map([["midnight-lucky-hotel.reduce-flash","1"]]);
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>storage.get(key)??null,
    setItem:(key:string,value:string)=>{storage.set(key,value);},
    removeItem:(key:string)=>{storage.delete(key);}
  });
  vi.stubGlobal("scrollTo",vi.fn());
  vi.useFakeTimers();
  setLanguage("en",false);
  const onHome=vi.fn();
  const mount = (start:number|null)=>render(<ChimeScreen seed={start} onHome={onHome}/>);
  const view=mount(seed);
  const faces=()=>Array.from(document.querySelectorAll(".c-window .chime-paper img"),img=>img.getAttribute("src"));
  let s=begin(seed), resumed=false;
  for (const cmd of moves) {
    switch(cmd.type) {
      case "pull": click(".pull-button"); settle(); break;
      case "collect":
        if (typeof cmd.action==="number") click(".c-keys button",cmd.action);
        // The UI auto-banks a spent notch except in the recording room.
        if (s.gear || s.room===4) click(".pull-button");
        settle();
        break;
      case "record": click(".c-record"); break;
      case "install":
        if(cmd.part){
          click(".c-offers button",offers(s).indexOf(cmd.part));
          click(".c-sample .c-gold");
        } else fireEvent.click(screen.getByText("Pass and continue"));
        break;
      case "pay":
        expect(screen.getByText("Your bill")).toBeInTheDocument();
        click(".c-ticket-picker button",cmd.index); click(".c-page .c-gold");
        break;
      case "next": click(".c-page .c-gold"); click(".help-window .c-gold"); break;
      default: throw new Error("Unexpected move: "+cmd.type);
    }
    s=step(s,cmd);
    if(!resumed && s.room===3 && s.pending && s.gear){
      const raw=storage.get(CHIME_SAVE);
      const board=faces();
      expect(board).toHaveLength(9);
      view.unmount();
      mount(null);
      expect(faces()).toEqual(board);
      expect(storage.get(CHIME_SAVE)).toBe(raw);
      expect(readSession()?.stay).toEqual(s);
      expect(screen.getByText("Pending")).toBeInTheDocument();
      resumed=true;
    }
    if(cmd.type==="pay"){
      expect(screen.getByText("Key embossed")).toBeInTheDocument();
      expect(readSession()?.book.collection).toEqual(s.cards);
    }
  }
  expect(resumed).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();

  hit("Hear the finale");
  await screen.findByRole("button",{name:"Pause"});
  for(const scene of scenes.filter(s=>s.id==="desk"||s.id==="epilogue")){
    for(const node of scene.nodes){
      if("choice" in node)hit(node.options[1]!.text[1]);
      else click(".cs-next");
    }
  }
  expect(play).toHaveBeenCalledWith(expect.any(Float32Array));
  const story = parseChimeJournal(storage.get(CHIME_STORY_KEY)!);
  expect(story.completed).toEqual(["desk","epilogue"]);
  expect(story.choices.ending).toBe("night");
  hit("Pause");
  hit("Check out");
  expect(screen.getByText("Until next time")).toBeVisible();
  expect(readSession()?.stay.phase).toBe("checkout");
  expect(readSession()?.book.collection).toEqual(s.cards);
  hit(/Hear the finale/);
  expect(screen.getByText(/REPLAY/)).toBeInTheDocument();
  hit("Pause");
  expect(parseChimeJournal(storage.get(CHIME_STORY_KEY)!)).toEqual(story);
  expect(screen.getByRole("button",{name:"Another stay"})).toBeEnabled();
  hit(/Lobby/);
  expect(onHome).toHaveBeenCalledOnce();
});
