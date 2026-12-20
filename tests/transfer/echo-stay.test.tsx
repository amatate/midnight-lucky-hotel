/** @jsxImportSource react */
import { execFileSync } from "node:child_process";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, readSession } from "@/chime/journal";
import { roomAt, total } from "@/chime/campaign";
import { getLanguage, setLanguage } from "@/i18n/language";
import { DeviceTransfer } from "@/transfer/DeviceTransfer";
import { prepareStorage } from "@/transfer/boot";
import { PREFIX } from "@/transfer/keys";

const originalLanguage = getLanguage();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setLanguage(originalLanguage, false);
});

const hit = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const resume = () => render(<ChimeScreen seed={null} onHome={vi.fn()} />);

it("carries a real bill through full transfer, preserves a duet print and protects it until replacement", async () => {
  const memory = new Map<string, string>();
  const store = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); }
  };
  vi.stubGlobal("localStorage", store);
  vi.stubGlobal("scrollTo", vi.fn());
  setLanguage("zh", false);

  async function move(royal: boolean) {
    // The same fixture as manual QA, produced in its own Node process so its
    // module resolver and synthetic localStorage cannot affect the game here.
    const raw = execFileSync(process.execPath, ["scripts/chime-transfer-fixture.ts", ...(royal ? ["royal"] : [])],
      { encoding: "utf8" });
    const before = new Map(memory);
    const applied = vi.fn();
    const view = render(<DeviceTransfer english={false} onApplied={applied}/>);
    fireEvent.change(screen.getByLabelText("选择搬家文件"), {
      target: { files: [{ size: Buffer.byteLength(raw), text: async () => raw }] }
    });
    const stay = await screen.findByRole("checkbox", { name: /入住与房卡/ });
    if (royal) {
      expect(stay).not.toBeChecked();
      fireEvent.click(stay);
    } else expect(stay).toBeChecked();
    const count = royal ? 1 : 3;
    hit("核对所选 · " + count);
    if (royal) expect(screen.getByText(/将替换以下进度/)).toHaveTextContent("入住与房卡");
    expect(memory).toEqual(before);
    hit("确认恢复并刷新 · " + count);
    expect(applied).toHaveBeenCalledOnce();
    view.unmount();
    expect(prepareStorage(() => store)).toBe("clean");
    expect(memory.get(PREFIX + "chime.lightweight")).toBe("1");
    expect(memory.get(PREFIX + "reduce-flash")).toBe("1");
    expect(readSession()?.stay).toMatchObject({ room: royal ? 6 : 1, phase: "bill" });
    const skyline=readSession()?.book.post?.latest;
    if(royal)expect(skyline?.length).toBeGreaterThanOrEqual(2);
    else expect(skyline).toBeUndefined();
    return resume();
  }

  const garden = await move(false);
  const before = memory.get(CHIME_SAVE);
  const bill = readSession()!.stay;
  const tickets = garden.container.querySelectorAll<HTMLButtonElement>(".c-ticket-picker button");
  expect(tickets).toHaveLength(9);
  expect(tickets[3]).toHaveAttribute("aria-pressed", "true");
  expect(tickets[1]).toHaveTextContent("♬");
  fireEvent.click(tickets[1]!);
  expect(screen.getByRole("button", { name: /同心铃/ })).toBeEnabled();
  expect(memory.get(CHIME_SAVE)).toBe(before);
  hit(/交房费 · 烫印第 2 盘/);
  garden.unmount();
  const key = resume();
  expect(readSession()?.stay.bag).toBe(bill.bag + total(bill) - roomAt(bill).fee);
  expect(readSession()?.stay.cards.at(-1)?.spin.ordinal).toBe(2);
  expect(screen.getByRole("button", { name: /同心铃/ })).toBeEnabled();
  key.unmount();

  const last = await move(true);
  hit(/交房费 · 烫印第/);
  expect(readSession()?.stay.cards).toHaveLength(7);
  expect(screen.getByRole("button", { name: "推开套房门" })).toBeEnabled();
  hit("结清退房");
  last.unmount();
  resume();
  expect(readSession()?.stay.phase).toBe("checkout");
  expect(readSession()?.book.collection).toHaveLength(7);
  expect(screen.getByRole("button", { name: /听终曲/ })).toBeEnabled();
});
