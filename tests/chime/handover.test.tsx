import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { begin, step } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { Handover } from "@/chime/story/Handover";
import { Host } from "@/chime/story/Host";

afterEach(cleanup);
const t=translateFor(false);
function bill(seed:number,chapel=false) {
  let s=begin(seed);
  for(let i=0;i<6;i++) {
    if(i===3){
      if(chapel)s=step(s,{type:"core",core:"chapel"});
      s=step(s,{type:"install",part:null});
    }
    s=step(step(s,{type:"pull"}),{type:"collect",action:chapel&&i===5?"chime":"keep"});
  }
  expect(s.phase).toBe("bill");
  return s;
}

it("speaks to the chosen print, never substitutes the highest spin, and keeps the full room bag",()=>{
  const s=bill(22);
  for(const [index,line] of [[0,"多烫点金边"],[2,"50 分那张"],[3,"金边可别刮花了"]] as const){
    const paid=step(s,{type:"pay",index});
    const panel=render(<Handover s={paid} t={t}><button>上楼</button></Handover>);
    expect(panel.container).toHaveTextContent("旅费余额 62");
    expect(panel.container).toHaveTextContent(line);
    expect(panel.getByRole("button",{name:"上楼"})).toBeEnabled();
    panel.unmount();
  }
});

it("reserves the jam line for a printed vat payout, not a single scoop",()=>{
  const paid=step(bill(1),{type:"pay",index:5});
  expect(paid.cards[0]?.spin.effects).toContainEqual(expect.objectContaining({source:"kitchen",amount:20}));
  const panel=render(<Handover s={paid} t={t}><button>上楼</button></Handover>);
  expect(panel.container).toHaveTextContent("别告诉铃音");
});

it("changes gesture on a shortfall, then lifts the key for a banked bell",()=>{
  const s=bill(16,true);
  const view=render(<Host s={s} t={t} english={false} heading="结账" letter="信" onRead={()=>{}}/>);
  expect(view.container.querySelector(".mio-bust")).toHaveAttribute("data-expression","proud");
  const paid=step(s,{type:"pay",index:5});
  view.rerender(<Handover s={paid} t={t}><button>上楼</button></Handover>);
  expect(view.container).toHaveTextContent("前台铃");
  expect(view.container.querySelector(".mio-bust")).toHaveAttribute("data-expression","delighted");
  view.rerender(<Host s={bill(3641623934)} t={t} english={false} heading="结账" letter="信" onRead={()=>{}}/>);
  expect(view.container.querySelector(".mio-bust")).toHaveAttribute("data-expression","concerned");
});
