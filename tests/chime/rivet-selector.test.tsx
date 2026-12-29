/** @jsxImportSource react */
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {BreakRoom,Workshop} from "@/chime/Panels";
import {type Command} from "@/chime/campaign";
import {rule,title,translateFor} from "@/chime/copy";
import {openStay,restore} from "@/chime/journal";
import {LabBench} from "@/chime/lab/LabBench";
import {k,next,pay,play} from "./royal-route";

afterEach(cleanup);
const zh=translateFor(false), en=translateFor(true);
const button=(name:RegExp|string)=>screen.getByRole("button",{name});
const click=(name:RegExp|string)=>fireEvent.click(button(name));
const select=(name:RegExp)=>fireEvent.click(within(screen.getByRole("group",{name:"Rivet mode"})).getByRole("button",{name}));

it("previews a re-pin on the same slips, discards the draft on close and only commits the confirmed mode",()=>{
  const rest=play(openStay(11,"security"),k,k,1);
  const send=vi.fn<(cmd:Command)=>void>();
  const trial=<BreakRoom s={rest.stay} send={send} t={zh}/>;
  const view=render(trial);
  click(/铆钉/);
  expect(button(/^回钉/)).toHaveAttribute("aria-pressed","true");
  expect(button(/铆钉.*触发/)).toHaveTextContent("+6");
  click(/^松钉/);
  expect(view.container).toHaveTextContent(rule(zh,"rivet",10,undefined,"loose"));
  view.unmount();
  expect(send).not.toHaveBeenCalled();
  expect(rest.stay.machine.parts).toEqual([]);
  render(trial);
  click(/铆钉/);
  click(/装上并继续.*回钉/);
  expect(send).toHaveBeenCalledWith({type:"install",part:"rivet",slot:0,rivetMode:"pin"});
});

it("omits loose on install and sends a mode change only at the next room or break",()=>{
  const rest=play(openStay(1,"security"),k,k,k);
  const send=vi.fn<(cmd:Command)=>void>();
  const view=render(<BreakRoom s={rest.stay} send={send} t={en}/>);
  click(/rivet/i);
  select(/^Loose/);
  click(/Fit & continue.*Loose$/);
  expect(send.mock.calls).toStrictEqual([[{type:"install",part:"rivet",slot:0}]]);
  const fitted=play(rest,send.mock.calls[0]![0]);
  view.rerender(<Workshop s={fitted.stay} send={send} t={en}/>);
  expect(screen.queryByRole("group",{name:"Rivet mode"})).toBeNull();
  const arrival=play(fitted,k,k,k,pay,next);
  view.rerender(<Workshop s={arrival.stay} send={send} t={en}/>);
  click(/^Re-pin/);
  expect(send).toHaveBeenLastCalledWith({type:"rivetMode",rivetMode:"pin"});
  const stop=play(arrival,send.mock.calls[1]![0],k,k,k);
  view.rerender(<Workshop s={stop.stay} send={send} t={en}/>);
  expect(button(/^Re-pin/)).toHaveAttribute("aria-pressed","true");
  select(/^Loose/);
  expect(send).toHaveBeenLastCalledWith({type:"rivetMode",rivetMode:"loose"});
  const legacy=restore(JSON.stringify({...rest.book,rules:undefined}));
  view.rerender(<BreakRoom s={legacy.stay} t={en} send={send}/>);
  click(/rivet/i);
  expect(screen.queryByRole("group",{name:"Rivet mode"})).toBeNull();
});

it("keeps practice drafts off the machine until fitted",()=>{
  const initial=openStay(1,"security").stay.machine;
  const apply=vi.fn();
  render(<LabBench initial={initial} initialSlot={0} english t={en} apply={apply}/>);
  click(title(en,"rivet"));
  select(/^Loose/);
  expect(button("Fit & return")).toBeDisabled();
  click("Fit slot 1");
  click(/^Re-pin/);
  expect(apply).not.toHaveBeenCalled();
  click("Fit & return");
  expect(apply.mock.calls[0]![0]).toMatchObject({parts:["rivet"],rivetMode:"pin"});
  expect(initial.parts).toEqual([]);
});
