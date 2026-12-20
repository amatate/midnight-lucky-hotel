import { describe, expect, it } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import type { ReelStrip, StopSet, SymbolId } from "@/core/types";
import { gridAt, nudgeStops, score } from "@/chime/score";
import { newMachine, type Core, type Machine, type Settlement, type Source } from "@/chime/types";

const review: StopSet = [0, 1, 0];
const origin: StopSet = [0, 0, 0];

function fixture(core: Core, left: string, center: string, right: string): Machine {
  const names: Record<string, SymbolId> = { c: "cherry", l: "lemon", b: "bell", "7": "seven", "*": "wild", "-": "blank" };
  const strip = (col: string): ReelStrip => [...col].map(id => names[id]!);
  return newMachine(core, [strip(left), strip(center), strip(right)]);
}

const receipt = (s: Settlement) => Object.fromEntries(s.effects.map(e => [e.source, e.amount]));
const value = (s: Settlement, source: Source) => s.effects.find(e => e.source === source)?.amount;

describe("one click, one real position", () => {
  it("matches the producer example, keeps previews pure and lights only the actual diagonal", () => {
    const machine = newMachine("kitchen", BASE_REELS);
    const before = structuredClone(machine);
    const previews = (["keep", 0, 1, 2] as const).map(a => score(machine, review, a, 10, false, "diagonal-up"));
    expect(previews.map(s => s.payout)).toEqual([0, 15, 0, 6]);
    expect(receipt(previews[1]!)).toEqual({base: 15, lamp: 0});
    expect(previews[3]!.machine.fruit).toBe(2);
    expect(value(previews[3]!, "lamp")).toBeUndefined();
    expect(score({...machine, fruit: 2}, review, 2, 10, false, null).payout).toBe(26);
    expect(score({...machine, core: "security"}, review, 2, 10, false, null).payout).toBe(12);
    expect(score(machine, review, 2, 10, false, "diagonal-up")).toEqual(previews[3]);
    expect(machine).toEqual(before);
  });

  it("wraps on the selected strip only, even when editing made them different lengths", () => {
    const { reels } = fixture("repair", "cclb", "bcl-7", "cbl");
    const stops = nudgeStops(reels, [3, 4, 2], 1);
    expect(stops).toEqual([3, 0, 2]);
    expect(gridAt(reels, stops)).toEqual([
      ["bell", "cherry", "cherry"], ["bell", "cherry", "lemon"], ["lemon", "cherry", "bell"]
    ]);
  });
});

