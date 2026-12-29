import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import ChimeScreen from "@/chime/ChimeScreen";
import {CHIME_SAVE,dispatch,openStay,readSession,type Session} from "@/chime/journal";
import type {Command} from "@/chime/campaign";
import {getLanguage,setLanguage} from "@/i18n/language";
import {play,k,pass} from "./royal-route";

vi.mock("@/presentation/audio",()=>({playSfx:vi.fn(),unlockAudio:vi.fn()}));
const lang=getLanguage();
const store=new Map<string,string>();
const write=vi.fn((k:string,v:string)=>{store.set(k,v)});
const writes=()=>write.mock.calls.filter(([key])=>key===CHIME_SAVE).length;
const round=[{type:"pull"},{type:"collect",action:"keep",again:true},
  {type:"collect",action:"keep",again:true},{type:"collect",action:"keep"}] as const;
function build(seed:number,part:"pastry"|null=null){
  const commands:Command[]=[...round,{type:"install",part},...round];
  return commands.reduce<Session>((s,c)=>dispatch(s,c),openStay(seed,"kitchen"));
}
function mount(s:Session){
  store.set(CHIME_SAVE,JSON.stringify(s.book));
  return render(<ChimeScreen seed={null} onHome={vi.fn()}/>);
}
const press=(name:string|RegExp)=>{
  const dialog=screen.queryByRole("dialog");
  fireEvent.click((dialog?within(dialog):screen).getByRole("button",{name}));
};
beforeEach(()=>{
  setLanguage("zh",false);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>store.get(k)??null,setItem:write});
  vi.stubGlobal("scrollTo",vi.fn());
});
afterEach(()=>{
  cleanup();vi.unstubAllGlobals();vi.clearAllMocks();store.clear();setLanguage(lang,false);
});

