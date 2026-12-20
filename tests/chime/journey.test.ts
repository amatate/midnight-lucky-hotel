import { describe, expect, it, vi, afterEach } from "vitest";
import { ARCHIVE_KEY } from "@/persistence/archives";
import { STORY_KEY } from "@/story/story-journal";
import { CLASSIC_KEY } from "@/classic/storage";
import { begin, canRing, cleared, deficit, offers, preview, roomAt, step, total, type Command, type Stay } from "@/chime/campaign";
import { CHIME_SAVE, dispatch, openStay, readSession, restore, saveSession, type Session } from "@/chime/journal";
import type { Action, Part } from "@/chime/types";

const keep = { type: "collect", action: "keep" } as const;
const pull = { type: "pull" } as const;
const retry = { type: "retry" } as const;
const skip = { type: "install", part: null } as const;

function negotiate(session: Session, cmd: Command) {
  const next = dispatch(session, cmd);
  expect(next, `${session.stay.phase} → ${cmd.type}`).not.toBe(session);
  return next;
}

describe("Three tickets, one notch", () => {
  it("uses a real preview once, resumes on the following ticket and never pulls past the rest stop", () => {
    const start = openStay(2, "security");
    const ready = negotiate(start, pull);
    const before = JSON.stringify(ready);
    const {machine,...result} = preview(ready.stay, 1);
    preview(ready.stay, 2);
    preview(ready.stay, "keep");
    expect(JSON.stringify(ready)).toEqual(before);
    const joined = negotiate(ready, { type: "collect", action: 1, again: true });
    expect(joined.stay.machine).toEqual(machine);
    expect(joined.stay.spins[0]).toMatchObject({ ...result, ordinal: 1, action: 1, gear: true });
    expect(joined.stay.gear).toBe(false);
    const separate = negotiate(negotiate(ready, { type:"collect", action:1 }), pull);
    expect(joined.stay).toEqual(separate.stay);
    const reloaded = restore(JSON.stringify(joined.book));
    expect(reloaded).toEqual(joined);
    expect(dispatch(reloaded, pull)).toBe(reloaded);
    expect(dispatch(reloaded, { type: "collect", action: 2 })).toBe(reloaded);
    const second = negotiate(reloaded, keep);
    expect(dispatch(second, keep)).toBe(second);
    const rest = negotiate(negotiate(second, pull), { ...keep, again: true });
    expect(rest.stay).toMatchObject({ phase:"rest", pending:null, gear:true });
    expect(rest.stay.spins).toHaveLength(3);
    expect(dispatch(rest, pull)).toBe(rest);
    expect(dispatch(rest, keep)).toBe(rest);
    expect(negotiate(rest, skip).stay.gear).toBe(true);
  });

  it("commits one physical edit instead of fitting a part and reconstructs the next pull", () => {
    let session=openStay(3100,"repair");
    const trim={type:"tune",edit:{kind:"trim",reel:2,index:1}} as const;
    expect(dispatch(session,trim)).toBe(session);
    for(let i=0;i<3;i++)session=negotiate(negotiate(session,pull),keep);
    const tuned=negotiate(session,trim);
    expect(tuned.stay.machine.reels[2]).toHaveLength(session.stay.machine.reels[2].length-1);
    expect(dispatch(tuned,trim)).toBe(tuned);
    expect(dispatch(tuned,skip)).toBe(tuned);
    const next=negotiate(tuned,pull);
    expect(restore(JSON.stringify(next.book))).toEqual(next);
    const altered={...trim,edit:{...trim.edit,index:90}};
    expect(()=>restore(JSON.stringify({...session.book,commands:[...session.book.commands,altered]}))).toThrow();
  });

  it("only redraws the third offer at the break where a ticket's value was spent", () => {
    const first:Stay={...begin(1),room:1,phase:"rest",bag:90};
    const redraw=step(first,{type:"exchange"});
    expect(offers(redraw)[2]).not.toBe(offers(first)[2]);
    let s=step(redraw,skip);
    for(let i=0;i<3;i++)s=step(step(s,pull),keep);
    expect(offers(s)).toEqual(offers({...s,exchanged:false,redrawAt:null}));
    expect(step(s,{type:"exchange"})).toBe(s);
  });

  it("cannot ring early or consume the same notch twice", () => {
    const opening = begin(1, "chapel");
    const pending = { ...step(opening, pull), pending: [7,0,0] as const };
    const ring = { type:"collect", action:"chime" } as const;
    expect(step(pending, ring)).toBe(pending);
    const charged = { ...pending, machine:{ ...pending.machine, omen:2 } };
    expect(canRing(charged)).toBe(true);
    const next = step(charged, ring);
    expect(next.machine.omen).toBe(0);
    expect(next.spins[0]!.effects).toContainEqual(expect.objectContaining({source:"chapel", amount:45}));
    const following = step(next,pull);
    expect(step(following,{ type:"collect", action:0 })).toBe(following);
  });
});

