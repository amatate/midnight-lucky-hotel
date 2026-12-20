/** @jsxImportSource react */
import { lazy, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "@/app/App";
import { ChimeBoundary } from "@/chime/ChimeBoundary";

const mode = vi.hoisted(()=>({broken:true}));
vi.mock("@/chime/ChimeScreen",()=>({default:()=>{
  if (mode.broken) throw new Error("Chunk unavailable");
  return <div>Cabinet</div>;
}}));
vi.mock("@/chime/backup/ChimeBackup",()=>{ throw new Error("Transfer chunk unavailable"); });

const initialURL=location.href;
afterEach(()=>{
  cleanup();
  history.replaceState(null,"",initialURL);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  mode.broken=true;
});

it("allows leaving a stalled initial load without waiting for the module",()=>{
  const Stall=lazy(()=>new Promise<never>(()=>{}));
  const back=vi.fn();
  render(<ChimeBoundary english onBack={back}><Stall/></ChimeBoundary>);
  expect(screen.getByRole("status")).toHaveTextContent("Connecting");
  fireEvent.click(screen.getByRole("button",{name:"Back to reception"}));
  expect(back).toHaveBeenCalledOnce();
});

it("keeps the cabinet mounted on a rejected nested import and never navigates on its own",async()=>{
  vi.spyOn(console,"error").mockImplementation(()=>{});
  vi.spyOn(navigator,"onLine","get").mockReturnValue(false);
  const Missing=lazy(()=>Promise.reject(new Error("private chunk URL")));
  const home=vi.fn();
  function Cabinet(){
    const [dialog,setDialog]=useState(false);
    const [notch,setNotch]=useState(0);
    return <>
      <button onClick={()=>{setNotch(1);setDialog(true);}}>Preview {notch}</button>
      {dialog&&<ChimeBoundary english onBack={()=>setDialog(false)}><Missing/></ChimeBoundary>}
    </>;
  }
  render(<ChimeBoundary english onBack={home}><Cabinet/></ChimeBoundary>);
  await act(async()=>{fireEvent.click(screen.getByText("Preview 0"));});
  const message=screen.getByRole("alert");
  expect(message).toHaveTextContent("offline");
  expect(message).toHaveTextContent("unsaved");
  expect(message).not.toHaveTextContent("private chunk URL");
  fireEvent.click(screen.getByRole("button",{name:"Go back"}));
  expect(screen.getByText("Preview 1")).toBeVisible();
  expect(home).not.toHaveBeenCalled();
});

function isolateApp() {
  vi.spyOn(console,"error").mockImplementation(()=>{});
  vi.stubGlobal("scrollTo",vi.fn());
  const data=new Map<string,string>();
  vi.stubGlobal("localStorage",{
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>{data.set(key,value);}
  });
}

it("takes a failed direct Chime visit back to reception and can open a new visit",async()=>{
  isolateApp();
  history.replaceState(null,"","/midnight-lucky-hotel/?mode=chime&lang=zh");
  await act(async()=>{render(<App/>);});
  expect(screen.getByRole("alert")).toHaveTextContent("未保存");
  expect(location.search).toContain("mode=chime");
  fireEvent.click(screen.getByRole("button",{name:"返回前台"}));
  expect(location.pathname).toBe("/midnight-lucky-hotel/");
  expect(location.search).toBe("?lang=zh");
  mode.broken=false;
  await act(async()=>{fireEvent.click(screen.getByRole("button",{name:/第十三声/}));});
  expect(screen.getByText("Cabinet")).toBeVisible();
});

it("keeps original saves accessible when the optional Chime backup fails, then returns to reception",async()=>{
  isolateApp();
  render(<App/>);
  await act(async()=>{fireEvent.click(screen.getByRole("button",{name:"历史与存档"}));});
  expect(screen.getByRole("alert")).toHaveTextContent("这一页没能打开");
  expect(screen.getByLabelText("导入复盘包")).toBeEnabled();
  fireEvent.click(screen.getByRole("button",{name:"返回前台"}));
  expect(screen.getByRole("button",{name:/第十三声/})).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});
