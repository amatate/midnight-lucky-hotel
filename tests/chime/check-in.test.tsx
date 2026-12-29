import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {begin,type Entry} from "@/chime/campaign";
import {title,translateFor} from "@/chime/copy";
import {CheckIn} from "@/chime/duo/CheckIn";
import {chooseTake,openStay,playlist,rebookStay} from "@/chime/journal";
import {k,pass,pay,play} from "./royal-route";

afterEach(cleanup);
const actions=()=>({pick:vi.fn(),practice:vi.fn(),start:vi.fn()});

it.each([false,true])("previews each partner and keeps practice separate from a room tap (English %s)",english=>{
  const events=actions();
  const props={...events,song:[],stage:0,english};
  const view=render(<CheckIn {...props} core="kitchen"/>);
  const cast=within(screen.getByRole("group",{name:english?"Choose your next partner":"选择下次搭档"}));
  expect(cast.getAllByRole("button")).toHaveLength(4);
  for(const [core,name,hint] of [
    ["kitchen",/铃音|Suzu/,/樱桃或柠檬|Cherry or lemon/],
    ["security",/赤音|Akane/,/两份废料|two scraps/],
    ["repair",/莉卡|Rika/,/焊成百搭|weld a Wild/],
    ["chapel",/瑟蕾丝|Celeste/,/见 7|ring on a 7/]
  ] as const){
    fireEvent.click(cast.getByRole("button",{name}));
    expect(events.pick).toHaveBeenLastCalledWith(core);
    view.rerender(<CheckIn {...props} core={core}/>);
    expect(cast.getByRole("button",{pressed:true})).toHaveAccessibleName(name);
    expect(view.container).toHaveTextContent(hint);
    if(core==="repair")expect(view.container).toHaveTextContent(english?"Next core: Repair":"下次机芯：维修间");
  }
  expect(events.practice).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:english?/Next core: Chapel/:/下次机芯/}));
  expect(events.practice).toHaveBeenCalledOnce();
  expect(events.start).not.toHaveBeenCalled();
  expect(view.container).toHaveTextContent(english?/Keys and story stay/:/房卡和故事保留/);
  expect(view.container).not.toHaveTextContent(/Short stay|短住/);
  fireEvent.click(screen.getByRole("button",{name:english?/Start at Standard/:/从标准房开始/}));
  expect(events.start).toHaveBeenCalledExactlyOnceWith(0);
});

it("uses only the selected song, even when another print and this stay’s signatures disagree",()=>{
  const first=play(openStay(12,"repair"),2,k,k,pass,k,k,k,pay);
  const latest=play(rebookStay(first,1,"kitchen"),k,k,k,pass,k,k,k,{type:"pay",index:1});
  const snapshot=JSON.stringify(latest);
  const props={...actions(),english:false,stage:1,core:"chapel" as const};
  const view=render(<CheckIn {...props} song={playlist(latest.book)}/>);
  expect(view.container).toHaveTextContent("房卡乐队 1/4");
  expect(screen.getByRole("button",{name:/莉卡.*已入队/})).toHaveAttribute("aria-pressed","false");
  expect(screen.getByRole("button",{name:/铃音.*待加入/})).toBeEnabled();
  expect(screen.getByRole("button",{name:/瑟蕾丝.*待加入/})).toHaveAttribute("aria-pressed","true");
  view.rerender(<CheckIn {...props} song={playlist(chooseTake(latest,0,false).book)}/>);
  expect(screen.getByRole("button",{name:/莉卡.*待加入/})).toBeEnabled();
  expect(screen.getByRole("button",{name:/铃音.*已入队/})).toBeEnabled();
  expect(JSON.stringify(latest)).toBe(snapshot);
});

it.each([false,true])("shows only unlocked entries, room counts and their actual presets (English %s)",english=>{
  const props={...actions(),song:[],english,core:"security" as const};
  const view=render(<CheckIn {...props} stage={1}/>);
  const t=translateFor(english);
  const group=within(screen.getByRole("group",{name:/选择起点|Choose a room/}));
  for(const stage of [1,2,3,4,7]){
    view.rerender(<CheckIn {...props} stage={stage}/>);
    expect(group.getAllByRole("button")).toHaveLength(stage<2?1:stage<4?2:3);
  }
  expect(view.container).toHaveTextContent(english?/not your old parts/:/不继承旧配件/);
  const entries:Entry[]=[0,2,4];
  for(const [i,button] of group.getAllByRole("button").entries()){
    const entry=entries[i]!;
    expect(button).toHaveTextContent((7-entry)+t(" 间"," rooms"));
    for(const part of begin(42,props.core,entry).machine.parts)expect(button).toHaveTextContent(title(t,part));
    fireEvent.click(button);
    expect(props.start).toHaveBeenLastCalledWith(entry);
  }
  if(english)expect(view.container.textContent).not.toMatch(/\p{Script=Han}/u);
});
