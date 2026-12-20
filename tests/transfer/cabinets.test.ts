import { createElement } from "react";
import { useDrumBudget } from "@/chime/feedback/motion-budget";
import { act, renderHook, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PartDiscovery } from "@/app/components/PartDiscovery";
import ClassicScreen from "@/classic/ClassicScreen";
import { rememberTutorial } from "@/classic/TutorialBubble";
import * as engine from "@/classic/engine";
import { machineKey } from "@/classic/machine-storage";
import * as machines from "@/classic/machines";
import { createRun } from "@/core/run";
import { getLanguage, setLanguage } from "@/i18n/language";
import { getAudioSettings, setAudioSettings } from "@/presentation/audio-settings";
import { validateCabinets } from "@/transfer/validateCabinets";

vi.mock("@/classic/Reels", () => ({ Reels: () => null }));
vi.mock("@/classic/PayoutTray", () => ({ PayoutTray: () => null }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const prefix = "midnight-lucky-hotel.";
const seeds = { original: 8, diamond: 37, wheel: 16, vault: 2957 };
const inspect = (key: string, data: unknown) => validateCabinets(key, JSON.stringify(data));

describe("pure inspection of a cabinet transfer", () => {
  it.each(machines.MACHINE_IDS)("preserves the exact reserved %s ticket without opening or settling it", id => {
    const key = machineKey(id).slice(prefix.length);
    const initial = machines.createMachine(id, seeds[id]);
    const pending = machines.beginMachineSpin(initial, 1234);
    const raw = JSON.stringify(pending);
    const settleOriginal = vi.spyOn(engine, "settleSpin");
    const settleFeature = vi.spyOn(machines, "settleMachineSpin");
    const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() };
    vi.stubGlobal("localStorage", storage);
    const random = vi.spyOn(crypto, "getRandomValues");
    expect(validateCabinets(key, raw)).toBeUndefined();
    expect(settleOriginal).not.toHaveBeenCalled();
    expect(settleFeature).not.toHaveBeenCalled();
    expect(random).not.toHaveBeenCalled();
    for (const method of Object.values(storage)) expect(method).not.toHaveBeenCalled();
    expect(JSON.parse(raw)).toEqual(pending);
    expect(pending.credits).toBe(990);
    expect(pending.spins).toBe(0);
    expect(pending.history).toHaveLength(0);
    expect(pending.pending).toMatchObject({ordinal:1, at:1234});
  });

  it.each(machines.MACHINE_IDS)("rejects a renamed, damaged or future %s save", id => {
    const key = machineKey(id).slice(prefix.length);
    const state = machines.beginMachineSpin(machines.createMachine(id, seeds[id]), 18);
    for (const other of machines.MACHINE_IDS) {
      if (id !== other) expect(() => inspect(machineKey(other).slice(prefix.length), state)).toThrow();
    }
    expect(() => inspect(key, {...state, version:2})).toThrow();
    expect(() => inspect(key.replace(/v1$/, "v2"), state)).toThrow();
    expect(() => inspect(key, {...state, credits:777})).toThrow();
    expect(() => inspect(key, {...state, pending:{...state.pending, payout:3}})).toThrow();
    expect(() => inspect(key, {...state, pending:{...state.pending, future:true}})).toThrow();
    expect(() => inspect(key, {...state, paid:10, wagered:10})).toThrow();
    expect(() => validateCabinets(key, "{")).toThrow();
  });

  it.each(machines.MACHINE_IDS)("accepts paid %s tickets and truncated histories", id => {
    const key = machineKey(id).slice(prefix.length);
    let state = machines.changeMachineBet(machines.createMachine(id, seeds[id]), 5);
    inspect(key, state);
    for (let i=0; i<100; i++) {
      state = machines.settleMachineSpin(machines.beginMachineSpin(state, i));
      if (!i) inspect(key, state);
    }
    expect(state.history).toHaveLength(80);
    inspect(key, state);
    inspect(key, machines.beginMachineSpin(state, 101));
  });
});

it("accepts all eight preferences exactly as the actual controls and writers store them", async () => {
  const store = new Map<string,string>();
  const language = getLanguage();
  const mix = getAudioSettings();
  const url = location.href;
  const proto = HTMLDialogElement.prototype;
  const modal = Object.getOwnPropertyDescriptor(proto, "showModal");
  const close = Object.getOwnPropertyDescriptor(proto, "close");
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>store.set(key,value)
  });
  proto.showModal = function () { this.open=true; };
  proto.close = function () { this.open=false; };
  try {
    history.replaceState({}, "", "/");
    setAudioSettings({music:0, sfx:1, muted:true});
    setLanguage("en");
    rememberTutorial();
    render(createElement(PartDiscovery, {state:{
      ...createRun(12), phase:"RESOLVING_EFFECTS", nextSpinOrdinal:2,
      partSlots:[{id:"triple-blessing", level:1},null,null,null,null],
      pendingEvents:[{sequence:1, type:"PART_TRIGGERED", partId:"triple-blessing", level:1}]
    }}));
    store.set(machineKey("original"), JSON.stringify(machines.createMachine("original", 5)));
    render(createElement(ClassicScreen, {onHome: vi.fn()}));
    await waitFor(() => expect(screen.getByRole("button", {name:/^SPIN/})).toBeEnabled());
    fireEvent.click(screen.getByRole("button",{name:"SETTINGS"}));
    fireEvent.click(screen.getByRole("checkbox",{name:/Reduced motion/}));
    fireEvent.click(screen.getByRole("checkbox",{name:/3D coin tray/}));
    const {result}=renderHook(()=>useDrumBudget(false,false));
    act(()=>result.current.select(true));
    const expected = {
      "audio.v1":JSON.stringify({music:0,sfx:1,muted:true}), muted:"1", language:"en",
      "reduce-flash":"1", "chime.lightweight":"1", "classic.coins-3d":"0", "classic.tutorial.v1":"seen",
      "discovered-parts-v1":JSON.stringify(["triple-blessing"])
    };
    for (const [suffix, value] of Object.entries(expected)) {
      const raw = store.get(prefix+suffix);
      expect(raw).toBe(value);
      expect(validateCabinets(suffix,raw!)).toBeUndefined();
    }
  } finally {
    cleanup();
    setAudioSettings(mix);
    setLanguage(language, false);
    history.replaceState({}, "", url);
    if (modal) Object.defineProperty(proto,"showModal",modal); else Reflect.deleteProperty(proto,"showModal");
    if (close) Object.defineProperty(proto,"close",close); else Reflect.deleteProperty(proto,"close");
  }
});

it("rejects unknown suffixes, unsupported versions and corrupt preference formats instead of normalizing them", () => {
  const invalid = [
    ["classic.original.v1", "{}"], ["other","0"], ["constructor","0"], ["language","fr"], ["language",'"zh"'],
    ["classic.tutorial.v1","1"], ["classic.tutorial.v2","seen"], ["reduce-flash","true"], ["chime.lightweight","auto"],
    ["muted","false"], ["classic.coins-3d","2"], ["discovered-parts-v1",'["twins"]'],
    ["discovered-parts-v1",'["jam-jar","jam-jar"]'], ["discovered-parts-v1",'{"version":2}'],
    ["audio.v1",'{"music":0.2,"sfx":1e999,"muted":false}']
  ] as const;
  for (const [key,raw] of invalid) expect(() => validateCabinets(key,raw)).toThrow();
  const mix = {music:0.5,sfx:0.75,muted:false};
  for (const change of [{music:-1},{sfx:1.001},{music:"1"},{muted:1},{muted:undefined},{version:2}]) {
    expect(() => inspect("audio.v1", {...mix,...change})).toThrow();
  }
});
