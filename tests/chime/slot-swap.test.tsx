/** @jsxImportSource react */
import {cleanup, fireEvent, render, screen} from "@testing-library/react";
import {afterEach, expect, it, vi} from "vitest";
import {BreakRoom} from "@/chime/Panels";
import type {Command} from "@/chime/campaign";
import {translateFor} from "@/chime/copy";
import {openStay, type Session} from "@/chime/journal";
import type {Part} from "@/chime/types";
import {k, next, pay, play, ring} from "./royal-route";

afterEach(cleanup);
const fit = (part: Part): Command => ({type:"install",part});
const click = (name: RegExp) => fireEvent.click(screen.getByRole("button",{name}));
function workshop(session: Session) {
  const send = vi.fn<(cmd:Command)=>void>();
  const {container} = render(<BreakRoom s={session.stay} t={translateFor(false)} send={send}/>);
  const slots = () => [...container.querySelectorAll<HTMLButtonElement>(".cl-replace button")];
  const gross = () => container.querySelector(".cp-gross");
  return {send, slots, gross};
}

it("keeps all four replacements in order, updates the real three-slip total and commits only the chosen slot", () => {
  const session = play(openStay(1,"kitchen"),
    k,k,1,fit("pastry"),k,0,k,pay,next,
    1,k,k,fit("twins"),k,k,0,fit("infection"),2,k,k,pay,next,
    k,k,0,fit("curtain"),k,k,2,pay,next,
    {type:"contract"},k,k,2);
  const original = structuredClone(session);
  const {send, slots, gross} = workshop(session);
  click(/^余温杯/);
  const buttons = slots();
  expect(buttons).toHaveLength(4);
  ["发条点心","双生枝","柠檬菌","谢幕灯"].forEach((name,i) => {
    expect(buttons[i]).toHaveTextContent(new RegExp((i+1)+".*"+name));
    expect(buttons[i]).toHaveTextContent(i===0 ? "-55" : "+20");
  });
  expect(gross()).toHaveTextContent("205 → 150 (-55)");
  fireEvent.click(buttons[2]!);
  expect(slots()[2]).toHaveAttribute("aria-pressed","true");
  expect(gross()).toHaveTextContent("205 → 225 (+20)");
  expect(send).not.toHaveBeenCalled();
  expect(session).toEqual(original);
  click(/装上并继续.*余温杯/);
  expect(send.mock.calls).toEqual([[{type:"install",part:"warmth",slot:2}]]);
  const installed = play(session,send.mock.calls[0]![0]).stay;
  expect(installed.machine.parts).toEqual(["pastry","twins","warmth","curtain"]);
  expect(installed.bench).toEqual(["infection"]);
  expect(installed.spins).toEqual(original.stay.spins);
});

it("recomputes every slot when switching paint and distinguishes real ties", () => {
  const {send, slots, gross} = workshop(play(openStay(9,"kitchen",4),k,k,k));
  click(/^黄铜漆/);
  const deltas = () => slots().map(button => button.textContent?.match(/[+±-]\d+/)?.[0]);
  expect(deltas()).toEqual(["±0","-36","±0","-24"]);
  fireEvent.click(slots()[1]!);
  click(/^厚涂/);
  expect(deltas()).toEqual(["-180","-216","-180","-180"]);
  expect(gross()).toHaveTextContent("252 → 36 (-216)");
  click(/^点漆/);
  expect(deltas()).toEqual(["±0","-36","±0","-24"]);
  expect(gross()).toHaveTextContent("252 → 216 (-36)");
  expect(send).not.toHaveBeenCalled();
});

it("does not present an impossible ring on the new core as four zero deltas", () => {
  const {send, slots, gross} = workshop(play(openStay(4,"chapel",4),k,k,ring,{type:"core",core:"kitchen"}));
  click(/^黄铜漆/);
  expect(slots()).toHaveLength(4);
  for (const button of slots()) {
    expect(button).toHaveTextContent("无法重放");
    expect(button).not.toHaveTextContent(/[+±-]\d+/);
  }
  expect(gross()).toBeNull();
  expect(screen.getByText(/无法照原样敲钟/)).toBeInTheDocument();
  expect(send).not.toHaveBeenCalled();
});