// No synthesized wallet or room skips. A greedy current-board player with
// fixed equipment preferences makes progress using only real commands.
function runFullJourney(seed: number) {
  let session = openStay(seed,"kitchen");
  // Seed 3's top-up is a c9 save. It must survive the change to unnudged twins.
  if(seed===3){
    const { rules, ...old }=session.book;
    session=restore(JSON.stringify(old));
    expect(session.stay.rules).toBe(9);
  }
  const send = (cmd:Command) => { session = negotiate(session,cmd); };
  const priority: Part[] = ["twins","curtain","infection","supper","warmth","echo","hymn"];
  for (let room=0; room<7; room++) {
    const rule=roomAt(session.stay);
    for (let i=0;i<rule.tickets;i++) {
      if (session.stay.phase === "rest") {
        const choices=offers(session.stay);
        const part=priority.find(p => choices.includes(p)) ?? null;
        send({type:"install",part:session.stay.machine.parts.length<4 ? part : null});
      }
      send(pull);
      const s=session.stay;
      const best = ([0,1,2] as const).reduce<Action>((best,idx) =>
        s.gear && preview(s,idx).payout>preview(s,best).payout ? idx : best, "keep");
      send({type:"collect", action:best});
      const after=session.stay;
      if (room===4 && i<rule.tickets-1 && after.recording===null && after.spins[i]!.payout>=rule.bet) {
        send({ type:"record", index:i });
      }
    }
    const bill=session.stay;
    expect(bill.phase).toBe("bill");
    expect(cleared(bill)).toBe(true);
    expect(dispatch(session,retry)).toBe(session);
    expect(dispatch(session,{ type:"pay",index:rule.tickets })).toBe(session);
    const pay = {type:"pay", index:0} as const;
    send(pay);
    expect(dispatch(session,pay)).toBe(session);
    expect(session.stay.bag).toBe(bill.bag+total(bill)-rule.fee);
    expect(session.book.collection[room]).toMatchObject({
      room, topup:deficit(bill), total:total(bill), spin:{ordinal:1,grid:bill.spins[0]!.grid}
    });
    session = restore(JSON.stringify(session.book));
    expect(session.stay.cards).toEqual(session.book.collection);
    if(room<6)send({type:"next"});
  }
  return session;
}

describe("Chime room boundaries", () => {
  it.each([6,3])("pays seven bills exactly once and keeps personal prints after checkout (seed %i)", seed => {
    const paid = runFullJourney(seed);
    expect(paid.stay.cards).toHaveLength(7);
    if(seed===3) expect(paid.stay.cards.some(card=>card.topup>0)).toBe(true);
    expect(dispatch(paid,{ type:"next" })).toBe(paid);
    const left = negotiate(paid,{ type:"leave" });
    expect(dispatch(left,{ type:"leave" })).toBe(left);
    const fresh = openStay(41,"repair",0,left.book);
    expect(fresh.stay).toEqual(begin(41,"repair"));
    expect(fresh.book.collection).toEqual(paid.stay.cards);
    expect(restore(JSON.stringify(fresh.book))).toEqual(fresh);
  });

  it("restores entry parts, bench, bag and offers a new set of stops exactly once", () => {
    const start = begin(7,"security",4);
    const entry:Stay["entry"]={ machine:start.machine, bag:100, bench:["infection"] };
    const s:Stay={...start,entry,bench:entry.bench,bag:entry.bag};
    const first = step(s,pull);
    let failed:Stay={...s,phase:"rest"};
    failed=step(failed,{ type:"exchange" });
    expect(failed.exchanged).toBe(true);
    expect(failed.bag).toBe(40);
    expect(step(failed,{type:"exchange"})).toBe(failed);
    failed=step(failed,{ type:"install",part:offers(failed)[0]!,slot:0 });
    expect(failed.bench).not.toEqual(entry.bench);
    for(let i=0;i<roomAt(s).tickets;i++) {
      if (failed.phase==="rest")failed=step(failed,skip);
      failed=step(step(failed,pull),keep);
    }
    expect(failed.phase).toBe("bill");
    expect(cleared(failed)).toBe(false); // No recording was selected.
    expect(step(failed,{type:"pay",index:0})).toBe(failed);
    const again=step(failed,retry);
    expect(again).toMatchObject({ ...entry, phase:"rest", retry:4, spins:[], pending:null, exchanged:false });
    expect(step(step(again,skip),pull).pending).not.toEqual(first.pending);
    const secondFailure:Stay={...failed,retry:again.retry};
    expect(step(secondFailure,retry)).toBe(secondFailure);
  });

  it("never sells an exchange if all available candidates already fit in the display", () => {
    const rest:Stay={ ...begin(7,"chapel",4), phase:"rest", bag:500, bench:["infection","lacquer"] };
    expect(offers(rest).length).toBeLessThan(3);
    expect(step(rest,{type:"exchange"})).toBe(rest);
  });
});

