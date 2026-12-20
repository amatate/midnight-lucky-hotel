import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Bill } from "@/chime/Panels";
import type { Action } from "@/chime/types";
import type { KeyCard } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { dispatch, openStay, playlist, restore, type Book, type Session } from "@/chime/journal";
import { EchoInvitation } from "@/chime/keepsakes/EchoPanel";
import { EmbossedKey, KeyAlbum } from "@/chime/keepsakes/KeyAlbum";
import { BAR_MS, INTRO_MS, renderKeys } from "@/chime/keepsakes/melody";
import { echoLine } from "@/chime/story/echo-lines";

const audio = vi.hoisted(() => ({
  play: vi.fn((_samples: Float32Array): (() => void) => audio.stop),
  stop: vi.fn(), settings: { muted: false, sfx: 1 }
}));
vi.mock("@/presentation/audio", () => ({playMechanicalBed: audio.play, unlockAudio: () => true}));
vi.mock("@/presentation/audio-settings", () => ({useAudioSettings: () => audio.settings}));

// Only legal commands. Seed 3: Standard #1 kept for zero, then Garden #8
// nudged left for 12. Reversing both choices also clears the same two rooms.
function bank(s: Session, action: Action = "keep") {
  if (s.stay.phase === "rest") s = dispatch(s, {type:"install", part:null});
  return dispatch(dispatch(s, {type:"pull"}), {type:"collect", action});
}
function upstairs(reverse = false, previous?: Book) {
  let s = openStay(3, "kitchen", 0, previous);
  for (let i = 1; i <= 6; i++) s = bank(s, i === 1 && reverse ? 2 : "keep");
  return dispatch(dispatch(s, {type:"pay",index:0}), {type:"next"});
}
function gardenBill(s: Session, nudge = true) {
  for (let i = 1; i <= 9; i++) s = bank(s, i === 8 && nudge ? 0 : "keep");
  return s;
}
const pay = (s: Session, ordinal: number) => dispatch(s, {type:"pay", index:ordinal - 1});
const zh = translateFor(false);
const button = (name: string | RegExp) => screen.getByRole("button",{name});
const hit = (name: string | RegExp) => fireEvent.click(button(name));
const advance = (ms = 50 + INTRO_MS) => act(() => { vi.advanceTimersByTime(ms); });
const duetHeard = (first: KeyCard, reply: KeyCard) => {
  const data = audio.play.mock.calls.at(-1)?.[0];
  const expected = renderKeys([first, reply], undefined, true);
  expect(data?.length).toBe(expected.length);
  expect(data?.every((sample, i) => sample === expected[i])).toBe(true);
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
  vi.spyOn(Storage.prototype,"getItem").mockReturnValue(null);
  vi.spyOn(Storage.prototype,"setItem").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  audio.settings.muted = false;
});

