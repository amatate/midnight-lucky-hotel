import { beforeEach, expect, it, vi } from "vitest";
import { createRun } from "@/core/run";
import type { RunState } from "@/core/types";
import { CHAPTER_ONE, keepsakeCopy, type StoryChoices } from "@/story/chapter-one";
import { STORY_KEY, advanceStory, emptyStory, nextStory, observeStory, parseStory, readStory, storyStage } from "@/story/story-journal";

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
// Milestone fixtures, not fabricated balance/performance results.
const firstBreak = (): RunState => ({ ...createRun(17, true), baseSpinsInShift: 3, phase: "CHOOSING_UPGRADE" });
const garden = (round = 1, phase: RunState["phase"] = "READY_TO_SPIN"): RunState => ({
  ...firstBreak(), stay: { version: 1, paid: [0] }, baseSpinsInShift: phase === "AFTER_HOURS" ? 3 : 0, phase,
  hotel: { cleared: 0, challenge: { tier: 1, status: "playing", rounds: { current: round as 1 | 2 | 3, total: 3, payout: 0 } } }
});
const allUnlocked = (): RunState => ({ ...garden(), stay: { version: 1, paid: [0, 1, 2] } });
function finishScene(index: number, choices: StoryChoices = { sound: "click", recipe: "annotated", signature: "together" }): void {
  const scene = CHAPTER_ONE[index]!;
  for (let cursor = readStory().cursors[scene.id] ?? 0; cursor < scene.nodes.length; cursor++) {
    const node = scene.nodes[cursor]!;
    advanceStory(scene.id, cursor, "choice" in node ? choices[node.choice] : undefined);
  }
}

it("visiting without a milestone does not write a record or change a run", () => {
  const state = createRun(17, true), before = JSON.stringify(state), save = vi.spyOn(Storage.prototype, "setItem");
  expect(observeStory(state)).toEqual(emptyStory());
  expect(nextStory(readStory())).toBe("arrival"); expect(save).not.toHaveBeenCalled();
  expect(JSON.stringify(state)).toBe(before); expect(storyStage(createRun(17))).toBe(0);
});
it("opens chapters at committed milestones, not while the third spin is settling", () => {
  expect(storyStage({ ...firstBreak(), phase: "RESOLVING_EFFECTS" })).toBe(0);
  expect(storyStage(firstBreak())).toBe(1);
  expect(storyStage({ ...firstBreak(), stay: { version: 1, paid: [0] } })).toBe(2);
  expect(storyStage(garden())).toBe(2);
  expect(storyStage(garden(1, "AFTER_HOURS"))).toBe(3);
  expect(storyStage(garden(2))).toBe(3);
  expect(storyStage({ ...garden(), stay: { version: 1, paid: [0, 1] } })).toBe(4);
  expect(storyStage(allUnlocked())).toBe(5);
  observeStory(allUnlocked()); observeStory(createRun(18, true)); expect(readStory().stage).toBe(5);
});
it("never substitutes default answers; a choice must be explicit", () => {
  const scene = CHAPTER_ONE[0]!, choiceIndex = scene.nodes.findIndex(n => "choice" in n);
  for (let i = 0; i < choiceIndex; i++) advanceStory(scene.id, i);
  const before = localStorage.getItem(STORY_KEY);
  expect(() => advanceStory(scene.id, choiceIndex)).toThrow("story-choice-required");
  expect(() => advanceStory(scene.id, choiceIndex, "fake")).toThrow();
  expect(localStorage.getItem(STORY_KEY)).toBe(before); expect(readStory().choices).toEqual({});
  advanceStory(scene.id, choiceIndex, "bell"); expect(readStory().choices.sound).toBe("bell");
  expect(readStory().cursors.arrival).toBe(choiceIndex + 1);
});
it("saves all branches and the keepsake across reloads without touching wallet, RNG or archives", () => {
  const state = allUnlocked(), before = JSON.stringify(state);
  localStorage.setItem("midnight-lucky-hotel.archives", "untouched");
  observeStory(state);
  for (let i = 0; i < CHAPTER_ONE.length; i++) finishScene(i, { sound: "bell", recipe: "original", signature: "separate" });
  const completed = readStory(); expect(completed.completed).toHaveLength(6); expect(nextStory(completed)).toBeNull();
  expect(parseStory(localStorage.getItem(STORY_KEY))).toEqual(completed);
  expect(keepsakeCopy(completed.choices).map(pair => pair[0])).toEqual(["声音注记 · 开场的叮当", "配方 · 铃音的夜露果园", "署名 · 各写一页，交换批注"]);
  expect(JSON.stringify(state)).toBe(before); expect(localStorage.getItem("midnight-lucky-hotel.archives")).toBe("untouched");
  const save = vi.spyOn(Storage.prototype, "setItem"); advanceStory("signature", 5); expect(save).not.toHaveBeenCalled();
});
it("cannot skip a scene, double advance a stale cursor, or pre-read a locked scene", () => {
  expect(() => advanceStory("tasting", 0)).toThrow("story-stale");
  advanceStory("arrival", 0); const before = localStorage.getItem(STORY_KEY);
  expect(() => advanceStory("arrival", 0)).toThrow("story-stale"); expect(localStorage.getItem(STORY_KEY)).toBe(before);
  finishScene(0); expect(nextStory(readStory())).toBeNull();
  expect(() => advanceStory("tasting", 0)).toThrow("story-stale");
  observeStory(firstBreak()); expect(nextStory(readStory())).toBe("tasting");
});
it.each(["not json", JSON.stringify({ ...emptyStory(), version: 2 }), JSON.stringify({ ...emptyStory(), choices: { sound: "bell" } }), JSON.stringify({ ...emptyStory(), completed: ["signature"] })])("preserves invalid or future data: %s", raw => {
  localStorage.setItem(STORY_KEY, raw);
  expect(() => observeStory(allUnlocked())).toThrow(); expect(() => advanceStory("arrival", 0)).toThrow();
  expect(localStorage.getItem(STORY_KEY)).toBe(raw);
});
it("does not report success or overwrite previous progress on quota failure", () => {
  advanceStory("arrival", 0); const before = localStorage.getItem(STORY_KEY);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
  expect(() => advanceStory("arrival", 1)).toThrow("quota"); expect(localStorage.getItem(STORY_KEY)).toBe(before);
});
it("has bilingual text for every node and every callback branch", () => {
  const variants: StoryChoices[] = [{ sound: "click", recipe: "annotated", signature: "together" }, { sound: "bell", recipe: "original", signature: "separate" }];
  for (const scene of CHAPTER_ONE) for (const node of scene.nodes) for (const choices of variants) {
    const pairs = "choice" in node ? node.options.map(option => option.text) : [typeof node.text === "function" ? node.text(choices) : node.text];
    for (const [zh, en] of pairs) { expect(zh.length).toBeGreaterThan(0); expect(en.length).toBeGreaterThan(0); expect(en).not.toMatch(/[\u3400-\u9fff]/); }
  }
});
