/** @jsxImportSource react */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CHIME_SAVE, openStay } from "@/chime/journal";
import { prepareStorage } from "@/transfer/boot";
import { exportDevice } from "@/transfer/bundle";
import { DeviceTransfer } from "@/transfer/DeviceTransfer";
import { PREFIX } from "@/transfer/keys";
import { pending } from "@/transfer/transaction";

function device(seed: number) {
  const data = new Map([[CHIME_SAVE, JSON.stringify(openStay(seed, "kitchen").book)]]);
  return {
    data, getItem: (key: string) => data.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { data.set(key, value); }),
    removeItem: vi.fn((key: string) => { data.delete(key); })
  };
}
function select(label: string, text: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { files: [{ size: text.length, text: async () => text }] } });
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("previews locally, protects existing stays by default and applies only a reviewed selection", async () => {
  const local = device(4), source = device(1015), applied = vi.fn();
  source.data.set(PREFIX + "muted", "1");
  const text = exportDevice(source);
  vi.stubGlobal("localStorage", local);
  render(<DeviceTransfer english={false} onApplied={applied}/>);
  const choose = () => select("选择搬家文件", text);
  choose();
  expect(screen.getByRole("status")).toHaveTextContent("正在核对");
  expect(screen.getByRole("button", { name: "预览搬家文件" })).toBeDisabled();
  expect(await screen.findByRole("checkbox", { name: /第十三声/ })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: /音乐与音效/ })).toBeChecked();
  click("关闭预览");
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(local.setItem).not.toHaveBeenCalled();

  choose();
  fireEvent.click(await screen.findByRole("checkbox", { name: /音乐与音效/ }));
  expect(screen.getByRole("button", { name: "核对所选 · 0" })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: /第十三声/ }));
  click("核对所选 · 1");
  expect(screen.getByText(/将替换以下进度/)).toHaveTextContent("第十三声");
  expect(screen.queryByText(/音乐与音效/)).not.toBeInTheDocument();
  click("返回修改");
  expect(screen.getByRole("checkbox", { name: /第十三声/ })).toBeChecked();
  click("核对所选 · 1");
  expect(local.setItem).not.toHaveBeenCalled();
  expect(local.removeItem).not.toHaveBeenCalled();
  expect(applied).not.toHaveBeenCalled();
  click("确认恢复并刷新 · 1");
  expect(applied).toHaveBeenCalledTimes(1);
  expect(local.data).toEqual(device(1015).data);
});

it("explains an invalid file in English without offering to restore it", async () => {
  const local = device(4), applied = vi.fn();
  vi.stubGlobal("localStorage", local);
  render(<DeviceTransfer english onApplied={applied}/>);
  select("Choose transfer file", "{");
  expect(await screen.findByRole("alert")).toHaveTextContent(/valid full transfer file/i);
  expect(screen.queryByRole("button", { name: /Review/ })).not.toBeInTheDocument();
  expect(local.setItem).not.toHaveBeenCalled();
  expect(applied).not.toHaveBeenCalled();
});

it("locks a known corrupt journal but allows in-memory play when storage itself is denied", () => {
  const local = device(4);
  local.data.set(pending, "{");
  expect(prepareStorage(() => local)).toBe("locked");
  expect(local.data.get(pending)).toBe("{");
  expect(local.setItem).not.toHaveBeenCalled();
  expect(local.removeItem).not.toHaveBeenCalled();
  const denied = (): never => { throw new DOMException("Denied", "SecurityError"); };
  expect(prepareStorage(denied)).toBe("clean");
  expect(prepareStorage(() => ({ ...local, getItem: denied }))).toBe("clean");
});
