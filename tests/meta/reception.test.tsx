import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FrontDesk } from "@/app/components/FrontDesk";
import { initializeLibrary, readLibrary, startArchivedRun } from "@/persistence/archives";
import { CHIME_SAVE, openStay, saveSession } from "@/chime/journal";
import { GUESTBOOK_KEY, noteGuestActivity, readGuestbook } from "@/meta/guestbook";
import { setLanguage } from "@/i18n/language";

beforeEach(() => {
  localStorage.clear(); setLanguage("zh", false);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); setLanguage("zh", false); });
const front = (onClassic = vi.fn()) => render(<FrontDesk library={readLibrary()} error={null} defaultSeed={8} onLibrary={() => {}} onPlay={() => {}} onClassic={onClassic} />);

it.each(["zh", "en"] as const)("distinguishes the Chime check-in, original new game and tutorial (%s)", async lang => {
  setLanguage(lang, false);
  const en = lang === "en", chime = vi.fn(), play = vi.fn(), classic = vi.fn();
  render(<FrontDesk library={readLibrary()} error={null} defaultSeed={8} onLibrary={vi.fn()} onPlay={play} onClassic={classic} onChime={chime} />);
  const original = screen.getByRole("group", {name: en ? "Original stay" : "原版入住"});
  expect(within(original).getByRole("button", {name: en ? "Start Original" : "新开原版"})).toBeEnabled();
  fireEvent.click(await screen.findByRole("button", {name: en ? /The Thirteenth Chime.*Check in/ : /第十三声.*入住标准房/}));
  expect(chime).toHaveBeenCalledOnce();
  const mio = screen.getByRole("region", {name: en ? "Talk to Mio at reception" : "与前台澪交谈"});
  expect(mio).toHaveTextContent(en ? /Refit after 3 spins.*32 points in 6 spins.*pick a spin.*singing key/ : /3 盘后能改装.*6 盘攒够 32 分.*挑一盘.*会唱歌的房卡/);
  expect(within(mio).queryByRole("button", {name: en ? "Original guide" : "原版手册"})).toBeNull();
  fireEvent.click(within(mio).getByRole("button", {name: en ? "Talk to Mio" : "和澪聊聊"}));
  expect(mio).toHaveTextContent(en ? /The Thirteenth Chime.*partner.*points.*Original stay.*¥100.*Classic/ : /第十三声.*搭档.*攒分.*原版入住.*¥100.*经典机台/);
  fireEvent.click(within(original).getByRole("button", {name: en ? "Original guide" : "原版手册"}));
  const first = screen.getByRole("heading", {name: en ? "Your first spin" : "学会第一转"});
  fireEvent.click(within(first.closest("li")!).getByRole("button", {name: en ? /Go explore/ : /去完成/}));
  expect(classic).toHaveBeenCalledWith({machine:"original", welcome:"lesson"});
  expect(play).not.toHaveBeenCalled();
  expect(readLibrary().runs).toHaveLength(0);
});

it.each(["zh", "en"] as const)("keeps both resumes and the unclaimed stamp accessible when both stays exist (%s)", async lang => {
  setLanguage(lang, false);
  const en = lang === "en";
  const library = startArchivedRun(initializeLibrary(), 7, true);
  saveSession(openStay(8,"kitchen"), null);
  const saved = localStorage.getItem(CHIME_SAVE);
  noteGuestActivity("ledger");
  const chime = vi.fn(), play = vi.fn();
  render(<FrontDesk library={library} error={null} defaultSeed={null} onLibrary={vi.fn()} onPlay={play} onChime={chime} />);
  fireEvent.click(await screen.findByRole("button", {name: en ? /The Thirteenth Chime.*Resume.*Standard/ : /第十三声.*继续.*标准房/}));
  expect(chime).toHaveBeenCalledOnce();
  expect(play).not.toHaveBeenCalled();
  const original = within(screen.getByRole("group", {name: en ? "Original stay" : "原版入住"}));
  expect(original.getByRole("button", {name: en ? "Start Original" : "新开原版"})).toBeEnabled();
  fireEvent.click(original.getByRole("button", {name: en ? "Resume Original" : "继续原版"}));
  expect(play).toHaveBeenCalledWith("resume");
  expect(screen.getByRole("button", {name: en ? "Collect keepsakes" : "领取纪念章"})).toBeVisible();
  expect(original.getByRole("button", {name: en ? "Original guide" : "原版手册"})).toBeEnabled();
  expect(localStorage.getItem(CHIME_SAVE)).toBe(saved);
  expect(readLibrary().activeId).toEqual(library.activeId);
});

