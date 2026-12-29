import { readStory } from "@/story/story-journal";
import { answers, scenes, sceneById, type Choices, type PageId, type Question, type Scene, type Tag } from "./script";

export const CHIME_STORY_KEY = "midnight-lucky-hotel.chime.story.v1";

export interface Journal {
  version: 1;
  step: number;
  completed: readonly PageId[];
  choices: Choices;
  positions: Partial<Record<PageId, number>>;
  bookmark: PageId | null;
  marginTag?: Tag;
}

export interface Book {
  journal: Journal;
  revision: string | null;
  readonly: boolean;
}

const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const tags = ["scrap","vat","natural","other"];
const byName = (key: string) => scenes.find(scene => scene.id === key);
export const available = (scene: Scene, j: Journal): boolean =>
  scene.step <= j.step && (scene.id !== "epilogue" || j.completed.includes("desk"));

function invalid(): never { throw new Error("invalid-chime-story"); }
export function parseChimeJournal(raw: string): Journal {
  if (raw.length > 20_000) invalid();
  const v: unknown = JSON.parse(raw);
  if (!record(v) || v.version !== 1 || typeof v.step !== "number" || !Number.isInteger(v.step) || v.step < 0 || v.step > 14
    || !Array.isArray(v.completed) || new Set(v.completed).size !== v.completed.length
    || !record(v.positions) || !record(v.choices) || (v.bookmark !== null && typeof v.bookmark !== "string")
    || (v.marginTag !== undefined && (typeof v.marginTag !== "string" || !tags.includes(v.marginTag)))
    || Object.keys(v).some(key => !["version","step","completed","choices","positions","bookmark","marginTag"].includes(key)))
    invalid();
  const j = v as unknown as Journal;
  for (const key of [...j.completed, ...Object.keys(j.positions), ...(j.bookmark === null ? [] : [j.bookmark])]) {
    const scene = byName(key);
    if (!scene || !available(scene, j)) invalid();
  }
  if (j.bookmark !== null && j.completed.includes(j.bookmark)) invalid();
  for (const [key, answer] of Object.entries(j.choices)) {
    if (!Object.hasOwn(answers, key) || !(answers[key as Question] as readonly string[]).includes(answer)) invalid();
  }
  for (const scene of scenes) {
    const { [scene.id]: pos = 0 } = j.positions;
    if (!Number.isInteger(pos) || pos < 0 || pos >= scene.nodes.length) invalid();
    const done = j.completed.includes(scene.id);
    scene.nodes.forEach((beat, posInStory) => {
      if ("choice" in beat && (done || posInStory < pos) !== !!j.choices[beat.choice]) invalid();
    });
  }
  return j;
}

function fromEarlyStory(): Journal {
  const blank: Journal = { version: 1, step: 0, completed: [], positions: {}, choices: {}, bookmark: null };
  try {
    const old = readStory();
    // v1 stages counted mid-floor breaks, with the last two at the same lift.
    return { ...blank, step: Math.min(old.stage, 4), completed: old.completed,
      positions: old.cursors, choices: old.choices };
  } catch {
    return blank; // A damaged older edition must not block a separate new journal.
  }
}

export function openBook(stage: number, intermission = false): Book {
  const step = Math.min(14, Math.max(0, Number.isInteger(stage) ? stage * 2 + Number(intermission) : 0));
  try {
    const raw = localStorage.getItem(CHIME_STORY_KEY);
    const saved = raw === null ? fromEarlyStory() : parseChimeJournal(raw);
    return { revision: raw, readonly: false, journal: { ...saved, step: Math.max(step, saved.step) } };
  } catch {
    const saved = fromEarlyStory();
    return { revision: null, readonly: true, journal: { ...saved, step: Math.max(step, saved.step) } };
  }
}

// Compare against exactly what was opened, including metadata. Conflicts, full
// stores and unsupported saves allow a local reading without overwriting history.
export function saveBook(book: Book, journal: Journal): Book {
  if (!book.readonly) {
    try {
      if (localStorage.getItem(CHIME_STORY_KEY) === book.revision) {
        const next = JSON.stringify(journal);
        parseChimeJournal(next);
        localStorage.setItem(CHIME_STORY_KEY, next);
        return { revision: next, readonly: false, journal };
      }
    } catch { /* fall through to transient reading */ }
  }
  return { revision: book.revision, readonly: true, journal };
}

export function nextChapter(j: Journal, finale = false, roomStep?: number): Scene | undefined {
  if (finale && j.step === 14) {
    // Resume an unfinished coda. Once both are read the concert button
    // must play the bells again, including the latest stay's new keys.
    const finishing=j.completed.includes("desk")&&!j.completed.includes("epilogue");
    return sceneById(finishing ? "epilogue" : "desk");
  }
  const unread = scenes.filter(scene => available(scene, j) && !j.completed.includes(scene.id));
  // A return guest may own higher keys. Offer the current room first; the
  // old bookmark remains accessible in Contents, never a forced detour.
  if (roomStep !== undefined) {
    const here = unread.filter(scene => scene.step === roomStep);
    if (here.length) return here.find(scene => scene.id === j.bookmark) ?? here[0];
    if (j.bookmark !== null) return sceneById(j.bookmark);
    const nearby = unread.filter(scene => scene.step <= roomStep);
    return nearby.find(scene => scene.step === nearby.at(-1)?.step) ?? unread[0];
  }
  if (j.bookmark !== null) return sceneById(j.bookmark);
  return unread.find(scene => scene.step === j.step) ?? unread[0];
}

export function chimeStoryProgress(stage: number, english: boolean, intermission = false, roomStep?: number) {
  const { journal: j } = openBook(stage, intermission);
  const next = nextChapter(j, false, roomStep);
  return {
    label: next?.title[english ? 1 : 0] ?? (english ? "The visitor book" : "来访簿"),
    pending: !!next,
    resumeCoda: j.step === 14 && nextChapter(j,true)?.id === "epilogue",
    completed: j.completed.length,
    total: scenes.length,
    ending: j.choices.ending ?? null
  };
}
