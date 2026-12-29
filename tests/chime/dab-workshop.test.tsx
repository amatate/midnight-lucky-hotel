/** @jsxImportSource react */
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {BreakRoom,Workshop} from "@/chime/Panels";
import {total,type Command} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {firstFit} from "@/chime/feedback/first-fit";
import {eventNote,practice} from "@/chime/feedback/ledger";
import {receiptLine} from "@/chime/feedback/status";
import {MissionPlate} from "@/chime/feedback/MissionPlate";
import {dispatch,openStay,restore,type Session} from "@/chime/journal";
import {inscription} from "@/chime/keepsakes/inscription";
import {makeRecipe,parseRecipe} from "@/chime/lab/recipes";
import type {Action} from "@/chime/types";

afterEach(cleanup);
const zh=translateFor(false), en=translateFor(true);
const bank=(s:Session,action:Action="keep")=>dispatch(dispatch(s,{type:"pull"}),{type:"collect",action});
const click=(name:RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
const start=()=>bank(bank(bank(openStay(37,"kitchen"))));

it("follows a dab from the fitting-room switch to its ticket, key, saved room and lab recipe",()=>{
  const session=start(), send=vi.fn<(c:Command)=>void>();
  const original=structuredClone(session);
  const view=render(<BreakRoom s={session.stay} send={send} t={zh}/>);
  click(/黄铜漆/);
  expect(screen.getByRole("button",{name:/^点漆/})).toHaveAttribute("aria-pressed","true");
  click(/^厚涂/);
  expect(view.container).toHaveTextContent("拆下不复原");
  click(/^点漆/);
  expect(view.container).not.toHaveTextContent("拆下不复原");
  expect(send).not.toHaveBeenCalled();
  expect(session).toEqual(original);
  click(/装上并继续.*点漆/);
  const cmd=send.mock.calls[0]![0];
  expect(cmd).toMatchObject({type:"install",paint:"dab",part:"lacquer"});
  const fitted=dispatch(session,cmd);
  const bill=bank(bank(bank(fitted,2)));
  expect(total(bill.stay)).toBe(71);
  expect(firstFit(bill.stay)).toMatchObject({without:12,actual:27,fired:[4],changed:[4]});
  const fourth=bill.stay.spins[3]!;
  expect(eventNote(zh,fourth,fourth.effects[0]!)).toContain("点漆补铃");
  expect(receiptLine(fourth.effects,zh,fourth.before.paint)).toBe("点漆补铃 +15");
  expect(receiptLine([...fourth.effects,{source:"infection",amount:0,cells:[[0,1]]}],zh,"dab")).toBe("重验 +15");
  const paid=dispatch(bill,{type:"pay",index:3});
  expect(inscription(paid.stay.cards[0]!,zh).heading).toBe("拨右轮 · 借一声铃");
  expect(restore(JSON.stringify(paid.book))).toEqual(paid);
  const recipe=makeRecipe("Dab",{machine:fitted.stay.machine,seed:37,gear:true,index:0});
  expect(parseRecipe(JSON.stringify(recipe)).run.machine.paint).toBe("dab");
  expect(()=>parseRecipe(JSON.stringify(recipe).replace('"dab"','"fake"'))).toThrow();
  view.rerender(<Workshop s={fitted.stay} send={send} t={en}/>);
  expect(view.container.textContent).not.toMatch(/\p{Script=Han}/u);
  expect(screen.queryByRole("button",{name:/^Coat/})).toBeNull();
  view.rerender(<Workshop s={dispatch(paid,{type:"next"}).stay} send={send} t={en}/>);
  click(/^Coat/);
  expect(send).toHaveBeenLastCalledWith({type:"paint",paint:"coat"});
  view.rerender(<MissionPlate s={bank(fitted,2).stay} t={en}/>);
  expect(view.container).toHaveTextContent("Notch used");
  expect(view.container).not.toHaveTextContent("1 notch / 3");
});

it("explains a one-spin bell using a legal practice ticket",()=>{
  const fitted=dispatch(start(),{type:"install",part:"lacquer",paint:"dab"});
  const sample=practice(en,fitted.stay,"lacquer")!;
  expect(sample.to.payout-sample.from.payout).toBe(15);
  expect(sample.to.lines[0]).toMatchObject({symbol:"bell",lineId:"diagonal-up"});
  expect(sample.to.machine.reels).toEqual(sample.from.machine.reels);
});
