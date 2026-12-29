import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, openStay, playlist, type Book } from "@/chime/journal";
import { CHIME_STORY_KEY, parseChimeJournal } from "@/chime/story/journal";
import { renderChimes, windowNotes } from "@/chime/story/Chimes";
import { sceneById } from "@/chime/story/script";
import { getLanguage, setLanguage } from "@/i18n/language";
import { k, next, pass, pay, play, record } from "./royal-route";

const sound = vi.hoisted(() => vi.fn((_samples: Float32Array) => vi.fn()));
vi.mock("@/presentation/audio", () => ({
  unlockAudio: () => true, playSfx: vi.fn(), playLeverDetentTone: vi.fn(), playMechanicalBed: sound
}));
const language = getLanguage();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  setLanguage(language, false);
});

function royalBill(previous?: Book) {
  const royal = play(openStay(3, "kitchen", 4, previous),
    k, record, k, k, pass, k, 0, k, pass, 0, k, k, pay, next,
    2, k, k, pass, 0, k, k, pay, next);
  return play(previous ? play(royal, {type: "omit", task: 2}) : royal,
    k, 0, k, pass, 0, k, k, pass, k, 1, k);
}
function shortStay(previous?: Book) {
  return play(royalBill(previous), {type: "pay", index: previous ? 1 : 0}, {type: "leave"});
}

function memory(book: Book) {
  const storage = new Map([[CHIME_SAVE, JSON.stringify(book)]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
    removeItem: (key: string) => { storage.delete(key); }
  });
  vi.stubGlobal("scrollTo", vi.fn());
  setLanguage("en", false);
  return storage;
}

const mount = () => render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
const hit = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", {name}));
function readDesk(replay = false) {
  const desk = sceneById("desk");
  expect(screen.getByRole("heading", {name: desk.title[1]})).toBeVisible();
  for (const beat of desk.nodes) {
    if ("choice" in beat) hit(beat.options[1]!.text[1] + (replay ? " ✓" : ""));
    else hit(/^(Next ›|Press her key|Skip chimes ›|Coda ›)$/);
  }
}
function finishCoda() {
  hit("Keep a light on. Take turns at the desk.");
  for (const _ of sceneById("epilogue").nodes.slice(2)) hit(/^(Next ›|Keep this note)$/);
  hit("Pause");
}

it("resumes a paused coda, then replays the next short stay's bells without changing the album or ending", async () => {
  const first = shortStay();
  const second = shortStay(first.book);
  expect(first.book.lastPair).toEqual([1, 2]);
  expect(second.book.lastPair).toEqual([1, 3]);
  expect(second.stay.cards.map(card => card.room)).toEqual([4, 5, 6]);
  expect(second.stay.cards.at(-1)?.spin.ordinal).toBe(2);
  expect(playlist(second.book).at(-1)?.spin.ordinal).toBe(1);
  const notes = windowNotes(second.stay.cards, second.stay.royal);
  expect(notes).not.toEqual(windowNotes(first.stay.cards, first.stay.royal));

  const storage = memory(first.book);
  const firstView = mount();
  hit(/Hear the finale/);
  await screen.findByRole("button", {name: "Pause"});
  readDesk();
  hit("Next ›");
  hit("Pause");
  hit(/Continue the coda/);
  finishCoda();
  const journal = storage.get(CHIME_STORY_KEY)!;
  expect(parseChimeJournal(journal)).toMatchObject({
    completed: ["desk", "epilogue"], choices: {greeting: "ask", ending: "night"}
  });
  firstView.unmount();

  sound.mockClear();
  const saved = JSON.stringify(second.book);
  storage.set(CHIME_SAVE, saved);
  mount();
  hit(/Hear the finale/);
  readDesk(true);
  const expected = renderChimes(notes);
  const actual = sound.mock.calls.at(-1)?.[0];
  expect(actual?.length).toBe(expected.length);
  expect(actual?.every((sample, i) => sample === expected[i])).toBe(true);
  hit("Next ›");
  expect(screen.getByRole("button", {name: /Keep a light on/})).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", {name: /Let the lobby/})).toBeDisabled();
  hit("Pause");
  expect(storage.get(CHIME_STORY_KEY)).toBe(journal);
  expect(storage.get(CHIME_SAVE)).toBe(saved);
});

it("identifies an earlier Royal performance on a new check-in, even after checkout", async () => {
  const previous = shortStay();
  const next = play(openStay(1, "kitchen", 0, previous.book), k,k,k,pass,k,k,k);
  const left = play(next, {type:"leave"});
  expect(left.stay.cards).toHaveLength(0);
  const storage = memory(left.book);
  mount();
  expect(screen.queryByRole("button",{name:/Hear the finale/})).toBeNull();
  hit(/Replay the last Royal finale/);
  await screen.findByRole("button", {name:"Pause"});
  expect(screen.getByText(/behind the counter/)).toBeVisible();
  expect(storage.get(CHIME_SAVE)).toBe(JSON.stringify(left.book));
});

it("allows a local finale after a conflicting Royal payment without unlocking the ending in the other tab", async () => {
  const storage = memory(royalBill().book);
  mount();
  // Only the stay changed: the independent visitor book would otherwise accept the write.
  const otherTab = JSON.stringify(openStay(7, "kitchen").book);
  storage.set(CHIME_SAVE, otherTab);
  hit(/Pay & emboss #/);
  expect(screen.getByText(/Not saved/)).toBeVisible();
  hit(/Hear the finale/);
  await screen.findByRole("button", {name: "Pause"});
  expect(screen.getByText(/Read only/)).toBeVisible();
  readDesk();
  hit("Next ›");
  finishCoda();
  expect(storage.get(CHIME_SAVE)).toBe(otherTab);
  expect(storage.has(CHIME_STORY_KEY)).toBe(false);
});
