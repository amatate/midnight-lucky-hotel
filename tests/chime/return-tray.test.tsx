import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {translateFor} from "@/chime/copy";
import {ReturnStub,ReturnTray} from "@/chime/feedback/ReturnTray";
import {openStay} from "@/chime/journal";
import {k,pay,play} from "./royal-route";

afterEach(cleanup);
const bill=(part:"echo"|"twins")=>play(openStay(4,"kitchen"),k,k,k,{type:"install",part},k,k,k);

it.each([false,true])("previews two paid Standard replacements and sends only the confirmed Garden trade (English %s)",english=>{
  const t=translateFor(english);
  const paid=play(bill("echo"),pay);
  const s=paid.stay, before=JSON.stringify(paid);
  const open=vi.fn(), close=vi.fn(), send=vi.fn();
  const stub=<ReturnStub s={s} t={t} open={open}/>;
  const tray=<ReturnTray s={s} t={t} close={close} send={send}/>;
  const view=render(stub);
  const entry=screen.getByRole("button",{name:english?/Second voice.*Free swap/:/复调针.*免费换件/});
  expect(entry).toHaveAttribute("aria-haspopup","dialog");
  fireEvent.click(entry);
  expect(open).toHaveBeenCalledOnce();
  view.rerender(tray);

  const idle=()=>screen.getByRole("button",{name:english?/Pick a replacement/:/先选一件/});
  expect(idle()).toBeDisabled();
  expect(screen.getAllByRole("button",{pressed:false})).toHaveLength(2);
  const paint=screen.getByRole("button",{name:english?/^Brass paint/:/^黄铜漆/});
  const stem=()=>screen.getByRole("button",{name:english?/^Twin stem/:/^双生枝/});
  expect(screen.getByText(english?/Not a Garden forecast/:/不是花园房预报/)).toBeVisible();

  // #4 adds a mark, not 20 points. Only #6 pays more (6 → 26).
  const replay=bill("twins").stay;
  expect(s.spins.slice(3).map(x=>x.payout)).toEqual([6,0,6]);
  expect(replay.spins.slice(3).map(x=>x.payout)).toEqual([6,0,26]);
  expect(within(stem()).getByText(t("首次触发 #4","First hit #4"))).toBeVisible();
  expect(within(stem()).getByText(t("三盘合计 12 → 32","Total for three: 12 → 32"))).toBeVisible();

  fireEvent.click(paint);
  expect(paint).toHaveAttribute("aria-pressed","true");
  fireEvent.click(stem());
  expect(paint).toHaveAttribute("aria-pressed","false");
  expect(stem()).toHaveAttribute("aria-pressed","true");
  fireEvent.click(screen.getByRole("button",{name:english?/Keep Second voice.*Back/:/保留复调针.*返回/}));
  expect(close).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
  expect(JSON.stringify(paid)).toBe(before);

  view.rerender(stub);
  fireEvent.click(screen.getByRole("button"));
  view.rerender(tray);
  expect(idle()).toBeDisabled();
  fireEvent.click(stem());
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:english?/Trade for Twin stem.*To Garden/:/换成双生枝.*上楼去花园房/}));
  expect(send).toHaveBeenCalledExactlyOnceWith({type:"next",trade:"twins"});
  expect(JSON.stringify(paid)).toBe(before);
});

it("hides the entry and tray both before payment and after a zero-point trigger",()=>{
  const unpaid=bill("echo").stay;
  const fired=play(bill("twins"),pay).stay;
  expect(unpaid.phase).toBe("bill");
  expect(fired.phase).toBe("paid");
  expect(fired.spins[3]!.effects).toContainEqual(expect.objectContaining({source:"twins",amount:0}));
  for(const s of [unpaid,fired]){
    const t=translateFor(false);
    const view=render(<>
      <ReturnStub s={s} t={t} open={vi.fn()}/>
      <ReturnTray s={s} t={t} send={vi.fn()} close={vi.fn()}/>
    </>);
    expect(view.container).toBeEmptyDOMElement();
    view.unmount();
  }
});
