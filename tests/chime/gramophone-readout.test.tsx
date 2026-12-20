import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import { CHIME_SAVE, dispatch, openStay, readSession } from "@/chime/journal";
import { getLanguage, setLanguage } from "@/i18n/language";
import { begin, met, preview, projectTicket, step, type Stay } from "@/chime/campaign";
import { translateFor } from "@/chime/copy";
import { MissionPlate } from "@/chime/feedback/MissionPlate";
import { gramophoneReadout, taskHint } from "@/chime/feedback/mission";

const zh=translateFor(false), en=translateFor(true);
const enter=(seed:number)=>begin(seed,"kitchen",4);
const draw=(s:Stay)=>step(s.phase==="rest"?step(s,{type:"install",part:null}):s,{type:"pull"});
const bank=(s:Stay)=>step(s,{type:"collect",action:"keep"});
const record=(s:Stay)=>step(s,{type:"record",index:s.spins.length-1});
const show=(s:Stay)=>projectTicket(s,"keep",preview(s,"keep"));
function through(s:Stay,ordinal:number) {
  for(let i=s.spins.length;i<ordinal;i++)s=bank(draw(s));
  return s;
}
const language=getLanguage();
afterEach(()=>{cleanup();vi.unstubAllGlobals();setLanguage(language,false);});

