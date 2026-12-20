import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Bill } from "@/chime/Panels";
import { translateFor } from "@/chime/copy";
import { chooseTake, dispatch, openStay, playlist, type Book, type Session } from "@/chime/journal";
import { EmbossedKey, KeyAlbum, PressPreview } from "@/chime/keepsakes/KeyAlbum";
import { inscription } from "@/chime/keepsakes/inscription";
import { BAR_MS, INTRO_MS, renderKeys } from "@/chime/keepsakes/melody";
import type { KeyCard } from "@/chime/campaign";

const audio = vi.hoisted(() => ({
  play: vi.fn((_samples: Float32Array): (() => void) => audio.stop),
  stop: vi.fn(), unlock: vi.fn(() => true), settings: { muted: false, sfx: 1 }
}));
vi.mock("@/presentation/audio", () => ({ playMechanicalBed: audio.play, unlockAudio: audio.unlock }));
vi.mock("@/presentation/audio-settings", () => ({ useAudioSettings: () => audio.settings }));

// Seed 23 clears both rooms just by holding. Revisit the same boards but press
// a different ticket, so the two versions are real prints, not UI fixtures.
function bill(session: Session) {
  let s = session;
  for (let i = 0; i < (s.stay.room === 0 ? 6 : 9); i++) {
    if (s.stay.phase === "rest") s = dispatch(s, { type: "install", part: null });
    s = dispatch(dispatch(s, { type: "pull" }), { type: "collect", action: "keep" });
  }
  return s;
}

function garden(index: number, previous?: Book) {
  const standard = dispatch(bill(openStay(23, "kitchen", 0, previous)), { type: "pay", index });
  return dispatch(bill(dispatch(standard, {type:"next"})), { type: "pay", index });
}

const zh = translateFor(false), en = translateFor(true);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const hit = (name: string | RegExp) => fireEvent.click(button(name));
const advance = (ms = 50) => act(() => { vi.advanceTimersByTime(ms); });
const front = (n: number) => expect(screen.getByText(new RegExp("^#" + n + " · "))).toBeVisible();
function heard(...cards: KeyCard[]) {
  const samples = audio.play.mock.calls.at(-1)?.[0];
  const expected = renderKeys(cards);
  expect(samples?.length).toBe(expected.length);
  expect(samples?.every((v, i) => v === expected[i])).toBe(true);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  // Never consult a real stay, story choice or audio preference in these tests.
  vi.spyOn(Storage.prototype, "getItem").mockReturnValue(null);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
  audio.settings.muted = false;
});