describe("fruit and timed accessories", () => {
  it("charges once across five fruit lines; twins can open but never double-pay", () => {
    const m = fixture("kitchen", "ccc", "ccc", "ccc");
    m.parts = ["twins", "pastry", "curtain", "supper"];
    const hit = score(m, origin, "keep", 10, false, null);
    expect(receipt(hit)).toEqual({base:30, kitchen:0, twins:20, pastry:0, curtain:6, supper:6});
    expect(hit.machine).toMatchObject({fruit:0, pastry:true});
    const next = score({...hit.machine, fruit:2}, origin, "keep", 10, true, null);
    expect(next.payout).toBe(56);
    expect(next.machine).toMatchObject({fruit:0, used:[]});
    expect(value(next, "twins")).toBeUndefined();
    expect(value(next, "supper")).toBeUndefined();
    expect(value(score(next.machine, origin, "keep", 10, false, null), "supper")).toBe(6);
  });

  it("shows infection now, applies lacquer next draw and never recharges from the recheck", () => {
    const m = fixture("kitchen", "lc-", "ll-", "ll-");
    m.parts = ["infection", "lacquer", "echo", "curtain"];
    const hit = score(m, origin, "keep", 10, false, null);
    expect(receipt(hit)).toEqual({base:9, kitchen:0, infection:0, lacquer:0, recheck:9, echo:10, curtain:6});
    expect(hit.grid[1][0]).toBe("lemon");
    expect(hit.machine.reels[1][0]).toBe("bell");
    expect(hit.machine.reels[0][1]).toBe("lemon");
    expect(hit.machine.fruit).toBe(2);
    expect(m.reels[0][1]).toBe("cherry");
    const sameRound = score({...hit.machine, reels:m.reels}, origin, "keep", 10, false, null);
    expect(receipt(sameRound)).toEqual({base:9, kitchen:20, infection:0, recheck:9, curtain:6});
    expect(sameRound.machine.reels[0][1]).toBe("cherry");
    expect(receipt(score(sameRound.machine, origin, "keep", 10, true, null))).toEqual({base:9,kitchen:0});
  });

  it("lets a real lemon line root after a Wild or a nudge already bloomed this round", () => {
    const m = fixture("kitchen","*c--lc-","ll--ll-","ll--ll-");
    m.parts = ["infection"];
    const wild = score(m,origin,"keep",10,false,null);
    const nudged = score(m,[3,4,4],0,10,false,null);
    for (const hit of [wild,nudged]) {
      expect(hit.grid[0][1]).toBe("lemon");
      expect(hit.machine.rooted).toBeFalsy();
      expect(hit.machine.reels).toEqual(m.reels);
      expect(hit.machine.used).toContain("infection");
      const natural = score(hit.machine,[4,4,4],"keep",10,false,null);
      expect(natural.machine.rooted).toBe(true);
      expect(natural.machine.reels[0][5]).toBe("lemon");
    }
  });

  it("searches all lines for a natural root and never spends charges without a target", () => {
    const m = fixture("kitchen","*lc","ll-","ll-");
    m.parts = ["infection"];
    const root = score(m,origin,"keep",10,false,null);
    expect(root.machine.rooted).toBe(true);
    expect(root.machine.reels[0][2]).toBe("lemon");
    const full = score({...m,reels:fixture("kitchen","lll","lll","lll").reels},origin,"keep",10,false,null);
    expect(full.machine.rooted).toBeFalsy();
    expect(full.machine.used).not.toContain("infection");
    expect(value(full,"infection")).toBeUndefined();
  });

  it("roots just one lemon per room; later rounds still repaint and pay the new line", () => {
    const m = fixture("kitchen","lc--lc-","ll--ll-","ll--ll-");
    m.parts = ["infection"];
    const first=score(m,origin,"keep",10,true,null);
    expect(first.machine.rooted).toBe(true);
    expect(first.machine.reels[0][1]).toBe("lemon");
    const later=score(first.machine,[4,4,4],"keep",10,false,null);
    expect(later.grid[0][1]).toBe("lemon");
    expect(value(later,"recheck")).toBe(9);
    expect(later.machine.reels[0][5]).toBe("cherry");
  });
});

describe("recovery and physical blanks", () => {
  it("caps recoveries at one and lets an earlier jar arm pastry, not vice versa", () => {
    const m = fixture("security", "---", "---", "---");
    m.parts = ["sugar", "pastry"];
    m.sugar = 2;
    const hit = score(m, origin, "keep", 10, false, null);
    expect(receipt(hit)).toEqual({security:6, sugar:20, pastry:0});
    expect(hit.machine).toMatchObject({scrap:1, sugar:0, pastry:true});
    expect(score({...m, parts:["pastry","sugar"]}, origin, "keep", 10, false, null).machine.pastry).toBe(false);
    const snack = score({...hit.machine, reels:BASE_REELS}, review, 0, 10, false, null);
    expect(snack.machine.pastry).toBe(false); // A new bell is not a fruit.
    expect(value(snack, "pastry")).toBeUndefined();
    const fruit = score({...hit.machine, reels:BASE_REELS}, origin, 1, 10, false, null);
    expect(fruit.grid[1][2]).toBe("wild");
    expect(fruit.machine.reels[1][3]).toBe("cherry");
  });

  it("uses only the first free blank for the watchmaker, respecting rivet priority", () => {
    const m = fixture("security", "-cl", "blc", "bcl");
    m.parts = ["watchmaker","rivet"];
    const filled = score({...m,scrap:1}, origin, "keep", 10, false, null);
    expect(receipt(filled)).toEqual({security:6, watchmaker:0, recheck:15});
    expect(filled.machine.reels[0][0]).toBe("blank");
    const crack = score({...m,rivet:0}, origin, "keep", 10, false, null);
    expect(crack.grid[0][0]).toBe("crack");
    expect(receipt(crack)).toEqual({security:6, rivet:0});
    expect(crack.machine).toMatchObject({scrap:0, rivet:null});
    const miss = score({...m,reels:BASE_REELS}, review, 1, 10, false, null);
    expect(miss.machine.rivet).toBe(1);
  });
});

