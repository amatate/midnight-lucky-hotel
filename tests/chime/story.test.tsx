import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CHAPTER_ONE } from "@/story/chapter-one";
import { STORY_KEY } from "@/story/story-journal";
import { ChimeStory } from "@/chime/story/ChimeStory";
import { CHIME_STORY_KEY, chimeStoryProgress, openBook, parseChimeJournal } from "@/chime/story/journal";
import { scenes } from "@/chime/story/script";
import { renderChimes } from "@/chime/story/Chimes";
import { celesteTake } from "@/chime/story/StoryMusic";
import { BAR_MS, INTRO_MS } from "@/chime/keepsakes/melody";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import type { KeyCard } from "@/chime/campaign";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const close = () => {};
const hit = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const saved = () => parseChimeJournal(localStorage.getItem(CHIME_STORY_KEY)!);
const next = () => hit("下一句 ›");

it("imports first edition choices and cursors without writing to that key", () => {
  const legacy = JSON.stringify({
    version: 1, stage: 5, completed: CHAPTER_ONE.map(scene => scene.id),
    choices: {sound:"bell", recipe:"original", signature:"separate"}, cursors:{}
  });
  localStorage.setItem(STORY_KEY, legacy);
  expect(chimeStoryProgress(0, false)).toMatchObject({completed: 6, pending: true, label: "多收的一声"});
  render(<ChimeStory stage={1} english={false} onClose={close} />);
  next();
  expect(saved().choices.sound).toBe("bell");
  expect(localStorage.getItem(STORY_KEY)).toBe(legacy);
  expect(saved().step).toBe(4);
});

it("resumes at a choice, switches language, supports looking back but never overwrites answers", () => {
  const pause = vi.fn();
  const el = render(<ChimeStory stage={0} english={false} onClose={pause} />);
  for (let i=0; i<4; i++) next();
  hit("暂放");
  expect(pause).toHaveBeenCalledOnce();
  el.unmount();
  const view = render(<ChimeStory stage={0} english={false} onClose={close} />);
  hit(/留咔嗒/);
  expect(saved().choices).toEqual({sound:"click"});
  view.rerender(<ChimeStory stage={0} english onClose={close} />);
  expect(screen.getByText(/turn properly/)).toBeVisible();
  hit("Previous");
  expect(screen.getByRole("button", {name:/Keep the chime/})).toBeDisabled();
  hit(/Keep the click/); hit("Next ›"); hit("Keep this note");
  expect(saved().completed).toEqual(["arrival"]);
  expect(screen.queryByText("Not just tossed together")).not.toBeInTheDocument();
  expect(chimeStoryProgress(0, true, true).pending).toBe(true);
});

it("keeps skipped branches neutral; a saved ticket recalls only the original event", () => {
  const view = render(<ChimeStory stage={1} intermission english={false} tag="scrap" onClose={close}/>);
  expect(screen.getByText(/老机芯的声音/)).toBeVisible();
  hit("‹ 目录"); hit(/赤音的第一条批注/); next();
  expect(screen.getByText(/废料/)).toBeVisible();
  view.unmount();
  render(<ChimeStory stage={1} intermission english={false} tag="vat" onClose={close}/>);
  expect(screen.getByText(/废料/)).toBeVisible();
  expect(saved().choices).toEqual({});
  expect(saved().marginTag).toBe("scrap");
});

it.each(["broken", "stale", "quota"])("keeps the original record safe on %s storage", reason => {
  if (reason === "broken") localStorage.setItem(CHIME_STORY_KEY, '{"version":2}');
  render(<ChimeStory stage={0} english={false} onClose={close}/>);
  if (reason === "stale") localStorage.setItem(CHIME_STORY_KEY, JSON.stringify(openBook(2).journal));
  if (reason === "quota") vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw Error("quota"); });
  const before = localStorage.getItem(CHIME_STORY_KEY);
  next(); next();
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法保存");
  expect(localStorage.getItem(CHIME_STORY_KEY)).toBe(before);
  expect(screen.getByText(/请先问客人/)).toBeVisible();
});

it("doesn't allow invalid cursors, scene unlocks, contradictory choices or unfinished endings", () => {
  const baseline = openBook(0).journal;
  for (const change of [
    {positions:{arrival:100}}, {completed:["desk"]}, {step:14, completed:["epilogue"]},
    {choices:{ending:"night"}}, {bookmark:"bogus"}, {version:2},
    {completed:["arrival"],choices:{}}, {choices:{signature:"fake"}}, {positions:{arrival:null}}
  ]) expect(() => parseChimeJournal(JSON.stringify({...baseline, ...change}))).toThrow();
});

