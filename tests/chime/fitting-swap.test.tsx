import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, openStay, readSession } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";
import { k, play } from "./royal-route";

const language = getLanguage();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(language, false);
});

it("requires a fresh tart selection after swapping its sugar cog out and back during a fitting", () => {
  const start = play(openStay(4, "security", 4), k, k, k, {type: "install", part: "sugar", slot: 0}, k, k, k);
  const memory = new Map([[CHIME_SAVE, JSON.stringify(start.book)]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); }
  });
  vi.stubGlobal("scrollTo", vi.fn());
  setLanguage("en", false);
  render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
  const tart = /^Clockwork tart/;
  const confirm = /^Fit & continue · Clockwork tart/;
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", {name}));
  function swap(spare: RegExp) {
    click("Inspect machine");
    const tools = within(screen.getByRole("dialog"));
    fireEvent.click(tools.getByRole("button", {name: spare}));
    click("Close");
  }

  click(tart);
  expect(screen.getByRole("button", {name: confirm})).toBeEnabled();
  swap(/^Encore/);
  expect(screen.queryByRole("button", {name: tart})).toBeNull();
  expect(screen.queryByRole("button", {name: confirm})).toBeNull();

  swap(/^Sugared cog/);
  expect(screen.getByRole("button", {name: tart})).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("button", {name: confirm})).toBeNull();
  expect(readSession()?.stay).toEqual(start.stay);
  click(tart);
  click(confirm);
  const fitted = readSession()!.stay;
  expect(fitted.phase).toBe("ready");
  expect(fitted.machine.parts).toEqual(expect.arrayContaining(["sugar", "pastry"]));
});
