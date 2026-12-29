import { expect, it } from "vitest";
import { cleared, preview, projectTicket, total, twinSheet } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { taskHint } from "@/chime/feedback/mission";
import { openStay } from "@/chime/journal";
import { k, next, pass, play, pull, ring } from "./royal-route";

const sixth={type:"pay",index:5} as const, ninth={type:"pay",index:8} as const;
function twinBreak(){
  const atBreak=play(openStay(16,"kitchen"),
    k,k,k,{type:"core",core:"chapel"},{type:"install",part:"supper",meal:"fruit"},k,k,ring,sixth,next,
    k,k,k,{type:"install",part:"curtain"},k,k,k,{type:"install",part:"warmth"},k,k,k,ninth,next,
    2,k,k,{type:"install",part:"hymn"},0,k,k,sixth,next,
    k,k,ring,pass,k,k,k,sixth,next,
    k,k,k,pass,1,{type:"record",index:3},k,k,pass,ring,k,k,ninth,next,
    k,ring,k);
  expect(atBreak.stay).toMatchObject({room:5,phase:"rest",bag:404,firstStar:true});
  expect(atBreak.stay.cards.at(-1)).toMatchObject({room:4,spin:{ordinal:9,payout:0}});
  expect(twinSheet(atBreak.stay)).toMatchObject({
    count:1,firstSpent:{ordinal:2,payout:360},firstNatural:{ordinal:3,payout:152}
  });
  return atBreak;
}

it.each([false,true])("explains equal cash but opposite stars only after trying the middle reel (keep notch star: %s)",used=>{
  const opened=play(twinBreak(),{type:"star",used},pass,pull);
  const s=opened.stay;
  const held=projectTicket(s,k,preview(s,k));
  const nudged=projectTicket(s,1,preview(s,1));
  for(const option of [held,nudged]){
    expect(option.spins.at(-1)).toMatchObject({ordinal:4,payout:288});
    expect(total(option)).toBe(800);
  }
  const complete=used?held:nudged;
  const incomplete=used?nudged:held;
  expect(twinSheet(complete)).toMatchObject({count:2,
    natural:{ordinal:used?4:3},spent:{ordinal:used?2:4}});
  expect(twinSheet(incomplete).count).toBe(1);

  // Banking either gesture then keeping both remaining tickets gives exactly
  // the same bill. Only the gesture earning the missing star can pay it.
  for(const action of [k,1] as const){
    const bill=play(opened,{type:"collect",action},k,k).stay;
    expect(total(bill)).toBe(800);
    expect(cleared(bill)).toBe(used===(action===k));
  }

  const zh=translateFor(false),en=translateFor(true);
  expect(taskHint(s,held,zh)??"").not.toMatch(/同分|中列|中轮/);
  expect(taskHint(s,held,en)??"").not.toMatch(/same score|middle/i);
  const cn=taskHint(s,nudged,zh),english=taskHint(s,nudged,en);
  expect(cn).toContain("同分");
  expect(cn).toContain(used?"自然星":"用齿星");
  if(used)expect(cn).toContain("复原");
  expect(english).toContain("Same score");
  expect(english).toMatch(used?/natural/i:/notch/i);
});
