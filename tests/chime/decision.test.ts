import { describe, expect, it } from "vitest";
import { begin, canRing, cleared, met, missingChance, step, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { caution, chapelHint } from "@/chime/feedback/decision";
import { twinReplay } from "@/chime/lesson/twinReplay";
import type { Action } from "@/chime/types";

const zh=translateFor(false), en=translateFor(true);
const bank=(s:Stay, action:Action)=>step(s,{type:"collect",action});
const quiet=(s:Stay)=>{
  for(const action of ["keep",0,1,2,"chime"] as const)expect(caution(s,action,zh)).toBeNull();
};

describe("Twin Star · avoidable losses only",()=>{
  it.each([838,412] as const)("checks all visible last-ticket choices against actual payment, seed %i",seed=>{
    const s=twinReplay(seed)!;
    const before=structuredClone(s);
    for(const move of ["keep",0,1,2] as const){
      const warning=caution(s,move,en);
      expect(warning===null).toBe(cleared(bank(s,move)));
      expect(warning?.length??0).toBeLessThanOrEqual(34);
      expect((caution(s,move,zh)??"").length).toBeLessThanOrEqual(16);
    }
    expect(caution(s,"chime",zh)).toBeNull();
    expect(s).toEqual(before);
  });

  it("distinguishes a missing star from a fee shortfall after the allowed top-up",()=>{
    const s={...twinReplay(838)!,bag:100};
    expect(caution(s,"keep",zh)).toContain("用齿");
    expect(caution(s,1,zh)).toBeNull();
    expect(caution({...s,exchanged:true},1,zh)).toContain("差 80");
    const spent:Stay={...s,firstStar:true,spins:s.spins.map(x=>x.ordinal===3?{...x,action:1,payout:632}:{...x,payout:0})};
    expect(caution(spent,0,zh)).toContain("原盘");
    expect(caution(spent,"keep",zh)).toBeNull();
  });

  it("protects the last notch, including a ring as the only alternative",()=>{
    const end=twinReplay(412)!;
    const fourth={...end,spins:end.spins.slice(0,3)};
    expect(missingChance(bank(fourth,0))).toBe("notch");
    expect(caution(fourth,0,zh)).toContain("没分");
    expect(caution(fourth,1,zh)).toBeNull();
    expect(caution(fourth,"keep",zh)).toBeNull();
    const bell:Stay={...end,pending:[4,5,3],machine:{...begin(1,"chapel").machine,omen:2}};
    for(const move of ["keep",0,1,2] as const)expect(cleared(bank(bell,move))).toBe(false);
    expect(cleared(bank(bell,"chime"))).toBe(true);
    expect(caution(bell,"keep",en)).toContain("notch");
    expect(caution(bell,"chime",en)).toBeNull();
    quiet({...bell,machine:{...bell.machine,omen:1}});
  });

  it("does not claim there is a way out when every visible choice leaves too few tickets",()=>{
    const s=twinReplay(838)!;
    const fifth:Stay={...s,firstStar:null,pending:[0,1,0],machine:begin(1).machine,
      spins:s.spins.slice(0,4).map(x=>({...x,payout:0}))};
    expect(missingChance(bank(fifth,"keep"))).toBe("tickets");
    expect(caution(fifth,"keep",zh)).toContain("只剩一张");
    expect(caution(fifth,0,zh)).toBeNull();
    quiet({...fifth,pending:[4,5,3]});
    quiet({...s,spins:s.spins.map(x=>({...x,payout:x.ordinal===3?1:0}))});
    quiet({...s,gear:false});
    quiet({...s,spins:[]});
    quiet(bank(s,"keep"));
  });
});

describe("Chapel · a visible Garden vine is not a second device",()=>{
  const start=begin(13,"chapel");
  const s:Stay={...start,room:1,phase:"choose",pending:[7,1,0],machine:{...start.machine,omen:2}};

  it("suggests ringing only when it completes the task that keeping would miss",()=>{
    expect(canRing(s)).toBe(true);
    expect(met(bank(s,"keep"))).toBe(false);
    expect(met(bank(s,"chime"))).toBe(true);
    expect(chapelHint(s,zh)).toContain("敲钟");
    expect(chapelHint(s,en)).toContain("ring to finish");
    expect(chapelHint({...s,gear:false},zh)).toContain("没齿");
    expect(chapelHint({...s,pending:[1,1,0]},en)).toContain("no 7");
    const charging={...s,machine:{...s.machine,omen:1}};
    expect(chapelHint({...charging,rules:9},en)).toContain("not charged");
    expect(chapelHint(charging,en)).toBeNull(); // c10 natural diagonal charges and qualifies.
  });

  it("stays quiet for a lit accessory, a past completion, the other diagonal or another room/core",()=>{
    expect(chapelHint({...s,machine:{...s.machine,parts:["hymn"]}},zh)).toBeNull();
    expect(chapelHint({...s,spins:bank(s,"chime").spins},zh)).toBeNull();
    expect(chapelHint({...s,lamp:"diagonal-down"},zh)).toBeNull();
    expect(chapelHint({...s,room:6,royal:[2,3]},zh)).toBeNull();
    expect(chapelHint({...s,room:6,royal:[1,2]},zh)).toContain("点亮花园");
    expect(chapelHint({...s,machine:begin(13).machine},zh)).toBeNull();
    expect(chapelHint(start,zh)).toBeNull();
    quiet(s);
  });
});
