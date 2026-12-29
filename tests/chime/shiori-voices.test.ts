import { expect, it } from "vitest";
import { lineCount, roomAt, total } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { dispatch, openStay, playlist, type Session } from "@/chime/journal";
import { greeting } from "@/chime/story/Host";

const zh=translateFor(false), en=translateFor(true);

// All holds except one optional left nudge. Keep the machine unchanged at each break.
function finish(start:Session,leftAt?:number){
  let s=start;
  for(let i=1;i<=roomAt(start.stay).tickets;i++){
    if(s.stay.phase==="rest")s=dispatch(s,{type:"install",part:null});
    s=dispatch(dispatch(s,{type:"pull"}),{type:"collect",action:i===leftAt?0:"keep"});
  }
  expect(s.stay.phase).toBe("bill");
  return s;
}

function press(s:Session,ordinal:number){
  const paid=dispatch(s,{type:"pay",index:ordinal-1});
  expect(paid.stay.phase).toBe("paid");
  return paid;
}

function panorama(){
  const first=press(finish(openStay(506,"kitchen")),1);
  const garden=press(finish(dispatch(first,{type:"next"})),2);
  return dispatch(garden,{type:"next"});
}

function mail(s:Session){
  const chinese=greeting(s.stay,zh), english=greeting(s.stay,en);
  expect(chinese.actor).toBe("shiori");
  expect(english.actor).toBe("shiori");
  return [chinese.text,english.text] as const;
}

it("keeps the Dawn stamp but changes the foil and the reply with the actual print",()=>{
  const bill=finish(panorama(),1);
  expect(total(bill.stay)).toBe(396);
  expect(lineCount(bill.stay)).toBe(5);
  expect(greeting(bill.stay,zh).actor).toBe("mio");

  const [matched,answer]=mail(press(bill,1));
  expect(matched).toMatch(/破晓戳.*一扇金窗.*第 1 盘的回信/);
  expect(answer).toMatch(/Dawn stamp.*one gold window.*Garden.*#1/);

  const [gold,alternate]=mail(press(bill,3));
  expect(gold).toMatch(/破晓戳.*3 扇金窗.*第 1 盘.*寄了第 3 盘/);
  expect(alternate).toMatch(/Dawn stamp.*3 gold windows.*#1.*mailed #3 instead/);

  const [moon,crescent]=mail(press(bill,6));
  expect(moon).toMatch(/破晓戳.*月牙.*第 1 盘.*寄了第 6 盘/);
  expect(crescent).toMatch(/Dawn stamp.*crescent.*#1.*mailed #6 instead/);
});

it("distinguishes a different print from a stay with no reply at all",()=>{
  const floor=panorama();
  const four=finish(floor,3);
  expect(total(four.stay)).toBe(324);
  expect(lineCount(four.stay)).toBe(4);
  const [alternate,translation]=mail(press(four,6));
  expect(alternate).toMatch(/月夜戳.*月牙.*第 3 盘.*第 6 盘/);
  expect(translation).toMatch(/Moon stamp.*crescent.*#3.*#6/);
  const [miss,quiet]=mail(press(finish(floor),6));
  expect(miss).toMatch(/破晓戳.*月牙.*还没回/);
  expect(quiet).toContain("No reply to the Garden");
});

it("does not borrow a Garden invitation or a stamp from the old album on a short stay",()=>{
  const old=press(finish(panorama(),1),1);
  const visit=press(finish(openStay(26,"kitchen",2,old.book)),5);
  expect(playlist(visit.book).find(k=>k.room===2)?.spin.ordinal).toBe(1);
  expect(total(visit.stay)).toBe(249);
  const [address,envelope]=mail(visit);
  expect(address).toMatch(/亮了 2 扇窗.*2 扇金窗/);
  expect(address).not.toMatch(/戳|花园|回信|接上/);
  expect(envelope).toMatch(/2 lights.*2 gold windows/);
  expect(envelope).not.toMatch(/stamp|Garden|reply/);
});

it("prints a crescent even when scrap paid the line-free slip",()=>{
  const stay=press(finish(openStay(12,"security",2)),6);
  expect(stay.stay.cards.at(-1)?.spin).toMatchObject({lines:[],payout:18});
  const [note,letter]=mail(stay);
  expect(note).toMatch(/月夜戳.*月牙/);
  expect(letter).toMatch(/Moon stamp.*crescent/);
});
