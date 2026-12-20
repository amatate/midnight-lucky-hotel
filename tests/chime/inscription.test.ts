import { afterEach, describe, expect, it, vi } from "vitest";
import { BASE_REELS } from "@/content/base-machine";
import type { StopSet } from "@/core/types";
import { newMachine, type Action, type Core, type Machine } from "@/chime/types";
import { score, type Rules } from "@/chime/score";
import { translateFor } from "@/chime/copy";
import { type KeyCard } from "@/chime/campaign";
import { inscription } from "@/chime/keepsakes/inscription";

const zh = translateFor(false), en = translateFor(true);

function key(core: Core, action: Action, changes: Partial<Machine> = {}, stops: StopSet = [0, 1, 0], rules: Rules = 10): KeyCard {
  const machine = { ...newMachine(core, BASE_REELS), ...changes };
  const { payout, effects, grid, lines } = score(machine, stops, action, 10, false, null, true, rules);
  return { room: 0, spin: { action, payout, effects, grid, lines, ordinal: 2 }, total: 60, topup: 0 };
}

afterEach(() => { vi.restoreAllMocks(); });

describe("A note on the back of one key", () => {
  it("distinguishes a mark, the last scoop and the first scoop of the new batch including c9 nudges", () => {
    expect(inscription(key("kitchen", 2), zh).heading).toBe("拨右轮 · 果酱添一勺");
    expect(inscription(key("kitchen", 2, { fruit: 2 }), zh).heading).toBe("拨右轮 · 果酱开桶");
    const twin = (fruit: number) => key("kitchen", "keep", { fruit, parts: ["twins"] }, [1,0,0]);
    expect(inscription(twin(1), zh).heading).toContain("双生枝开桶");
    expect(inscription(twin(2), zh).heading).toContain("开桶再添一格");
    const c9 = key("kitchen", 2, { parts: ["twins"] }, [0,1,0], 9);
    expect(inscription(c9, en).heading).toBe("Right nudge · Twin harvest");
    expect(inscription(c9, zh).text).not.toMatch(/自然|没拨|不拨/);
  });

  it("recognises Security without a line, the sugar jar and real accessory order", () => {
    const salvage = (changes: Partial<Machine>) => key("security", "keep", { scrap: 1, ...changes }, [4,1,0]);
    expect(inscription(salvage({scrap:0}), zh).heading).toContain("留一份料");
    expect(inscription(salvage({}), zh).heading).toContain("没连线也回收");
    expect(inscription(salvage({sugar:2, parts:["sugar","pastry"]}), en).heading).toContain("Scrap tart");
    expect(inscription(salvage({sugar:2, parts:["pastry","sugar"]}), en).heading).toContain("Sugar salvage");
    const patch = key("security", "keep", {scrap:1, parts:["watchmaker","echo"]}, [4,2,0]);
    expect(inscription(patch, zh).heading).toContain("补铃与复调");
    const loosen = (scrap:number) => key("security", 1, {scrap, parts:["rivet"]}, [0,0,0]);
    expect(inscription(loosen(0), zh).heading).toContain("拨松铆钉");
    expect(inscription(loosen(1), zh).heading).toContain("回收又松钉");
    const cracked = key("security", "keep", {rivet:0, parts:["rivet"]}, [4,1,0]);
    expect(inscription(cracked, zh).heading).toContain("一拆为二");
  });

  it("reads the weld location, not just whether a winning line or nudge exists", () => {
    expect(inscription(key("repair", 0), zh).heading).toBe("拨左轮 · 铃线留焊点");
    const temp = key("repair", 0, {}, [0,0,0]);
    expect(temp.spin.lines.length).toBeGreaterThan(0);
    expect(inscription(temp, zh).heading).toContain("临时焊点");
    expect(inscription(key("repair", 0, {silver:2}), en).heading).toContain("Paid in silver");
  });

  it("tells a chime from either charge and a primed part from a transformation", () => {
    const ring = key("chapel", "chime", {omen:2}, [7,1,0]);
    expect(inscription(ring, zh)).toMatchObject({actor:"mio", heading:"敲钟 · 钟声落袋"});
    expect(inscription(ring, zh).text).toContain("客人");
    expect(inscription({...ring, room:6}, en).actor).toBe("celeste");
    expect(inscription(key("chapel", "keep"), zh).heading).toContain("空盘蓄钟");
    expect(inscription(key("chapel", "keep", {}, [1,1,0]), zh).heading).toContain("留齿蓄钟");
    expect(inscription(key("kitchen", 0, {parts:["hymn"]}), zh).heading).toContain("铃线起拍");
    const hymn = key("kitchen", "keep", {parts:["hymn"], hymn:true}, [7,1,0]);
    expect(inscription(hymn, zh).heading).toContain("礼拜铃变奏");
    const tart = key("kitchen", 1, {parts:["pastry"], pastry:true}, [0,0,0]);
    expect(inscription(tart, zh).heading).toBe("拨中轮 · 点心变百搭");
  });

  it("allows any paid room to hold an ordinary line or a complete miss, without rewriting history", () => {
    const read = vi.spyOn(Storage.prototype, "getItem"), write = vi.spyOn(Storage.prototype, "setItem");
    const plain = key("repair", "keep", {}, [1,0,0]), miss = key("repair", "keep");
    const before = JSON.stringify([plain, miss]);
    const actors = ["mio", "suzu", "shiori", "akane", "celeste", "iris", "mio"];
    for (const [room, actor] of actors.entries()) {
      const card = { ...plain, room };
      const chinese = inscription(card, zh), english = inscription(card, en);
      expect(chinese.actor).toBe(actor);
      expect(english.actor).toBe(actor);
      expect(chinese.text).not.toBe(english.text);
      expect(english.text).not.toMatch(/[一-龥]/);
      expect(inscription({...card, total:900, topup:3}, zh)).toEqual(chinese);
      const rest = inscription({...miss, room}, zh);
      expect(rest.heading).toContain("留原盘");
      expect(rest.text).toContain("没奖金");
      expect(rest.text).not.toMatch(/最高|完成|委托|上次|录下/);
    }
    expect(JSON.stringify([plain, miss])).toBe(before);
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });
});
