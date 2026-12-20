import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { App } from "@/app/App";
import { CHIME_SAVE, readSession } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";

it("keeps an unplayed link just for Chime; the first pull consumes it and a pending ticket wins on return",async()=>{
  const url=location.href;
  const lang=getLanguage();
  history.replaceState({},"","/midnight-lucky-hotel/?mode=chime&seed=0&lang=zh");
  setLanguage("zh",false);
  localStorage.setItem("midnight-lucky-hotel.reduce-flash","1");
  vi.stubGlobal("scrollTo",vi.fn());
  const button=(name:string|RegExp)=>screen.findByRole("button",{name},{timeout:4000});
  const desk=async()=>{
    fireEvent.click(await button("‹ 前台"));
    const entry=await button(/第十三声/);
    expect(location.search).toBe("?lang=zh");
    expect(screen.getByLabelText("游戏种子")).toHaveValue("");
    fireEvent.click(entry);
    await button(/标准房 回合/);
  };
  try{
    render(<App/>);
    await desk();
    expect(new URL(location.href).searchParams.get("seed")).toBe("0");
    expect(localStorage.getItem(CHIME_SAVE)).toBeNull();
    fireEvent.click(await button("拉动一转"));
    await button("收下 · 再拉");
    const pending=readSession()!;
    expect(pending.stay).toMatchObject({seed:0,phase:"choose",spins:[]});
    await desk();
    await button("收下 · 再拉");
    expect(new URL(location.href).searchParams.has("seed")).toBe(false);
    expect(readSession()).toEqual(pending);
  }finally{
    cleanup();
    vi.unstubAllGlobals();
    localStorage.removeItem(CHIME_SAVE);
    localStorage.removeItem("midnight-lucky-hotel.reduce-flash");
    history.replaceState({},"",url);
    setLanguage(lang,false);
  }
},12000);
