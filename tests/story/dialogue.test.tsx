import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HelpPauseContext } from "@/app/components/HelpWindow";
import { setLanguage } from "@/i18n/language";
import { StoryAccess } from "@/story/StoryAccess";
import { STORY_KEY, readStory } from "@/story/story-journal";
import { createRun } from "@/core/run";
import { CHAPTER_ONE } from "@/story/chapter-one";

beforeEach(() => { localStorage.clear(); setLanguage("zh", false); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); setLanguage("zh", false); });
const open = () => fireEvent.click(screen.getByRole("button", { name: /澪的来访便笺/ }));
const next = () => fireEvent.click(screen.getByRole("button", { name: "继续聊 ›" }));

it("can pause, resume, choose, file and replay without replay writes", () => {
  render(<StoryAccess />); open(); next();
  expect(screen.getByText("只是打开后盖。拆开是另一个收费项目。")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "暂放对话" })); cleanup(); render(<StoryAccess />); open();
  expect(screen.getByText("只是打开后盖。拆开是另一个收费项目。")).toBeVisible();
  next(); next(); next();
  expect(screen.getByRole("button", { name: "留叮当，像一小段开场乐。" })).toBeVisible();
  expect(readStory().choices).toEqual({});
  fireEvent.click(screen.getByRole("button", { name: "留咔嗒，像机器答应了一声。" }));
  expect(screen.getByText(/不是保证中奖，是答应认真转/)).toBeVisible(); next();
  fireEvent.click(screen.getByRole("button", { name: "收好这张便笺" }));
  expect(readStory().completed).toEqual(["arrival"]);
  expect(screen.getByRole("button", { name: /02\s*不是随便拌拌/ })).toBeDisabled();
  const before = localStorage.getItem(STORY_KEY), save = vi.spyOn(Storage.prototype, "setItem");
  fireEvent.click(screen.getByRole("button", { name: /01\s*不收费的维修/ }));
  next(); next(); next(); next();
  expect(screen.getByRole("button", { name: "留叮当，像一小段开场乐。" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /留咔嗒，像机器答应了一声/ })); next();
  fireEvent.click(screen.getByRole("button", { name: "回到目录" }));
  expect(save).not.toHaveBeenCalled(); expect(localStorage.getItem(STORY_KEY)).toBe(before);
});
it("uses the existing modal pause and Escape-close contract, never auto-opens", () => {
  const pause = vi.fn(); render(<HelpPauseContext.Provider value={pause}><StoryAccess /></HelpPauseContext.Provider>);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); expect(pause).not.toHaveBeenCalled(); open();
  expect(pause).toHaveBeenLastCalledWith(true); expect(document.body.style.overflow).toBe("hidden");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); expect(pause).toHaveBeenLastCalledWith(false);
  expect(document.body.style.overflow).not.toBe("hidden"); expect(readStory().completed).toEqual([]);
});
it("a failed write keeps the same line and shows an error, without claiming completion", () => {
  render(<StoryAccess />); open(); const before = localStorage.getItem(STORY_KEY);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); }); next();
  expect(screen.getByRole("alert")).toHaveTextContent("原记录未覆盖");
  expect(screen.getByText(/客人，先介绍莉卡/)).toBeVisible(); expect(localStorage.getItem(STORY_KEY)).toBe(before);
  expect(screen.getByRole("button", { name: "暂放对话" })).toBeEnabled();
});
it("invalid records leave the game usable and offer no destructive reset", () => {
  localStorage.setItem(STORY_KEY, "future-or-broken"); render(<StoryAccess />); open();
  expect(screen.getByRole("alert")).toHaveTextContent("原记录未覆盖");
  expect(screen.getByRole("button", { name: /01\s*不收费的维修/ })).toBeDisabled();
  expect(localStorage.getItem(STORY_KEY)).toBe("future-or-broken");
});
it("switches dialogue language without losing the current line or choices", () => {
  render(<StoryAccess />); open(); next(); const before = localStorage.getItem(STORY_KEY);
  act(() => setLanguage("en", false));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("I only opened the back. Taking it apart is a different item on the invoice.")).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Set conversation aside" })).toBeEnabled();
  expect(localStorage.getItem(STORY_KEY)).toBe(before);
});

it("plays the whole chapter on a milestone fixture and files exactly the chosen keepsake", () => {
  const state = { ...createRun(5, true), stay: { version: 1 as const, paid: [0, 1, 2] as const } }, original = JSON.stringify(state);
  render(<StoryAccess state={state} />); open();
  for (const [index, scene] of CHAPTER_ONE.entries()) {
    if (index > 0) fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: new RegExp(scene.title[0]) }));
    for (const [cursor, node] of scene.nodes.entries()) {
      if ("choice" in node) fireEvent.click(screen.getByRole("button", { name: node.options[0]!.text[0] }));
      else if (cursor < scene.nodes.length - 1) next();
      else fireEvent.click(screen.getByRole("button", { name: scene.id === "signature" ? "请澪登记纪念页" : "收好这张便笺" }));
    }
    if (scene.id === "signature") {
      expect(screen.getByText("声音注记 · 认真转动的咔嗒")).toBeVisible();
      expect(screen.getByText("配方 · 旧配方·铃音注")).toBeVisible();
      expect(screen.getByText("署名 · 客人与赤音联名")).toBeVisible();
    }
  }
  expect(screen.getByText(/后续剧情尚未开放/)).toBeVisible(); expect(readStory().completed).toHaveLength(6);
  expect(JSON.stringify(state)).toBe(original);
});
