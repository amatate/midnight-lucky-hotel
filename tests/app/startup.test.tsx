import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App, parseSeed } from "@/app/App";

// Set the launch URL before the entry module itself is evaluated. A mock that
// only changes location before render would miss an eager import at boot.
const boot = vi.hoisted(() => {
  const url = location.href;
  history.replaceState({}, "", "/midnight-lucky-hotel/?mode=chime&seed=0&lang=zh");
  return { url, hotel: vi.fn(), audio: vi.fn(() => () => {}) };
});
vi.mock("@/app/HotelEntry", () => {
  boot.hotel();
  throw new Error("Reception chunk unavailable");
});
vi.mock("@/presentation/audio", () => ({ installAudio: boot.audio }));
vi.mock("@/chime/ChimeScreen", () => ({
  default: ({ seed, onHome }: { seed: number | null; onHome: () => void }) =>
    <button onClick={onHome}>seed={String(seed)}</button>
}));

afterEach(() => {
  cleanup();
  history.replaceState({}, "", boot.url);
  vi.doUnmock("@/app/HotelEntry");
});

it("starts a shared Chime link without the hotel and retries a failed return in place", async () => {
  render(<App/>);
  const leave = await screen.findByRole("button", { name: "seed=0" });
  expect(boot.hotel).not.toHaveBeenCalled();
  fireEvent.click(leave);
  expect(await screen.findByRole("alert")).toHaveTextContent("前台暂时打不开");
  expect(boot.hotel).toHaveBeenCalledOnce();
  expect(location.pathname + location.search).toBe("/midnight-lucky-hotel/?lang=zh");
  vi.doMock("@/app/HotelEntry", () => ({
    HotelEntry: ({ defaultSeed, onChime }: { defaultSeed: number | null; onChime: () => void }) =>
      <button onClick={onChime}>reception={String(defaultSeed)}</button>
  }));
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  fireEvent.click(await screen.findByRole("button", { name: "reception=null" }));
  expect(await screen.findByRole("button", { name: "seed=null" })).toBeVisible();
  expect(boot.audio).toHaveBeenCalledOnce();
});

it("retains the unsigned 32-bit seed range without importing the archive decoder", () => {
  expect(parseSeed("?seed=4294967295")).toBe(4294967295);
  expect(parseSeed("?seed=0")).toBe(0);
  for (const raw of ["", " ", "-1", "1.25", "4294967296", "NaN", "Infinity"]) {
    expect(parseSeed("?seed=" + raw)).toBeNull();
  }
});