describe("welding and positive differences", () => {
  it("pays 40 extra, not 55, when silver upgrades an existing 15 line", () => {
    const m = fixture("repair","b--","*--","*--");
    m.parts = ["echo", "curtain"];
    const hit = score(m, origin, "keep", 10, false, null);
    expect(receipt(hit)).toEqual({base:15, repair:0, recheck:40});
    expect(hit.machine.reels[0][0]).toBe("wild");
    expect(hit.lines).toHaveLength(1);
    expect(hit.lines[0]?.symbol).toBe("wild");
    const full = score({...m,silver:2}, origin, "keep", 10, false, null);
    expect(receipt(full)).toEqual({base:15, repair:8});
    expect(full.machine.reels).toEqual(m.reels);
  });

  it("activates cash and the diagonal lamp on a new line, not endless rechecks", () => {
    const m = fixture("repair", "b--", "bc-", "b-c");
    m.parts = ["echo", "curtain", "hymn"];
    const hit = score(m, origin, "keep", 10, false, "diagonal-down");
    expect(receipt(hit)).toEqual({base:15, repair:0, hymn:0, recheck:6, echo:10, curtain:6, lamp:0});
    expect(hit.machine).toMatchObject({silver:1, hymn:true});
    const echo = score({...hit.machine, reels:fixture("repair", "7--", "c--", "c--").reels}, origin, "keep", 10, true, null);
    expect(receipt(echo)).toEqual({hymn:0, recheck:6});
    expect(echo.machine.hymn).toBe(false);
    expect(echo.machine.reels[0][0]).toBe("seven");
  });

  it("can temporarily weld a nudged bell on a miss but never stores it", () => {
    const m = fixture("repair", "---b", "--c", "--c");
    const hit = score(m, origin, 0, 10, false, null);
    expect(receipt(hit)).toEqual({repair:0, recheck:6});
    expect(hit.machine.reels).toEqual(m.reels);
    expect(score(hit.machine, origin, 0, 10, true, null).payout).toBe(0);
  });

  it("can still catch a newly visible bell after a non-bell win", () => {
    const m = fixture("repair","-c-b","c-c","c-c");
    const hit = score(m, origin, 0, 10, false, null);
    expect(receipt(hit)).toEqual({base:6,repair:0,recheck:6});
    expect(hit.machine.silver).toBe(0);
  });
});

describe("patience", () => {
  it("saves only a truly unused gear, avoids overflow credit and spends once", () => {
    const m = newMachine("chapel",BASE_REELS);
    m.parts = ["warmth","supper"];
    m.meal = "other";
    const saved = score(m, review, "keep", 10, true, null);
    expect(saved.machine.omen).toBe(2);
    expect(score(m, review, "keep", 10, true, null, false).machine.omen).toBe(1);
    expect(score(saved.machine, review, "keep", 10, true, null).effects).toEqual([]);
    const win = score({...saved.machine,reels:fixture("chapel", "7--", "7--", "7--").reels}, origin, "chime", 10, true, null);
    expect(receipt(win)).toEqual({base:35, chapel:45, warmth:4, supper:6});
    expect(win.machine).toMatchObject({omen:0,warmth:false});
  });
});