describe("Gramophone · the two takes",()=>{
  it.each(["zh","en"] as const)("marks just the recording and first reply in the picker and reverse ledger (%s)",lang=>{
    let session=openStay(838,"kitchen",4);
    for(let i=1;i<=9;i++){
      if(session.stay.phase==="rest")session=dispatch(session,{type:"install",part:null});
      session=dispatch(dispatch(session,{type:"pull"}),{type:"collect",action:"keep"});
      if(i===2)session=dispatch(session,{type:"record",index:1});
    }
    const data=new Map([[CHIME_SAVE,JSON.stringify(session.book)]]);
    vi.stubGlobal("localStorage",{getItem:(key:string)=>data.get(key)??null,
      setItem:(key:string,value:string)=>data.set(key,value)});
    vi.stubGlobal("scrollTo",vi.fn());
    setLanguage(lang,false);
    const t=translateFor(lang==="en");
    const {baseElement}=render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
    const picks=baseElement.querySelectorAll(".c-ticket-picker button");
    expect(picks).toHaveLength(9);
    expect(picks[8]).toHaveAttribute("aria-pressed","true");
    expect(picks[1]).toHaveTextContent(t("录音","Recorded"));
    expect(picks[3]).toHaveTextContent(t("首次追上","First match"));
    expect(baseElement.querySelectorAll(".c-ticket-picker [data-take]")).toHaveLength(2);
    fireEvent.click(picks[3]!);
    expect(baseElement.querySelector(".cl-stamp [data-take]")).toHaveTextContent(t("首次追上","First match"));
    fireEvent.click(screen.getByRole("button",{name:/逐盘查账|All slips/}));
    const slips=baseElement.querySelectorAll<HTMLElement>(".ck-history");
    expect(slips).toHaveLength(9);
    expect(slips[7]).toHaveTextContent(t("录音","Recorded"));
    expect(slips[5]).toHaveTextContent(t("首次追上","First match"));
    expect(baseElement.querySelectorAll(".ck-history [data-take]")).toHaveLength(2);
    for(const slip of slips){
      const only=within(slip).getByRole("button");
      expect(only).toHaveAccessibleName(/换芯重演|Remix/);
    }
    expect(readSession()?.stay).toEqual(session.stay);
  });

  it("distinguishes a candidate from a recorded take and hides moving reels until a preview arrives",()=>{
    const second=draw(through(enter(838),1));
    const plate=(s:Stay,next=s)=><button><MissionPlate s={s} next={next} t={zh}/></button>;
    const view=render(plate(second));
    const read=()=>screen.getByRole("button");
    expect(read()).toHaveTextContent("单盘录音 ≥60");
    expect(read()).toHaveAccessibleName(/最迟在第 8 盘录下至少 60 分/);
    expect(read()).not.toHaveAccessibleName(/204/);
    expect(taskHint(second,second,zh)).toBeNull();
    view.rerender(plate(second,show(second)));
    expect(read()).toHaveTextContent("待收 #2 · 204");
    expect(read()).toHaveAccessibleName(/尚未录下/);
    const accepted=bank(second);
    view.rerender(plate(accepted));
    expect(read()).toHaveTextContent("可录 #2 · 204");
    const recorded=record(accepted);
    view.rerender(plate(recorded));
    expect(read()).toHaveTextContent("录音 #2 · 204");
    expect(read()).toHaveTextContent("再赢 ≥204");
    expect(view.container.querySelector("[data-complete]")).toBeNull();
    expect(gramophoneReadout(recorded).reply).toBeUndefined();
  });

  it("keeps the first match on the sleeve after a miss and a larger win",()=>{
    const fourth=draw(through(record(through(enter(838),2)),3));
    const view=render(<MissionPlate s={fourth} t={en}/>);
    const reading=()=>screen.getByRole("img");
    expect(reading()).not.toHaveAccessibleName(/234/);
    expect(reading()).not.toHaveTextContent("234");
    const projected=show(fourth);
    view.rerender(<MissionPlate s={fourth} next={projected} t={en}/>);
    expect(reading()).toHaveTextContent("Bank #4 · 234");
    expect(reading()).toHaveAccessibleName(/Preview, bank to match: spin 4, 234/);
    expect(reading()).not.toHaveAttribute("data-complete");
    expect(taskHint(fourth,projected,en)).toContain("Bank to match #2");
    for(const count of [4,5,9]){
      const landed=through(bank(fourth),count);
      expect(met(landed)).toBe(true);
      view.rerender(<MissionPlate s={landed} t={en}/>);
      expect(reading()).toHaveAttribute("data-complete","true");
      expect(reading()).toHaveAccessibleName("Recorded spin 2, 204 points. Matched by spin 4, 234 points");
      expect(reading()).not.toHaveTextContent("342");
    }
  });

  it("lowers the needle only on an explicit replacement and accepts an exact later tie",()=>{
    const third=draw(record(through(enter(2),2)));
    expect(taskHint(third,show(third),zh)).toContain("可改录为 156");
    const rest=bank(third);
    expect(gramophoneReadout(rest).target).toBe(360);
    const lower=record(rest);
    expect(gramophoneReadout(lower).target).toBe(156);
    const fifth=record(through(lower,5));
    expect(gramophoneReadout(fifth).target).toBe(96);
    const tie=through(fifth,7);
    expect(gramophoneReadout(tie).reply).toMatchObject({ordinal:7,payout:96});
    expect(met(tie)).toBe(true);
  });

  it("allows recording on #8, never #9, and does not confuse matching with paying the fee",()=>{
    const eighth=draw(through(enter(4),7));
    expect(taskHint(eighth,show(eighth),zh)).toContain("末盘再追");
    const lastChance=bank(eighth);
    const view=render(<MissionPlate s={lastChance} t={en}/>);
    expect(screen.getByRole("img")).toHaveAccessibleName(/Last chance/);
    const final=draw(record(lastChance));
    expect(taskHint(final,show(final),en)).toBe("Final spin · short 18");
    const short=draw(record(through(enter(6),8)));
    expect(taskHint(short,show(short),zh)).toContain("房费差 228");
    const missed=draw(through(enter(287),8));
    const result=show(missed);
    expect(result.spins[8]!.payout).toBe(96);
    view.rerender(<MissionPlate s={missed} next={result} t={zh}/>);
    expect(screen.getByRole("img")).toHaveAccessibleName(/最后一盘不能录音/);
    expect(taskHint(missed,result,en)).toBe("Too late to record");
    expect(gramophoneReadout(result).candidate).toBeUndefined();
  });
});