describe("Chime save boundary", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  function isolatedStore() {
    const data = new Map([ARCHIVE_KEY,STORY_KEY,CLASSIC_KEY].map(k => [k, "existing profile"]));
    const setItem=vi.fn((k:string,v:string) => { data.set(k,v); });
    vi.stubGlobal("localStorage",{ getItem:(k:string)=>data.get(k)??null, setItem });
    return { data, setItem };
  }

  it("rejects stale writers and storage failures without touching any other key", () => {
    const {data,setItem}=isolatedStore();
    expect(readSession()).toBeNull();
    const origin=openStay(3,"repair");
    saveSession(origin,null);
    const copy=readSession()!;
    const first=negotiate(origin,pull);
    saveSession(first,origin);
    expect(()=>saveSession(negotiate(copy,{type:"leave"}),copy)).toThrow("another tab");
    setItem.mockImplementationOnce(()=>{ throw new Error("quota"); });
    expect(()=>saveSession(negotiate(first,keep),first)).toThrow("quota");
    expect(readSession()).toEqual(first);
    expect(setItem.mock.calls.every(([k])=>k===CHIME_SAVE)).toBe(true);
    expect([...data.values()].filter(x=>x==="existing profile")).toHaveLength(3);
  });

  it("refuses unknown versions, invalid transitions and malformed payloads without overwriting the original", () => {
    const {data,setItem}=isolatedStore();
    const base = openStay(5,"security").book;
    const malformed = [
      "{", JSON.stringify({...base,version:2}), JSON.stringify({...base,core:"mystery"}),
      ...[[keep], [pull,pull], [{...pull,slot:3}], [pull,{...keep,again:"yes"}], [null]].map(
        commands=>JSON.stringify({...base,revision:3,commands}))
    ];
    for (const raw of malformed) {
      data.set(CHIME_SAVE,raw);
      expect(readSession).toThrow();
      expect(()=>saveSession(openStay(1,"kitchen"),null)).toThrow();
      expect(data.get(CHIME_SAVE)).toBe(raw);
    }
    expect(setItem).not.toHaveBeenCalled();
  });

  it("rejects damaged prior prints, duplicate rooms and a missing paid room", () => {
    const {book}=runFullJourney(6);
    const card=book.collection[0]!;
    const damaged=[
      [card,card], [{...card,topup:5}], [{...card,room:8}],
      ...[{ordinal:0},{action:false},{grid:[[]]},{lines:[null]},{effects:[null]},
        {effects:[{source:"kitchen",amount:card.spin.payout,cells:[[0,3]]}]},
        {payout:card.spin.payout+1}].map(diff=>[{...card,spin:{...card.spin,...diff}}])
    ];
    const fresh=openStay(11,"chapel",2,book);
    for(const collection of damaged) {
      expect(()=>restore(JSON.stringify({...fresh.book,collection}))).toThrow();
    }
    expect(()=>restore(JSON.stringify({...book,collection:book.collection.slice(1)}))).toThrow();
  });
});
