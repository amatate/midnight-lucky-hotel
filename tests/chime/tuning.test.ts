import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import type { ReelSet } from "@/core/types";
import { score } from "@/chime/score";
import { TuningBench } from "@/chime/TuningBench";
import { isTune, tune, type Tune } from "@/chime/tuning";
import { newMachine, type Machine } from "@/chime/types";

const machine = newMachine("kitchen", BASE_REELS);
const trim = {kind:"trim",reel:0,index:4} as const;
const copy = {kind:"copy",reel:0,index:1} as const;
const swap = {kind:"swap",reel:0,index:0,other:1} as const;
const reset = {kind:"reset",reel:0} as const;
afterEach(cleanup);

describe("Single-use strip edits", () => {
  it("trims, copies the neighbor and restores only the selected strip", () => {
    const before = structuredClone(machine);
    const cut = tune(machine,trim)!;
    expect(cut.reels[0]).toEqual(BASE_REELS[0].filter((_,i)=>i!==4));
    const added = tune(cut,copy)!;
    expect(added.reels[0].slice(0,4)).toEqual(["cherry","lemon","lemon","cherry"]);
    expect(added.reels[1]).toBe(machine.reels[1]);
    expect(added.reels[2]).toBe(machine.reels[2]);
    expect(tune(added,reset)).toEqual(machine);
    expect(tune(machine,reset)).toBeNull();
    expect(machine).toEqual(before);
  });
  it("swaps within one strip and refuses no-op exchanges", () => {
    const edited = tune(machine,swap)!;
    expect(edited.reels[0].slice(0,3)).toEqual(["lemon","cherry","cherry"]);
    expect(tune(edited,swap)).toEqual(machine);
    expect(tune(machine,{...swap,other:2})).toBeNull();
    expect(tune(machine,{...swap,other:0})).toBeNull();
  });

  it("rejects invalid command shapes, invalid physical positions and special copies", () => {
    const bad: unknown[] = [null,undefined,3,{},[copy],{...copy,reel:3},{...copy,index:-1},
      {...copy,index:16},{...swap,other:0.5},{...copy,kind:"paint"},{...reset,index:0},
      {...copy,index:"1"},{...swap,reel:null}, {...copy,index:NaN}];
    for(const edit of bad) {
      expect(isTune(edit)).toBe(false);
      expect(tune(machine,edit as Tune)).toBeNull();
    }
    expect(isTune(JSON.parse(JSON.stringify(swap)))).toBe(true);
    expect(tune(machine,{...copy,index:12})).toBeNull();
    expect(tune(machine,{...swap,other:12})).toBeNull();
    for(const symbol of ["wild","crack","food","blank"] as const) {
      const reels: [...ReelSet]=[...BASE_REELS];
      reels[0]=[symbol,...BASE_REELS[0].slice(1)];
      expect(tune({...machine,reels},{...copy,index:0})).toBeNull();
    }
  });

  it("enforces both tape length limits and never refunds a weld", () => {
    let edited:Machine=machine;
    for(let i=0;i<4;i++) edited=tune(edited,copy)!;
    expect(edited.reels[0]).toHaveLength(16);
    expect(tune(edited,copy)).toBeNull();
    for(let i=0;i<6;i++) edited=tune(edited,trim)!;
    expect(edited.reels[0]).toHaveLength(10);
    expect(tune(edited,trim)).toBeNull();

    const repair=newMachine("repair",BASE_REELS);
    const stops=[3,2,0] as const;
    const one=score(repair,stops,"keep",10,false,null).machine;
    expect(one.reels[0][3]).toBe("wild");
    expect(tune(one,{...trim,index:3})!.silver).toBe(1);
    const two=score(tune(one,reset)!,stops,"keep",10,false,null).machine;
    const last=score(tune(two,reset)!,stops,"keep",10,false,null);
    expect(last.machine.silver).toBe(2);
    expect(last.machine.reels[0][3]).toBe("bell");
    expect(last.effects).toContainEqual(expect.objectContaining({source:"repair",amount:8}));
  });
});

describe("Tuning bench", () => {
  it("requires explicit confirmation after selecting the exact positions", async () => {
    const onApply=vi.fn();
    render(createElement(TuningBench,{machine,english:true,onApply}));
    fireEvent.click(screen.getByText("Edit reel strips"));
    fireEvent.click(await screen.findByRole("button",{name:"Copy"}));
    const apply=screen.getByRole("button",{name:/Apply/});
    fireEvent.click(screen.getByRole("button",{name:"#12 Wild"}));
    expect(apply).toBeDisabled();
    fireEvent.click(screen.getByRole("button",{name:"#2 Lemon"}));
    expect(apply).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("3/12 → 4/13");
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(apply);
    expect(onApply).toHaveBeenCalledExactlyOnceWith(copy);
  });

  it("warns about a lost wild on reset and labels practice edits", async () => {
    const one=score(newMachine("repair",BASE_REELS),[3,2,0],"keep",10,false,null).machine;
    const onApply=vi.fn();
    render(createElement(TuningBench,{machine:one,english:false,sandbox:true,onApply}));
    fireEvent.click(screen.getByText("改装轮带"));
    fireEvent.click(await screen.findByRole("button",{name:"退磁器"}));
    expect(screen.getByRole("status")).toHaveTextContent("将失去 1 颗百搭。已用焊接次数不退。");
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:/只改这台试机/}));
    expect(onApply).toHaveBeenCalledExactlyOnceWith(reset);
  });
});
