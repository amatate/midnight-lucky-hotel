import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { downloadText } from "@/app/download-text";
import { RescueStay } from "@/chime/backup/RescueStay";
import { makeRescueBackup, previewBackup } from "@/chime/backup/backup";
import { CHIME_SAVE, dispatch, openStay, restore } from "@/chime/journal";
import { STORAGE_LAB } from "@/chime/lab/recipes";
import { CHIME_STORY_KEY } from "@/chime/story/journal";

vi.mock("@/app/download-text",()=>({downloadText:vi.fn()}));
afterEach(()=>{ cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

const session=dispatch(openStay(341,"security"),{type:"pull"});
const story=JSON.stringify({version:1,step:1,completed:[],positions:{},bookmark:null,choices:{}});
const lab=JSON.stringify({version:1,recipes:[]});
const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
function renderPrompt(english=true) {
  const props={english,session,onCancel:vi.fn(),onRetry:vi.fn(),onDiscard:vi.fn()};
  render(<RescueStay {...props}/>);
  return props;
}

it("exports this tab’s unbanked ticket, not a competing stay, and never writes to storage",()=>{
  const other=JSON.stringify(openStay(9,"chapel").book);
  const data=new Map([[CHIME_SAVE,other],[CHIME_STORY_KEY,story],[STORAGE_LAB,lab]]);
  const store={getItem:vi.fn((key:string)=>data.get(key)??null),setItem:vi.fn(),removeItem:vi.fn()};
  vi.stubGlobal("localStorage",store);
  const props=renderPrompt();
  expect(screen.getByText("Local story · Included")).toBeVisible();
  expect(screen.getByText("Recipes · Included")).toBeVisible();
  click("Export this stay as JSON");
  expect(store.getItem).not.toHaveBeenCalledWith(CHIME_SAVE);
  expect(store.setItem).not.toHaveBeenCalled();
  expect(store.removeItem).not.toHaveBeenCalled();
  expect(props.onDiscard).not.toHaveBeenCalled();
  const text=vi.mocked(downloadText).mock.calls[0]![1];
  const restored=new Map<string,string>();
  previewBackup(text,{getItem:k=>restored.get(k)??null,setItem:(k,v)=>restored.set(k,v),
    removeItem:k=>restored.delete(k)}).apply();
  expect(restore(restored.get(CHIME_SAVE)!)).toEqual(session);
  expect(restored.get(CHIME_STORY_KEY)).toEqual(story);
  expect(restored.get(STORAGE_LAB)).toEqual(lab);
});

it("checks story and recipes independently, including missing, newer and denied records",()=>{
  const getItem=vi.fn((key:string):string|null=>key===CHIME_STORY_KEY?story:'{"version":9}');
  vi.stubGlobal("localStorage",{getItem});
  const a=makeRescueBackup(session);
  expect(a).toMatchObject({story:"included",lab:"invalid"});
  expect(JSON.parse(a.text)).toMatchObject({story:JSON.parse(story),lab:null});
  getItem.mockImplementation(key=>{if(key===STORAGE_LAB)return lab; throw Error("denied");});
  const b=makeRescueBackup(session);
  expect(b).toMatchObject({story:"denied",lab:"included"});
  expect(JSON.parse(b.text)).toMatchObject({story:null,lab:JSON.parse(lab)});
  getItem.mockReturnValue(null);
  expect(makeRescueBackup(session)).toMatchObject({story:"empty",lab:"empty"});
});

it("keeps a manually copyable JSON if both storage and download are blocked",()=>{
  vi.stubGlobal("localStorage",undefined);
  vi.mocked(downloadText).mockImplementationOnce(()=>{throw Error("blocked");});
  renderPrompt(false);
  expect(screen.getAllByText(/无法读取，已跳过/)).toHaveLength(2);
  click("导出这局 JSON");
  expect(screen.getByText(/未能下载/)).toBeVisible();
  fireEvent.click(screen.getByText(/手动复制 JSON/));
  const text=screen.getByRole<HTMLTextAreaElement>("textbox",{name:"这局的备份"});
  expect(text.readOnly).toBe(true);
  expect(JSON.parse(text.value)).toMatchObject({stay:session.book,story:null,lab:null});
});

it("calls only the requested handler and requires a second action to discard",()=>{
  vi.stubGlobal("localStorage",{getItem:()=>null});
  const props=renderPrompt();
  click("Discard unsaved progress…");
  click("Keep this stay");
  click("Retry save");
  click("Stay here");
  expect(props.onRetry).toHaveBeenCalledOnce();
  expect(props.onCancel).toHaveBeenCalledOnce();
  expect(props.onDiscard).not.toHaveBeenCalled();
  click("Discard unsaved progress…");
  click("Confirm discard");
  expect(props.onDiscard).toHaveBeenCalledOnce();
});
