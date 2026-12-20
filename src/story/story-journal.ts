import type { RunState } from "@/core/types";
import { isRoomIntermission } from "@/content/hotel";
import { CHAPTER_ONE, CHOICE_VALUES, SCENE_IDS, type ChoiceKey, type SceneId, type StoryChoices } from "./chapter-one";

/** Cosmetic, cross-run journal. Never writes a run, archive, wallet or RNG. */
export const STORY_KEY = "midnight-lucky-hotel.story.v1";
export const STORY_EVENT = "midnight-story-changed";
export interface StoryJournal {
  readonly version: 1;
  readonly stage: number;
  readonly completed: readonly SceneId[];
  readonly choices: StoryChoices;
  readonly cursors: Readonly<Partial<Record<SceneId, number>>>;
}
export const emptyStory = (): StoryJournal => ({ version: 1, stage: 0, completed: [], choices: {}, cursors: {} });
const record = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
export function parseStory(raw: string | null): StoryJournal {
  if (raw === null) return emptyStory();
  if (raw.length > 20_000) throw new Error("story-invalid");
  const v: unknown = JSON.parse(raw);
  if (!record(v) || v.version !== 1 || !Number.isInteger(v.stage) || (v.stage as number) < 0 || (v.stage as number) > 5
    || !Array.isArray(v.completed) || v.completed.length > 6 || !record(v.choices) || !record(v.cursors)
    || Object.keys(v).some(k => !["version", "stage", "completed", "choices", "cursors"].includes(k))) throw new Error("story-invalid");
  if (!v.completed.every((id, i) => id === SCENE_IDS[i] && i <= (v.stage as number))) throw new Error("story-invalid");
  for (const [key, value] of Object.entries(v.choices)) {
    if (!Object.hasOwn(CHOICE_VALUES, key) || !(CHOICE_VALUES[key as ChoiceKey] as readonly unknown[]).includes(value)) throw new Error("story-invalid");
  }
  for (const [id, cursor] of Object.entries(v.cursors)) {
    const index = SCENE_IDS.indexOf(id as SceneId), scene = CHAPTER_ONE[index];
    if (!scene || index > (v.stage as number) || index > v.completed.length || !Number.isInteger(cursor)
      || (cursor as number) < 0 || (cursor as number) >= scene.nodes.length) throw new Error("story-invalid");
  }
  for (const [i, scene] of CHAPTER_ONE.entries()) {
    const choiceIndex = scene.nodes.findIndex(node => "choice" in node);
    const choice = scene.nodes[choiceIndex];
    if (!choice || !("choice" in choice)) continue;
    const answered = v.choices[choice.choice] !== undefined;
    const passedChoice = (v.cursors[scene.id] as number | undefined ?? 0) > choiceIndex || i < v.completed.length;
    if (answered !== passedChoice) throw new Error("story-invalid");
  }
  return v as unknown as StoryJournal;
}
export function readStory(storage: Pick<Storage, "getItem"> = localStorage): StoryJournal {
  return parseStory(storage.getItem(STORY_KEY));
}
/** Read only committed room milestones; story viewing never advances them. */
export function storyStage(state?: RunState | null): number {
  if (!state?.stay) return 0;
  const tier = state.hotel?.challenge?.tier ?? 0;
  if (tier >= 2 || state.stay.paid.some(t => t >= 2)) return 5;
  if (state.stay.paid.includes(1)) return 4;
  if (tier === 1 && (isRoomIntermission(state) || (state.hotel?.challenge?.rounds?.current ?? 1) >= 2
    || state.hotel?.challenge?.status !== "playing")) return 3;
  if (state.stay.paid.includes(0)) return 2;
  if (state.shift >= 2 || state.baseSpinsInShift >= 3 && !["SPINNING", "AWAITING_INTERVENTION", "RESOLVING_EFFECTS"].includes(state.phase)
    || state.phase === "RUN_LOST") return 1;
  return 0;
}
function write(journal: StoryJournal, storage: Storage): StoryJournal {
  const serialized = JSON.stringify(journal);
  parseStory(serialized);
  storage.setItem(STORY_KEY, serialized);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(STORY_EVENT));
  return journal;
}
export function observeStory(state?: RunState | null, storage: Storage = localStorage): StoryJournal {
  const prior = readStory(storage), stage = Math.max(prior.stage, storyStage(state));
  return stage === prior.stage ? prior : write({ ...prior, stage }, storage);
}
export function nextStory(journal: StoryJournal): SceneId | null {
  return journal.completed.length <= journal.stage ? SCENE_IDS[journal.completed.length] ?? null : null;
}
export function advanceStory(id: SceneId, expectedCursor: number, option?: string, storage: Storage = localStorage): StoryJournal {
  const prior = readStory(storage);
  if (prior.completed.includes(id)) return prior; // Completed scenes replay without duplicate reward.
  if (nextStory(prior) !== id || (prior.cursors[id] ?? 0) !== expectedCursor) throw new Error("story-stale");
  const scene = CHAPTER_ONE.find(s => s.id === id)!, node = scene.nodes[expectedCursor]!;
  let choices = prior.choices;
  if ("choice" in node) {
    if (!node.options.some(o => o.value === option)) throw new Error("story-choice-required");
    choices = { ...choices, [node.choice]: option } as StoryChoices;
  } else if (option !== undefined) throw new Error("story-unexpected-choice");
  if (expectedCursor === scene.nodes.length - 1) {
    return write({ ...prior, choices, completed: [...prior.completed, id] }, storage);
  }
  return write({ ...prior, choices, cursors: { ...prior.cursors, [id]: expectedCursor + 1 } }, storage);
}
