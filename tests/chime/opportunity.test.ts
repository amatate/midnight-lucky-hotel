import { expect, it } from "vitest";
import { canRing, cleared, met, preview, step, type Command } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { bellFeed, weldChance } from "@/chime/feedback/weld";
import { dispatch, openStay, type Session } from "@/chime/journal";
import { duoState } from "@/chime/duo/duo";
import { signatureOptions, tradeText } from "@/chime/duo/opportunity";
import type { Action } from "@/chime/types";

function run(s:Session,...commands:Command[]) {
  for(const command of commands){
    const next=dispatch(s,command);
    expect(next).not.toBe(s);
    s=next;
  }
  return s;
}
const pull={type:"pull"} as const;
const hand=(...a:Action[])=>a.flatMap(action=>[pull,{type:"collect",action} as const]);
const pass={type:"install",part:null} as const;
const zh=translateFor(false),en=translateFor(true);

it("doesn't steer Rika into signing a losing ticket instead of paying rent",()=>{
  const s=run(openStay(222,"kitchen"),{type:"core",core:"repair"},
    ...hand("keep",2,"keep"),{type:"install",part:"hymn"},...hand("keep","keep"),pull);
  const snapshot=JSON.stringify(s);
  const {notes,risks}=signatureOptions(s.stay,duoState(s));
  expect(notes).not.toContain(2);
  expect(risks.get(2)).toEqual({kind:"fee",gap:5});
  expect(JSON.stringify(s)).toBe(snapshot);
  const signed=run(s,{type:"collect",action:2});
  expect(cleared(signed.stay)).toBe(false);
  expect(duoState(signed).stamps.repair?.ticket.ordinal).toBe(6);
  expect(cleared(step(s.stay,{type:"collect",action:0}))).toBe(true);
});

it("signals an unfinished Garden task even when ringing would pay more than enough",()=>{
  const s=run(openStay(68,"kitchen"),...hand("keep",2,"keep"),{type:"core",core:"security"},
    {type:"install",part:"sugar"},...hand(2,"keep","keep"),{type:"pay",index:0},
    {type:"next"},{type:"core",core:"repair"},...hand(2,"keep","keep"),
    {type:"core",core:"chapel"},{type:"install",part:"warmth"},...hand("keep",2,"keep"),
    {type:"install",part:"curtain"},...hand("keep","keep"),pull);
  expect(canRing(s.stay)).toBe(true);
  const {notes,risks}=signatureOptions(s.stay,duoState(s));
  expect(notes).not.toContain("chime");
  expect(risks.get("chime")).toEqual({kind:"pair"});
  expect(met(step(s.stay,{type:"collect",action:"chime"}))).toBe(false);
  expect(cleared(step(s.stay,{type:"collect",action:1}))).toBe(true);
});

it("does not offer a second signature or hide safe signatures for a lower payout",()=>{
  const s=run(openStay(1,"repair"),pull);
  expect(signatureOptions(s.stay,duoState(s)).notes).toContain(2);
  const next=run(s,{type:"collect",action:2},pull);
  expect(signatureOptions(next.stay,duoState(next))).toEqual({notes:[],risks:new Map()});
});

it("warns before trading a permanent weld for a scoreless signature, but still honors that choice",()=>{
  const s=run(openStay(16,"repair"),pull);
  const {notes,risks}=signatureOptions(s.stay,duoState(s));
  expect(notes).not.toContain(2);
  expect(risks.get(2)).toEqual({kind:"weld"});
  expect(tradeText(risks.get(2)!,zh)).toContain("复原");
  expect(tradeText(risks.get(2)!,en)).toContain("permanent");
  expect(preview(s.stay,"keep")).toMatchObject({payout:21,machine:{silver:1}});
  const signed=run(s,{type:"collect",action:2});
  expect(signed.stay.machine.silver).toBe(0);
  expect(duoState(signed).latest?.ticket.payout).toBe(0);
  expect(weldChance(s.stay,zh)).toBeNull();
});

it("distinguishes two signature nudges when only one improves on the original weld",()=>{
  const s=run(openStay(13,"repair"),...hand("keep","keep","keep"),pass,pull);
  const {notes,risks}=signatureOptions(s.stay,duoState(s));
  expect(preview(s.stay,"keep").payout).toBe(15);
  expect(preview(s.stay,1).payout).toBe(6);
  expect(preview(s.stay,2).payout).toBe(18);
  expect(risks.get(1)).toEqual({kind:"weld"});
  expect(notes).toEqual([2]);
});

it("teaches a lasting weld using bells already on the glass without giving away the move",()=>{
  const s=run(openStay(13,"repair"),...hand(0,"keep","keep"),pass,...hand("keep","keep"),pull);
  const saved=JSON.stringify(s);
  expect(duoState(s).count).toBe(1);
  expect(([0,1,2] as const).some(i=>bellFeed(s.stay,i))).toBe(false);
  expect(preview(s.stay,"keep")).toMatchObject({payout:6,machine:{silver:1}});
  expect(preview(s.stay,0)).toMatchObject({payout:79,machine:{silver:2}});
  expect(weldChance(s.stay,zh)).toMatch(/试拨.*永久焊/);
  expect(weldChance(s.stay,zh)).not.toMatch(/[左中右0-9]/);
  expect(weldChance(s.stay,en)).toContain("permanent");
  expect(weldChance({...s.stay,gear:false},zh)).toBeNull();
  expect(weldChance({...s.stay,room:1},zh)).toBeNull();
  expect(JSON.stringify(s)).toBe(saved);
});

it("does not suggest a bigger weld that still cannot pay the last bill",()=>{
  const s=run(openStay(6,"repair"),...hand("keep","keep","keep"),pass,...hand("keep","keep"),pull);
  expect(preview(s.stay,2).payout).toBeGreaterThan(preview(s.stay,"keep").payout);
  expect(preview(s.stay,2).machine.silver).toBeGreaterThan(s.stay.machine.silver);
  expect(signatureOptions(s.stay,duoState(s)).risks.get(2)).toEqual({kind:"fee",gap:2});
  expect(weldChance(s.stay,zh)).toBeNull();
});