it("explains a lower target on the same recorded ticket without changing the original",()=>{
  const s=play(openStay(3,"kitchen",4),k,k,k,pass,k,k,k,pass,k,k,{type:"record",index:7},k);
  mount(s);
  press(/澪的复写纸/);
  press(/第 8 盘，原盘/);
  press("↑ 拨中");
  expect(screen.getByRole("status")).toHaveTextContent(/试算 1008.*能付清.*录音 #8 · 258 → #8 · 114/);
  press("还原");
  expect(screen.getByRole("status")).not.toHaveTextContent("→ #8");
  expect(readSession()).toEqual(s);
  expect(writes()).toBe(0);
});

it("lets the guest discover a delayed vat, inspect its cause and cancel a real rebooking",()=>{
  const start=build(477);
  mount(start);
  press(/澪的复写纸/);
  expect(screen.getByRole("status")).toHaveTextContent("差 26");
  press("↑ 拨右");
  expect(screen.getByRole("status")).toHaveTextContent(/实账 6.*试算 35.*能付清/);
  press("第 5 盘，原盘，实收 6 分，试算 26 分");
  expect(screen.getByText(/#5 · 开桶/)).toBeVisible();
  expect(screen.getByRole("dialog")).not.toHaveTextContent("点那张看看");
  press("还原");press("提示");
  expect(screen.getByRole("status")).toHaveTextContent("试算 6");
  press("看示例");
  expect(screen.getByRole("status")).toHaveTextContent("试算 35");
  press("保安室");
  press(/改签选这枚/);
  expect(screen.getByRole("dialog")).toHaveTextContent("改签 · 保安室");
  press("回去接着试");press("合上复写纸");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(readSession()).toEqual(start);
  expect(writes()).toBe(0);
});

it("saves the chosen core and the rebooking as one revision-guarded write without the simulated win",()=>{
  const start=build(79);
  mount(start);
  press(/澪的复写纸/);press("提示");press("看示例");
  expect(screen.getByRole("status")).toHaveTextContent("试算 45");
  expect(screen.getByRole("button",{name:/第 4 盘，原盘/})).toHaveAccessibleDescription("钟声 1/2");
  expect(screen.getByRole("button",{name:/第 5 盘，原盘/})).toHaveAccessibleDescription("钟声 2/2");
  expect(screen.getByRole("button",{name:/第 6 盘，敲钟/})).toHaveAccessibleDescription("钟声 0/2");
  press(/改签选这枚/);
  expect(writes()).toBe(0);
  const confirm=screen.getByRole("button",{name:"确认改签"});
  fireEvent.click(confirm);fireEvent.click(confirm);
  expect(writes()).toBe(1);
  const saved=readSession()!;
  expect(saved.stay).toMatchObject({machine:{core:"chapel"},retry:0,spins:[],phase:"rest"});
  expect(saved.book.commands.slice(-2)).toEqual([{type:"retry"},{type:"core",core:"chapel"}]);
  cleanup();mount(saved);
  expect(screen.queryByRole("button",{name:/澪的复写纸/})).toBeNull();
  expect(screen.getByText("保持原样，继续")).toBeVisible();
});

it("calls out a missing fitting and takes the new-stay path after checkout without charging a retry",()=>{
  setLanguage("en",false);
  const start=dispatch(build(40,"pastry"),{type:"leave"});
  mount(start);press(/Mio’s desk/);press("Repair");
  const desk=screen.getByRole("dialog");
  expect(desk).toHaveTextContent("Skipped: Clockwork tart");
  expect(desk.textContent).not.toMatch(/\p{Script=Han}/u);
  press(/Next stay/);
  expect(screen.getByRole("dialog")).toHaveTextContent("Next core: Repair");
  press("Close");
  expect(readSession()).toEqual(start);
  expect(writes()).toBe(0);
});

it("offers a comparison, not a solution on a genuinely short bill",()=>{
  mount(build(75));
  press(/换芯挪齿也没法过/);press("看对照");
  expect(screen.getByRole("status")).toHaveTextContent(/试算 21.*差 11/);
  expect(screen.queryByRole("button",{name:"看示例"})).toBeNull();
  expect(writes()).toBe(0);
});

it("lets a guest try a different core and back out without losing the failed bill or their fitting",()=>{
  const start=build(40,"pastry");
  mount(start);
  press(/改签 · 回到/);
  press("维修间");
  const slip=screen.getByRole("dialog");
  expect(slip).toHaveTextContent("交回：发条点心");
  expect(slip).toHaveTextContent("焊点 0/2");
  press("先不改签");
  expect(readSession()).toEqual(start);
  expect(writes()).toBe(0);
  press(/改签 · 回到/);
  expect(screen.getByRole("dialog")).toHaveTextContent("改签 · 深夜厨房");
});

it("lets the player find a double line, move a notch and ring, but only commits an actual fitting",()=>{
  mount(build(79));
  press(/改签 · 回到/);press("小教堂");press("确认改签");
  const fresh=readSession()!;
  expect(writes()).toBe(1);
  press(/谢幕灯\s*用齿可触发/);
  press("↑ 拨右");
  const counter=screen.getByRole("region",{name:"改签旧票试装"});
  expect(counter).toHaveTextContent("15 → 21 (+6)");
  expect(counter).toHaveTextContent("同转多线 +6");
  press(/^#2 · 原盘/);press("↑ 拨右");
  expect(counter).toHaveTextContent("18 → 24 (+6)");
  press(/^#3 · 原盘/);press("敲钟");
  expect(counter).toHaveTextContent("用齿敲钟 +45");
  expect(counter).toHaveTextContent("45 → 45 (0)");
  expect(readSession()).toEqual(fresh);
  expect(writes()).toBe(1);
  press("装上并继续 · 谢幕灯");
  expect(writes()).toBe(2);
  expect(readSession()!.stay).toMatchObject({spins:[],phase:"ready",gear:true,machine:{core:"chapel",omen:0,parts:["curtain"]}});
});