it.each(["zh", "en"] as const)("keeps the original controls when there is no story entry (%s)", lang => {
  setLanguage(lang, false);
  const en = lang === "en";
  const props = {error:null, defaultSeed:8, onLibrary:vi.fn(), onPlay:vi.fn()};
  const view = render(<FrontDesk {...props} library={readLibrary()} />);
  expect(screen.getByRole("button", {name: en ? "New game" : "开始新局"})).toBeEnabled();
  view.rerender(<FrontDesk {...props} library={startArchivedRun(initializeLibrary(), 7, true)} />);
  expect(screen.getByRole("button", {name: en ? "Continue game" : "继续游戏"})).toBeEnabled();
});

it("opens an explicit lesson from the first quest without starting a hotel run", () => {
  const open = vi.fn(); front(open);
  fireEvent.click(screen.getByRole("button", { name: "住客手册" }));
  fireEvent.click(within(screen.getByRole("heading", { name: "学会第一转" }).closest("li")!).getByRole("button", { name: /去完成/ }));
  expect(open).toHaveBeenCalledWith({ machine: "original", welcome: "lesson" });
  expect(readLibrary().runs).toHaveLength(0);
});
it("collects and rereads a keepsake, preserving machine data and refreshing state", () => {
  noteGuestActivity("ledger"); localStorage.setItem("hotel-sentinel", "unchanged"); front();
  fireEvent.click(screen.getByRole("button", { name: "住客手册" }));
  fireEvent.click(screen.getByRole("button", { name: /请澪盖章/ }));
  expect(screen.getByRole("dialog", { name: "已领取纪念章" })).toHaveTextContent("黄铜账签");
  expect(document.body.style.overflow).toBe("hidden");
  fireEvent.click(screen.getByRole("button", { name: "收好这份纪念" }));
  expect(document.body.style.overflow).not.toBe("hidden");
  expect(readGuestbook().claimed).toEqual(["read-ledger"]);
  fireEvent.click(screen.getByRole("button", { name: "纪念收藏" }));
  fireEvent.click(screen.getByRole("button", { name: /黄铜账签/ }));
  expect(screen.getByText(/澪：回本不是净赚/)).toBeVisible();
  expect(localStorage.getItem("hotel-sentinel")).toBe("unchanged");
  cleanup(); front();
  fireEvent.click(screen.getByRole("button", { name: "住客手册" }));
  expect(screen.getByText("已收入收藏")).toBeVisible();
});
it("reports guestbook errors without blocking play or overwriting the old record", () => {
  localStorage.setItem(GUESTBOOK_KEY, "bad record"); front();
  expect(screen.getByRole("alert")).toHaveTextContent("原记录未覆盖");
  expect(screen.getByRole("button", { name: /经典机台/ })).toBeEnabled();
  expect(localStorage.getItem(GUESTBOOK_KEY)).toBe("bad record");
});
it("offers English goals and all six portrait expressions", () => {
  setLanguage("en", false); front();
  fireEvent.click(screen.getByRole("button", { name: "Guestbook" }));
  expect(screen.getByRole("heading", { name: "Your first spin" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Keepsakes" }));
  expect(screen.getByRole("region", { name: "Room keycard collection" })).toBeVisible();
  fireEvent.click(screen.getByText("Meet Mio · six expression portraits"));
  for (const [label, path] of [["Welcome", "welcome"], ["Smile", "smile"], ["Thinking", "thinking"], ["Delighted", "delighted"], ["Concerned", "concerned"], ["Proud", "proud"]] as const) {
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(document.querySelector(".mio-gallery img")?.getAttribute("src")).toContain(`mio-${path}-v2.webp`);
  }
});