describe("Two recordings at the hotel desk", () => {
  it("previews either take at checkout, but pays only for the selected ticket on explicit confirmation", () => {
    const old = garden(0);
    const previous = playlist(old.book)[0]!;
    const current = bill(openStay(23, "kitchen", 0, old.book));
    const send = vi.fn();
    render(<Bill s={current.stay} t={en} send={send} previousTake={previous}/>);
    hit(/^#2/);
    expect(audio.unlock).not.toHaveBeenCalled();
    hit(/Hear #2/);
    advance();
    const paid = dispatch(current, {type:"pay", index:1});
    heard(paid.stay.cards[0]!);
    hit(/Hear · In song/);
    advance();
    heard(previous);
    expect(audio.stop).toHaveBeenCalledOnce();
    expect(button(/^#2/)).toHaveAttribute("aria-pressed", "true");
    hit(/^#3/);
    expect(audio.stop).toHaveBeenCalledTimes(2);
    expect(send).not.toHaveBeenCalled();
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
    hit(/Pay & emboss #3/);
    expect(send.mock.calls).toEqual([[{type:"pay", index:2}]]);
  });

  it("shows the freshly embossed key first and makes the printed face, note and receipt follow one take", () => {
    const session = garden(1, garden(0).book);
    const latest = session.stay.cards[1]!, older = playlist(session.book)[1]!;
    const choose = vi.fn();
    render(<EmbossedKey card={latest} duets={session.book.duets} onChoose={choose} english={false}/>);
    front(2);
    expect(button(/新版/)).toHaveAttribute("aria-pressed", "true");
    hit("翻看留言");
    expect(screen.getByText(inscription(latest, zh).text)).toBeVisible();
    expect(screen.getByText(/№ 02 · #2/)).toBeVisible();
    hit(/旧版/);
    front(1);
    hit("翻看留言");
    expect(screen.getByText(inscription(older, zh).text)).toBeVisible();
    expect(screen.getByText(/№ 02 · #1/)).toBeVisible();
    hit("翻回正面");
    front(1);
    fireEvent.click(screen.getByText(/连线与账单/));
    expect(screen.getByText("这一转到账")).toHaveTextContent("+" + older.spin.payout);
    expect(button("已入合奏")).toBeDisabled();
    expect(choose).not.toHaveBeenCalled();
    expect(audio.play).not.toHaveBeenCalled();
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
  });

  it("keeps browsing local; only Use take changes one room in the medley, not a pending spin", () => {
    const paid = garden(1, garden(0).book);
    const pending = dispatch(dispatch(paid, {type:"next"}), {type:"pull"});
    const original = playlist(pending.book);
    const latest = pending.book.collection[1]!;
    let session = pending;
    const choose = vi.fn((room: number, earlier: boolean) => { session = chooseTake(session, room, earlier); });
    const album = () => <KeyAlbum cards={session.book.collection} duets={session.book.duets} onChoose={choose} english/>;
    const view = render(album());
    front(1);
    expect(button("Garden")).toHaveAttribute("aria-pressed", "true");
    hit(/Latest/);
    front(2);
    hit(/Play key/);
    advance();
    heard(latest);
    hit("Read the inscription");
    expect(audio.stop).toHaveBeenCalledOnce();
    expect(screen.getByText(inscription(latest, en).text)).toBeVisible();
    hit("Standard");
    front(1);
    hit("Garden");
    expect(button(/Older/)).toHaveAttribute("aria-pressed", "true");
    hit(/Latest/);
    hit(/Play all/);
    advance();
    heard(...original);
    advance(INTRO_MS + BAR_MS);
    expect(button("Garden")).toHaveAttribute("aria-pressed", "true");
    front(1);
    hit(/Stop all/);
    front(2);
    expect(choose).not.toHaveBeenCalled();
    hit("Use take");
    view.rerender(album());
    expect(choose.mock.calls).toEqual([[1, false]]);
    expect(button("In song")).toBeDisabled();
    expect(session.stay).toBe(pending.stay);
    expect(session.book.commands).toBe(pending.book.commands);
    expect(playlist(session.book)).toEqual([original[0], latest]);
    hit(/Play all/);
    advance();
    heard(original[0]!, latest);
    hit("Garden");
    hit(/Older/);
    hit("Use take");
    view.rerender(album());
    expect(choose.mock.calls).toEqual([[1, false], [1, true]]);
    expect(playlist(session.book)).toEqual(original);
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
  });

  it("allows a silent proof without a previous print and stops following it when another panel opens", () => {
    audio.settings.muted = true;
    const card = garden(0).stay.cards[0]!;
    const preview = (active: boolean) =>
      <PressPreview card={card} active={active} english={false} previous={undefined}/>;
    const view = render(preview(true));
    expect(screen.queryByText(/合奏版/)).toBeNull();
    hit("看谱 #1");
    advance(INTRO_MS + 50);
    expect(view.container.querySelectorAll('[data-note="true"]')).toHaveLength(1);
    view.rerender(preview(false));
    expect(button("看谱 #1")).toBeDisabled();
    expect(view.container.querySelector('[data-note="true"]')).toBeNull();
    expect(audio.unlock).not.toHaveBeenCalled();
    expect(audio.play).not.toHaveBeenCalled();
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
  });
});
