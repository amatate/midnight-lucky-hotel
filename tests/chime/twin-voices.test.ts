import {expect,it} from "vitest";
import {translateFor} from "@/chime/copy";
import {openStay,type Session} from "@/chime/journal";
import {greeting} from "@/chime/story/Host";
import {hymn,k,next,pass,pay,play,record,ring} from "./royal-route";

const both=()=>play(openStay(22,"chapel",4),2,record,k,k,hymn,ring,k,k,pass,0,k,k,pay,next,ring,k,k);
const kitchen=(seed:number)=>play(openStay(seed,"kitchen",4),k,record,k,k,pass,k,k,k,pass,k,k,k,pay,next,k,k,k);
const pin=(used:boolean)=>({type:"star" as const,used});
function lines({stay}:Session,actor:"rika"|"iris"){
  expect(stay.room).toBe(5);
  expect(stay.phase).toBe(actor==="rika"?"rest":"paid");
  return ([false,true] as const).map(english=>{
    const line=greeting(stay,translateFor(english));
    expect(line.actor).toBe(actor);
    return line.text;
  });
}

it("Rika follows the pin, treats a ring as spent and offers only a real alternative",()=>{
  const chamber=both();
  const original=lines(chamber,"rika");
  expect(original).toEqual([expect.stringMatching(/#1 用齿星.*原盘.*换 #2/),expect.stringMatching(/Notch #1.*untouched.*#2/)]);
  const changed=play(chamber,pin(false));
  expect(lines(changed,"rika")).toEqual([
    expect.stringMatching(/#2 自然星.*用齿得分.*换 #1/),expect.stringMatching(/Natural #2.*score with a notch.*#1/i)]);
  expect(lines(play(changed,pin(true)),"rika")).toEqual(original);

  const single=lines(kitchen(412),"rika");
  expect(single).toEqual([expect.stringMatching(/#1 自然星.*用齿得分/),expect.stringMatching(/Natural #1.*notch/)]);
  expect(single.join(" ")).not.toMatch(/换|instead|#2/);
});

it("Iris keeps both actual star ordinals distinct from the guest’s imprint",()=>{
  const chamber=both();
  const bill=play(chamber,pass,k,0,k);
  expect(lines(play(bill,pay),"iris")).toEqual([
    expect.stringMatching(/自然星 #4.*用齿星 #1.*听，#1/),expect.stringMatching(/Natural #4.*Notch #1.*Hear #1/)]);
  const changed=play(chamber,pin(false),pass,k,0,k);
  expect(lines(play(changed,{type:"pay",index:1}),"iris")).toEqual([
    expect.stringMatching(/自然星 #2.*用齿星 #5.*选了 #2/),expect.stringMatching(/Natural #2.*Notch #5.*chose #2/)]);
  // The first bell paid, but keeping the other star removes #1 from the pair.
  expect(lines(play(changed,pay),"iris")).toEqual([
    expect.stringMatching(/自然星 #2.*用齿星 #5.*偏爱 #1/),expect.stringMatching(/Natural #2.*Notch #5.*picked #1/)]);
});

it("an empty first half can still supply two different stars later",()=>{
  const empty=kitchen(196);
  expect(lines(empty,"rika")).toEqual([expect.stringMatching(/都没钉.*各赢一盘/),expect.stringMatching(/No stars.*untouched.*notch/)]);
  const paid=play(empty,pass,1,k,k,pay);
  expect(paid.stay.cards.at(-1)?.spin.payout).toBe(0);
  expect(lines(paid,"iris")).toEqual([
    expect.stringMatching(/下半.*自然星 #6.*用齿星 #4.*偏爱 #1/),expect.stringMatching(/second half.*Natural #6.*Notch #4.*picked #1/)]);
});
