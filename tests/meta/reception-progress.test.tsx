import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FrontDesk } from "@/app/components/FrontDesk";
import { CHIME_SAVE, dispatch, openStay, saveSession } from "@/chime/journal";
import { setLanguage } from "@/i18n/language";
import { GUESTBOOK_KEY, emptyGuestbook } from "@/meta/guestbook";
import { initializeLibrary, readLibrary, startArchivedRun } from "@/persistence/archives";
import { feedbackText } from "@/app/feedback";

beforeEach(() => { localStorage.clear(); setLanguage("zh", false); });
afterEach(() => { cleanup(); setLanguage("zh", false); });
function desk() {
  const onChime = vi.fn();
  render(<FrontDesk library={readLibrary()} error={null} defaultSeed={null}
    onLibrary={vi.fn()} onPlay={vi.fn()} onClassic={vi.fn()} onChime={onChime} />);
  return onChime;
}

it("never borrows Original data for a missing or unreadable story, and preserves story seed zero", () => {
  for (const status of ["checking", "failed", "empty"] as const) {
    const summary = feedbackText(987654321, status);
    expect(summary).toContain("第十三声");
    expect(summary).not.toMatch(/987654321|规则版本：|房间：/);
  }
  expect(feedbackText(987654321, {room:"标准房", seed:0, rules:9})).toContain("规则版本：c9\n种子：0");
});

function garden() {
  let s = openStay(314003, "kitchen");
  for (const action of [0, "keep", "keep", 2, "keep", "keep"] as const) {
    if (s.stay.phase === "rest") s = dispatch(s, {type:"install", part:null});
    s = dispatch(dispatch(s, {type:"pull"}), {type:"collect", action});
  }
  saveSession(dispatch(dispatch(s, {type:"pay", index:0}), {type:"next"}), null);
}

it.each(["zh", "en"] as const)("shows a neutral, usable entry until the saved room is known (%s)", async lang => {
  setLanguage(lang, false);
  const en = lang === "en";
  garden();
  const saved = localStorage.getItem(CHIME_SAVE);
  const onChime = desk();
  const entry = screen.getByRole("button", { name: en ? /The Thirteenth Chime/ : /第十三声/ });
  expect(entry).toHaveAttribute("aria-busy", "true");
  expect(entry).not.toHaveTextContent(/入住标准房|Check in|6 张转券|6 TICKETS/);
  expect(screen.queryByText(/四位搭档|Pick a partner/)).toBeNull();
  fireEvent.click(entry);
  expect(onChime).toHaveBeenCalledOnce();
  expect(await screen.findByRole("button", { name: en ? /KEYS 1\/7.*Resume.*Garden/ : /留声房卡 1\/7.*继续.*花园房/ })).toHaveAttribute("aria-busy", "false");
  const original = screen.getByRole("group", { name: en ? "Original stay" : "原版入住" });
  expect(original).toHaveTextContent(en ? "Separate save & keys" : "存档和房卡独立");
  expect(original).not.toHaveTextContent("0/7");
  expect(localStorage.getItem(CHIME_SAVE)).toBe(saved);
});

it("never treats an unreadable story as an empty stay, then follows storage events", async () => {
  localStorage.setItem(CHIME_SAVE, "invalid");
  localStorage.setItem(GUESTBOOK_KEY, JSON.stringify({...emptyGuestbook(), roomCards:[0, 1]}));
  const onChime = desk();
  const failed = await screen.findByRole("button", {name:/存档读取失败.*第十三声/});
  expect(failed).not.toHaveTextContent("入住标准房");
  expect(screen.getByRole("group", {name:"原版入住"})).toHaveTextContent(/原版房卡.*2\/7/);
  fireEvent.click(failed);
  expect(onChime).toHaveBeenCalledOnce();
  expect(localStorage.getItem(CHIME_SAVE)).toBe("invalid");
  localStorage.removeItem(CHIME_SAVE);
  fireEvent(window, new StorageEvent("storage", {key: CHIME_SAVE}));
  expect(await screen.findByRole("button", {name:/第十三声.*入住标准房/})).toBeEnabled();
  saveSession(openStay(17, "chapel"), null);
  fireEvent(window, new StorageEvent("storage", {key: CHIME_SAVE}));
  expect(await screen.findByRole("button", {name:/第十三声.*继续.*标准房/})).toBeEnabled();
});

it.each(["zh", "en"] as const)("keeps legacy controls behind their own shelf and reports only the selected save (%s)", async lang => {
  setLanguage(lang,false);
  const en = lang === "en";
  const library = startArchivedRun(initializeLibrary(), 9712345, true);
  garden();
  const saved = localStorage.getItem(CHIME_SAVE);
  const play = vi.fn();
  const {container} = render(<FrontDesk library={library} error={null} defaultSeed={null}
    onLibrary={vi.fn()} onPlay={play} onClassic={vi.fn()} onChime={vi.fn()} />);
  await screen.findByRole("button", {name:en ? /Resume.*Garden/ : /继续.*花园房/});
  const drawer = container.querySelector<HTMLDetailsElement>(".lobby-original-drawer")!;
  expect(drawer.open).toBe(false);
  expect(drawer.querySelector("summary")).toHaveTextContent(en ? "Saved" : "有存档");
  fireEvent.click(drawer.querySelector("summary")!);
  expect(drawer.open).toBe(true);
  expect(screen.getByRole("button", {name:en ? "Resume Original" : "继续原版"})).toBeVisible();
  expect(play).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", {name:en ? "Send feedback" : "反馈问题"}));
  const draft = () => new URL(screen.getByRole("link", {name:/GitHub/}).getAttribute("href")!).searchParams.get("body")!;
  expect(draft()).toMatch(en ? /The Thirteenth Chime\nRoom: Garden/ : /第十三声\n房间：花园房/);
  expect(draft()).toContain(en ? "Rules version: c10" : "规则版本：c10");
  expect(draft()).toContain("314003");
  expect(draft()).not.toContain("9712345");
  fireEvent.click(screen.getByRole("checkbox", {name:en ? /Report Original/ : /改为反馈/}));
  expect(draft()).toContain("9712345");
  expect(draft()).not.toContain("314003");
  expect(localStorage.getItem(CHIME_SAVE)).toBe(saved);
});
