import {cleanup,fireEvent,render,within} from "@testing-library/react";
import {createElement} from "react";
import {afterEach,expect,it,vi} from "vitest";
import {offers,returnOffers,type Command} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {ReturnTray} from "@/chime/feedback/ReturnTray";
import {dispatch,openStay,rebookStay,restore,type Session} from "@/chime/journal";
import type {Part} from "@/chime/types";
import {k,play} from "./royal-route";

afterEach(cleanup);
const reload=({book}:Session)=>restore(JSON.stringify(book));
const keep={type:"collect",action:k} as const;
const pay={type:"pay",index:1} as const;
const fit=(part:Part)=>({type:"install",part} as const);
const ask=(request:0|1|2)=>({type:"pull",request} as const);
const workshop=()=>play(openStay(42,"kitchen"),0,ask(0),keep,k);
function showTray(paid:Session){
  let current=paid;
  const send=(c:Command)=>{current=dispatch(current,c)};
  const view=render(createElement(ReturnTray,{s:paid.stay,t:translateFor(false),send,close:vi.fn()}));
  return {view,current:()=>current};
}

it("keeps the fourth offer available as a third exchange after fitting an ordinary part",()=>{
  const rest=workshop();
  expect(offers(rest.stay)).toEqual(["twins","lacquer","hymn","echo"]);
  const bill=play(rest,fit("twins"),k,k,k);
  expect(returnOffers(bill.stay)).toEqual([]);
  const paid=reload(play(bill,pay));
  expect(returnOffers(paid.stay)).toEqual(["lacquer","hymn","echo"]);
  const {view,current}=showTray(paid);
  expect(view.getAllByRole("button",{pressed:false})).toHaveLength(3);
  fireEvent.click(view.getByRole("button",{name:/^复调针/}));
  expect(current()).toBe(paid);
  fireEvent.click(view.getByRole("button",{name:/换成复调针.*花园房/}));
  const garden=reload(current());
  expect(garden.stay.room).toBe(1);
  expect(garden.stay.entry.machine.parts).toEqual(["echo"]);
  expect(garden.stay.bag).toBe(paid.stay.bag);
  expect(garden.book.collection).toEqual(paid.book.collection);
  expect(returnOffers(garden.stay)).toEqual([]);
  const fresh=rebookStay(garden,42,"kitchen");
  expect(fresh.book.collection).toEqual(paid.book.collection);
  const plain=play(fresh,0,k,k,fit("twins"),k,k,k,pay);
  expect(returnOffers(reload(plain).stay)).toEqual(["lacquer","hymn"]);
  expect(dispatch(plain,{type:"next",trade:"echo"})).toBe(plain);
});

it("uses the core actually fitted, including a round trip back to the original partner",()=>{
  const changed=play(workshop(),{type:"core",core:"security"});
  expect(offers(changed.stay)).toEqual(["sugar","lacquer","watchmaker"]);
  const paid=reload(play(changed,fit("lacquer"),k,k,k,pay));
  expect(returnOffers(paid.stay)).toEqual(["sugar","watchmaker"]);
  expect(showTray(paid).view.getAllByRole("button",{pressed:false})).toHaveLength(2);
  expect(dispatch(paid,{type:"next",trade:"echo"})).toBe(paid);
  const back=play(changed,{type:"core",core:"kitchen"});
  expect(offers(back.stay)).toHaveLength(4);
  const returned=reload(play(back,fit("echo"),k,k,k,pay));
  expect(returnOffers(returned.stay)).toEqual(["twins","lacquer","hymn"]);
});

it("drops the failed attempt’s request and swaps only the new part after a retry",()=>{
  const failed=play(openStay(6,"kitchen"),0,ask(1),keep,k,fit("curtain"),k,k,k);
  expect(failed.stay.spins[1]!.request?.part).toBe("twins");
  const retry=reload(play(failed,{type:"retry"}));
  expect(offers(retry.stay)).toEqual(["pastry","infection","supper"]);
  const rest=play(retry,fit("pastry"),0,ask(2),keep,k);
  expect(offers(rest.stay)).toEqual(["twins","lacquer","infection","hymn"]);
  const paid=reload(play(rest,fit("hymn"),k,k,k,pay));
  expect(returnOffers(paid.stay)).toEqual(["twins","lacquer","infection"]);
  const {view,current}=showTray(paid);
  const item=view.getByRole("button",{name:/^柠檬/});
  expect(within(item).getByText("三盘合计 15 → 24")).toBeVisible();
  fireEvent.click(item);
  fireEvent.click(view.getByRole("button",{name:/换成柠檬.*花园房/}));
  expect(reload(current()).stay.entry.machine.parts).toEqual(["pastry","infection"]);
  const triggered=play(rest,fit("twins"),k,k,k,pay);
  expect(triggered.stay.spins[4]!.effects).toContainEqual(expect.objectContaining({source:"twins",amount:0}));
  expect(returnOffers(triggered.stay)).toEqual([]);
});