describe("A reply upstairs", () => {
  it("invites from the actual paid zero print, waiting for a scored opposite action", () => {
    const entry = upstairs();
    expect(entry.stay.cards[0]?.spin).toMatchObject({action:"keep", payout:0});
    const invite = (s: Session) => <EchoInvitation s={s.stay} english={false}/>;
    const view = render(invite(entry));
    expect(view.container).toHaveTextContent(echoLine(1,"spent","invite",zh).text);
    expect(view.container).toHaveTextContent("拨动或敲钟得分");
    expect(view.container.querySelector(".ce-center [data-symbol]")).toHaveAttribute("data-symbol",entry.stay.cards[0]!.spin.grid[1][1]);
    expect(view.container).toHaveTextContent("多响一声同心铃");
    const natural = bank(entry);
    expect(natural.stay.spins[0]!.payout).toBeGreaterThan(0);
    view.rerender(invite(natural));
    expect(view.container).toHaveTextContent(echoLine(1,"spent","invite",zh).text);
    view.rerender(invite(gardenBill(entry, false)));
    expect(view.container).toHaveTextContent(echoLine(1,"spent","farewell",zh).text);
    const bill = gardenBill(entry);
    view.rerender(invite(bill));
    expect(view.container).toHaveTextContent(echoLine(1,"spent","matched",zh).text);
    expect(view.container).toHaveTextContent("第 8 盘接上了");
    expect(view.container).toHaveTextContent("两盘正中都是");
    view.rerender(invite(pay(bill, 8)));
    expect(view.container).toBeEmptyDOMElement();
    expect(audio.play).not.toHaveBeenCalled();
  });

  it("previews the unison at the bill without changing the chosen ticket, then pays once", () => {
    let session = gardenBill(upstairs());
    const before = JSON.stringify(session.book);
    const send = vi.fn((c: Parameters<typeof dispatch>[1]) => { session = dispatch(session,c); });
    const view = render(<Bill s={session.stay} t={zh} send={send}/>);
    const picks = view.container.querySelectorAll<HTMLButtonElement>(".c-ticket-picker button");
    expect(picks[2]).toHaveAttribute("aria-pressed","true"); // Best is not the answer.
    expect(picks[7]).toHaveAttribute("data-echo","true");
    expect(view.container.querySelector(".ce-caption")).toHaveTextContent("#3 独奏 · 换 #8 听同心铃");
    expect(view.container.querySelector(".ce-caption")).toHaveTextContent("景观房接拍：用齿得分");
    expect(screen.queryByRole("button",{name:/同心铃/})).toBeNull();
    fireEvent.click(picks[7]!);
    expect(view.container.querySelector(".ce-caption")).toHaveTextContent("#8 ♬ 同心铃");
    expect(view.container.querySelector(".ce-caption")).toHaveTextContent("景观房接拍：原盘得分");
    hit(/同心铃/);
    advance();
    expect(view.container).toHaveTextContent("标准房 · #1");
    advance(BAR_MS);
    expect(view.container).toHaveTextContent("花园房 · #8");
    expect(picks[7]).toHaveAttribute("aria-pressed","true");
    hit(/停止二重奏/);
    expect(audio.stop).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
    expect(JSON.stringify(session.book)).toBe(before);
    hit(/交房费 · 烫印第 8 盘/);
    expect(send.mock.calls).toEqual([[{type:"pay",index:7}]]);
    expect(session.stay.phase).toBe("paid");
    duetHeard(session.stay.cards[0]!,session.stay.cards[1]!);
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
  });

  it("plays both bars over the paid upstairs print and cancels on pause or a rapid hide", () => {
    const paid = pay(gardenBill(upstairs()),8);
    const lower = paid.stay.cards[0]!, reply = paid.stay.cards[1]!;
    const show = (active:boolean) => <EmbossedKey below={lower} card={reply} english active={active}/>;
    const view = render(show(true));
    const face = () => screen.getByRole("article",{name:"Garden"});
    hit(/Hear duet/);
    advance();
    duetHeard(lower,reply);
    expect(face()).toHaveTextContent("#8");
    expect(within(face()).getByText(/#8/)).toBeVisible();
    expect(face().querySelector('[data-note="true"]')).toBeNull();
    expect(screen.getByText(/^Standard · /)).toBeVisible();
    advance(BAR_MS);
    expect(face()).toHaveTextContent("#8");
    expect(face().querySelector('[data-note="true"]')).not.toBeNull();
    view.rerender(show(false));
    expect(audio.stop).toHaveBeenCalledOnce();
    view.rerender(show(true));
    hit(/Hear duet/);
    fireEvent(window,new Event("pagehide"));
    advance();
    expect(audio.play).toHaveBeenCalledOnce();
    expect(button(/Hear duet/)).toHaveAttribute("aria-pressed","false");
    expect(face()).toHaveTextContent("#8");
  });

  it("keeps the live invitation independent of the old album and finds the matching spare in a short stay", () => {
    const first = pay(gardenBill(upstairs()),8);
    const entry = upstairs(true,first.book);
    const invite = render(<EchoInvitation s={entry.stay} english/>);
    expect(invite.container).toHaveTextContent("Keep a winning roll");
    invite.rerender(<EchoInvitation s={bank(entry).stay} english/>);
    expect(invite.container).toHaveTextContent("Spin #1 answers it");
    const second = pay(gardenBill(entry,false),4);
    expect(second.stay.phase).toBe("paid");
    const short = openStay(43,"repair",2,second.book);
    const saved = JSON.stringify(short.book);
    const loaded = restore(saved);
    expect(playlist(loaded.book)).toEqual(first.stay.cards);
    invite.rerender(<EchoInvitation s={loaded.stay} english/>);
    expect(invite.container).toBeEmptyDOMElement();
    invite.unmount();

    const onChoose = vi.fn();
    const {book} = loaded;
    render(<KeyAlbum cards={book.collection} duets={book.duets} english onChoose={onChoose}/>);
    expect(button(/Older/)).toHaveAttribute("aria-pressed","true");
    hit(/Latest/);
    hit(/Hear duet/);
    advance();
    duetHeard(second.stay.cards[0]!,second.stay.cards[1]!);
    expect(button("Garden")).toHaveAttribute("aria-pressed","true");
    expect(button("Standard")).toHaveAttribute("aria-pressed","false");
    expect(screen.getByRole("article",{name:"Garden"})).toHaveTextContent("#4");
    advance(BAR_MS);
    expect(button(/Latest/)).toHaveAttribute("aria-pressed","true");
    hit(/Stop duet/);
    expect(screen.getByRole("article",{name:"Garden"})).toHaveTextContent("#4");
    expect(onChoose).not.toHaveBeenCalled();
    expect(JSON.stringify(loaded.book)).toBe(saved);
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
  });
});
