import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeBackup, makeRescueBackup, previewBackup, MAX_BACKUP_BYTES } from "@/chime/backup/backup";
import { ChimeBackup } from "@/chime/backup/ChimeBackup";
import { CHIME_SAVE, dispatch, openStay, restore } from "@/chime/journal";
import { CHIME_STORY_KEY } from "@/chime/story/journal";
import { STORAGE_LAB, makeRecipe } from "@/chime/lab/recipes";
import { cloneSetup } from "@/chime/lab/trial";

function device(seed?: number) {
  const map = new Map<string,string>();
  if (seed !== undefined) {
    const session = dispatch(openStay(seed, "kitchen"), {type:"pull"});
    map.set(CHIME_SAVE, JSON.stringify(session.book));
    map.set(CHIME_STORY_KEY, JSON.stringify({version:1, step:seed, completed:[], choices:{}, positions:{}, bookmark:null}));
    map.set(STORAGE_LAB, JSON.stringify({version:1, recipes:[makeRecipe("Fruit", cloneSetup(session.stay.machine,seed))]}));
  }
  const getItem = (key:string) => map.get(key) ?? null;
  const setItem = vi.fn((key:string, value:string) => { map.set(key,value); });
  const removeItem = vi.fn((key:string) => { map.delete(key); });
  return {getItem,setItem,removeItem,map};
}
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Chime backup", () => {
  it("previews without writing, restores exact replay, and leaves unrelated saves and settings alone", () => {
    const from = device(1), to = device(2);
    for (const key of ["classic","original","settings"]) {
      from.map.set(key,"not exported");
      to.map.set(key,"unchanged");
    }
    const text = makeBackup(from);
    expect(text).not.toContain("not exported");
    const preview = previewBackup(text,to);
    expect(preview.rows.map(r=>r.changed)).toEqual([true,true,true]);
    expect(to.setItem).not.toHaveBeenCalled();
    preview.apply();
    expect(restore(to.getItem(CHIME_SAVE)!)).toEqual(restore(from.getItem(CHIME_SAVE)!));
    expect(makeBackup(to)).toEqual(text);
    for (const key of ["classic","original","settings"]) expect(to.getItem(key)).toBe("unchanged");
    expect(() => preview.apply()).toThrow("stale");
  });

  it("keeps local sections absent from the file and rejects a changed snapshot", () => {
    const from = device(1), to = device(2);
    from.map.delete(CHIME_STORY_KEY);
    const text = makeBackup(from);
    const preview = previewBackup(text,to);
    expect(preview.rows[1]).toMatchObject({field:"story",changed:false,incoming:null});
    const changed = device(3).getItem(CHIME_STORY_KEY)!;
    to.map.set(CHIME_STORY_KEY,changed);
    expect(()=>preview.apply()).toThrow("stale");
    expect(to.setItem).not.toHaveBeenCalled();
    previewBackup(text,to).apply();
    expect(to.getItem(CHIME_STORY_KEY)).toBe(changed);
  });

  it("refuses malformed, oversized, future and non-replayable data, and protects damaged local records", () => {
    const to = device(), text = makeBackup(device(1)), source = JSON.parse(text);
    expect(()=>makeBackup(to)).toThrow("empty");
    expect(()=>previewBackup("{",to)).toThrow("invalid");
    expect(()=>previewBackup("a".repeat(MAX_BACKUP_BYTES+1),to)).toThrow("size");
    for (const patch of [{version:2}, {classic:{}}, {lab:{version:2,recipes:[]}},
      {story:{...source.story,bookmark:"unknown"}}, {stay:{...source.stay,commands:[{type:"pay"}]}}]) {
      expect(()=>previewBackup(JSON.stringify({...source,...patch}),to)).toThrow("invalid");
    }
    for (const key of [CHIME_SAVE,CHIME_STORY_KEY,STORAGE_LAB]) {
      to.map.set(key,'{"version":9}');
      expect(()=>previewBackup(text,to)).toThrow("local");
      expect(()=>makeBackup(to)).toThrow("local");
      to.map.delete(key);
    }
    expect(to.setItem).not.toHaveBeenCalled();
    expect(to.removeItem).not.toHaveBeenCalled();
  });

  it("rolls back new and replaced sections on quota failure without overwriting a newer concurrent save", () => {
    const text = makeBackup(device(1));
    for (const to of [device(),device(2)]) {
      const before = new Map(to.map);
      to.setItem.mockImplementationOnce((k,v)=>{to.map.set(k,v);})
        .mockImplementationOnce(()=>{throw new Error("quota");});
      expect(()=>previewBackup(text,to).apply()).toThrow("storage");
      expect(to.map).toEqual(before);
    }
    const to = device(2);
    to.setItem.mockImplementationOnce(k=>{to.map.set(k,"different tab");});
    expect(()=>previewBackup(text,to).apply()).toThrow("partial");
    expect([...to.map.values()]).toContain("different tab");
    expect(to.setItem).toHaveBeenCalledTimes(1);
  });

  it("distinguishes same-seed rescue files before replacing or rolling back either branch", async()=>{
    const pending=dispatch(openStay(1,"repair"),{type:"pull"});
    const local=dispatch(pending,{type:"collect",action:"keep"});
    const file=dispatch(pending,{type:"collect",action:2});
    expect(local.book.revision).toBe(file.book.revision);
    const to=device();
    to.map.set(CHIME_SAVE,JSON.stringify(local.book));
    vi.stubGlobal("localStorage",to);
    const previous=makeBackup(to),rescue=makeRescueBackup(file).text;
    const select=(text:string)=>fireEvent.change(screen.getByLabelText("选择第十三声备份"),
      {target:{files:[{size:text.length,text:async()=>text}]}});
    render(<ChimeBackup english={false} onRestored={vi.fn()}/>);
    select(rescue);
    expect(await screen.findByText(/本机：标准房/)).toHaveTextContent(/维修间.*房账 15.*原盘.*有齿/);
    expect(screen.getByText(/备份：标准房/)).toHaveTextContent(/维修间.*房账 21.*拨第3轮.*已用齿/);
    const selectStay=()=>{
      const check=screen.getByRole("checkbox",{name:"入住与房卡"});
      expect(check).not.toBeChecked();
      fireEvent.click(check);
      expect(screen.getByRole("button",{name:"确认恢复 · 1"})).toBeDisabled();
      fireEvent.click(screen.getByText("手动复制副本"));
      fireEvent.focus(screen.getByLabelText("本机副本"));
      fireEvent.click(screen.getByRole("checkbox",{name:"我已另存本机副本"}));
    };
    selectStay();
    expect(to.setItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"确认恢复 · 1"}));
    expect(restore(to.getItem(CHIME_SAVE)!)).toEqual(file);
    expect(makeBackup(to)).toBe(rescue);
    select(previous);
    expect(await screen.findByText(/备份：标准房/)).toHaveTextContent(/房账 15.*有齿/);
    selectStay();
    fireEvent.click(screen.getByRole("button",{name:"确认恢复 · 1"}));
    expect(makeBackup(to)).toBe(previous);
    select(makeRescueBackup(pending).text);
    expect(await screen.findByText(/备份：标准房/)).toHaveTextContent(/房账 0.*第 1 转待收/);
    expect(makeBackup(to)).toBe(previous);
  });

  it("requires explicit confirmation, and cancel leaves all progress untouched", async () => {
    const to = device(), callback = vi.fn(), text = makeBackup(device(1));
    vi.stubGlobal("localStorage", to);
    render(<ChimeBackup english onRestored={callback}/>);
    const choose = () => fireEvent.change(screen.getByLabelText("Choose Chime backup"),
      {target:{files:[{size:text.length,text:async()=>text}]}});
    choose();
    fireEvent.click(await screen.findByRole("button",{name:"Cancel"}));
    expect(to.setItem).not.toHaveBeenCalled();
    expect(callback).not.toHaveBeenCalled();
    choose();
    fireEvent.click(await screen.findByRole("button",{name:"Confirm restore · 3"}));
    expect(callback).toHaveBeenCalledTimes(1);
    expect(makeBackup(to)).toBe(text);
  });
});