it("plays all sixteen scenes, including the desk ritual, and previews the other ending without changing history", () => {
  const { container } = render(<ChimeStory stage={7} english={false} onClose={close}/>);
  hit("‹ 目录");
  for (const scene of scenes) {
    if (scene.id !== "desk" && scene.id !== "epilogue") {
      fireEvent.click(screen.getByText(scene.title[0], { selector: ".cs-index button span" }));
    }
    for (const node of scene.nodes) {
      if ("choice" in node) hit(node.options[0]!.text[0]);
      else {
        if (node.cue === "clock") expect(container.querySelectorAll(".cs-windows span")).toHaveLength(12);
        fireEvent.click(container.querySelector(".cs-next")!);
      }
    }
    expect(saved().completed).toContain(scene.id);
  }
  expect(saved().completed).toHaveLength(16);
  expect(screen.getByRole("region",{name:"结局留念"})).toHaveTextContent("大厅日出");
  const before = localStorage.getItem(CHIME_STORY_KEY);
  hit(/试映另一结局/); next(); hit(/把长夜改成轮班/);
  expect(screen.getByText(/一盏绿灯/)).toBeVisible();
  hit("‹ 目录");
  expect(screen.getByRole("region",{name:"结局留念"})).toHaveTextContent("大厅日出");
  expect(localStorage.getItem(CHIME_STORY_KEY)).toBe(before);
  expect(chimeStoryProgress(0, true)).toMatchObject({pending:false, ending:"dawn"});
  expect(localStorage.length).toBe(1);
});

it("allows the direct English finale without assigning any skipped choices", () => {
  const {container} = render(<ChimeStory stage={7} finale english onClose={close}/>);
  for(const scene of scenes.filter(s => ["desk","epilogue"].includes(s.id))) {
    for(const node of scene.nodes) {
      expect(container.textContent).not.toMatch(/\p{Script=Han}/u);
      if ("choice" in node) hit(node.options[1]!.text[1]);
      else fireEvent.click(container.querySelector(".cs-next")!);
    }
  }
  expect(saved().choices).toEqual({greeting:"ask", ending:"night"});
  expect(localStorage.getItem(STORY_KEY)).toBeNull();
  expect(renderChimes().every(x=>Math.abs(x)<1)).toBe(true);
});

function card(room:number, ordinal:number): KeyCard {
  return { room, total: 150, topup: 0, spin: {
    ordinal, grid:[["blank","lemon","seven"],["lemon","bell","cherry"],["seven","blank","lemon"]],
    action:"keep", payout:0, effects:[], lines:[]
  }};
}

it("opens this room before the other floor’s bookmark and keeps a direct way back", () => {
  const first = render(<ChimeStory stage={0} english={false} onClose={close}/>);
  next(); first.unmount();
  expect(chimeStoryProgress(7, false, false, 6).label).toBe("收件人在窗上");
  render(<ChimeStory stage={7} roomStep={6} english={false} onClose={close}/>);
  expect(screen.getByText("收件人在窗上")).toBeVisible();
  hit("‹ 目录");
  hit(/书签 · 不收费的维修/);
  expect(screen.getByText(/只是打开后盖/)).toBeVisible();
});

it("shows selected memories and a partial playlist before going downstairs without inventing keys", () => {
  render(<ChimeStory stage={7} royal cards={[card(1,3),card(6,2)]} selected={[1,3]} english={false} onClose={close}/>);
  expect(screen.getByText("花园房")).toBeVisible();
  expect(screen.getByText("旧卡 · 未留盘面")).toBeVisible();
  expect(screen.getByText("连播 · 2 张房卡")).toBeVisible();
  next(); next(); next();
  expect(screen.getByText(/唱机旁有七个卡槽/)).toBeVisible();
  hit("下楼听终曲");
  expect(screen.getByText(/登记单上写着/)).toBeVisible();
  next(); next(); next(); hit("请问，几位？");
  next(); next(); next(); next(); hit("替她压卡");
  hit("重听钟声"); hit("跳过演出 ›");
  expect(screen.getByText(/原来在这边听/)).toBeVisible();
});

it("sings the recording rather than a different embossing and rests for the third beat", () => {
  const recorded = card(4,2);
  render(<ChimeStory stage={5} roomStep={10} english recording={recorded.spin} cards={[card(4,8)]} onClose={close}/>);
  expect(screen.getByText("Recording · #2")).toBeVisible();
  hit("Hear this spin"); hit("Stop");
  const sound = celesteTake(recorded, "bell");
  const rest = Math.floor((INTRO_MS + 2 * BAR_MS / 3) * SAMPLE_RATE / 1000);
  expect(sound.subarray(0,rest).some(n => n !== 0)).toBe(true);
  expect(sound.subarray(rest).every(n => n === 0)).toBe(true);
});
