/** @jsxImportSource react */
import { EchoAfterword, EchoInvitation } from "./keepsakes/EchoPanel";
import { answers, callBelow, echoHint, pairs } from "./keepsakes/echo";
import { ChimeBoundary } from "./ChimeBoundary";
import { EncoreInvitation, EncoreRoom } from "./lesson/EncoreRoom";
import { gardenReview } from "./feedback/garden-review";
import { recommend } from "./lesson/encore-pick";
import { fieldNote } from "./lesson/encore-follow";
import { GardenDesk } from "./lesson/GardenDesk";
import { WeldSlip, WeldFootnote } from "./feedback/WeldSlip";
import { bellFeed, seams, weldLine, weldObjective } from "./feedback/weld";
import { weldBook } from "./feedback/weld-trace";
import { carry } from "./feedback/carry";
import { firstPull } from "./lesson/encore-lines";
import { carbon } from "./lesson/carbon";
import { CarbonDesk, CarbonStub } from "./lesson/CarbonDesk";
import { Reprise } from "./lesson/Reprise";
import { Departure } from "./keepsakes/Departure";
import { checkout } from "./keepsakes/checkout";
import { ClockChallenge } from "./lesson/ClockChallenge";
import { TwinChallenge } from "./lesson/TwinChallenge";
import { WeldChallenge } from "./lesson/WeldChallenge";
import { lazy, useCallback, useMemo, useEffect, useRef, useState } from "react";
import { KeyAlbum, EmbossedKey } from "./keepsakes/KeyAlbum";
import { LanguageSelector } from "@/app/components/LanguageSelector";
import { HelpWindow } from "@/app/components/HelpWindow";
import { AudioSettings } from "@/app/components/AudioSettings";
import { symbolLabels } from "@/app/labels";
import { PullLever } from "@/app/components/PullLever";
import { RescueStay } from "./backup/RescueStay";
import { RoomBackdrop, RoomCrown } from "@/app/components/CabinetArtwork";
import { PrizeFlight } from "./feedback/PrizeFlight";
import { CashRail, Tally } from "./feedback/CashRail";
import { cashBeats, chimes, MOTOR_LEAD_MS } from "./feedback/cash-beats";
import { freshHotelSeed, openingDisplay } from "@/app/hotel-opening";
import type { ReelIndex, RoomTier } from "@/core/types";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { useLanguage } from "@/i18n/language";
import { canRing, earlyExit, missingChance, lampActive, met, pair, preview, projectTicket, roomAt, ROOMS, total, type Command, type Entry } from "./campaign";
import { fittingCue } from "./feedback/FirstFitting";
import { MissionPlate } from "./feedback/MissionPlate";
import { breaksPair, caution, vineHint } from "./feedback/decision";
import { GlassMatch } from "./lesson/GlassMatch";
import { MatchLink } from "./feedback/MatchBoard";
import { MatchCrown } from "./feedback/MatchCrown";
import { rivalSlips } from "./feedback/rival";
import { matchHint, losesGoal, result } from "./feedback/match";
import { WindowStreet } from "./keepsakes/WindowStreet";
import { cityHint, cityView, losesAddress } from "./feedback/panorama";
import { taskHint } from "./feedback/mission";
import { Clockwork } from "./feedback/Clockwork";
import { usePrizeSound } from "./feedback/usePrizeSound";
import { receiptLine, tartCue } from "./feedback/status";
import { useDrumBudget } from "./feedback/motion-budget";
import { scheduleReveal } from "./feedback/reveal";
import { ChimeDrums } from "./ChimeDrums";
import { gridAt } from "./score";
import { Bill, BreakRoom, Facts, RecordKey, TaskSettings, Workshop, icon } from "./Panels";
import { Host } from "./story/Host";
import { Handover } from "./story/Handover";
import { title, translateFor } from "./copy";
import { chooseTake, concertOf, cutOf, dispatch, openStay, playlist, readSession, saveSession, type Session } from "./journal";
import type { Action, Core } from "./types";
import { chimeStoryProgress } from "./story/journal";
import "./chime.css";

const MachineLab=lazy(()=>import("./lab/MachineLab").then(m=>({default:m.MachineLab})));
const ChimeStory=lazy(()=>import("./story/ChimeStory").then(m=>({default:m.ChimeStory})));
type Page="carbon"|"glass"|"exhibition"|"encore"|"menu"|"ledger"|"machine"|"guide"|"cards"|"story"|"royal"|"finale"|"shortfall"|"new"|"rescue"|"lesson"|"twins"|"clock"|"reprise"|"nextCore"|"needle";
const names:Record<Page,[string,string]>={
  carbon:["澪的复写纸","Mio’s carbon copy"],
  glass:["赤音的练习单","Akane’s scorebook"],
  exhibition:["少拿十分也能赢","Win with ten less"],
  encore:["三盘一齿","One notch, three spins"],
  needle:["最后一次录音机会","Last chance to record"],
  reprise:["换芯重演","Remix this spin"],
  nextCore:["下次入住的机芯","Core for next stay"],
  clock:["一齿之差","One notch apart"],
  twins:["最后一张券","The last ticket"],
  lesson:["消失的 30 分","The missing 30"],
  rescue:["先带走这局","Keep this stay"],
  menu:["夜班服务","Night service"],ledger:["本房小票","Room ledger"],machine:["改装台","Workbench"],
  guide:["入住便笺","How to play"],cards:["留声房卡","Singing keys"],story:["午夜来信","Midnight letters"],
  shortfall:["这次委托已无法完成","This task is out of reach"],royal:["朝东的窗","East window"],finale:["第十三声","The thirteenth chime"],new:["重新入住","New check-in"]
};
function load(seed:number|null) {
  try {
    const previous=readSession();
    return {session:previous??openStay(seed??freshHotelSeed(),"kitchen"),previous,failed:false};
  }catch{return {session:openStay(seed??freshHotelSeed(),"kitchen"),previous:null,failed:true};}
}

export default function ChimeScreen({seed,onHome,onPreviewExit}:{seed:number|null;onHome:()=>void;onPreviewExit?:()=>void}){
  const english=useLanguage()==="en",t=translateFor(english);
  const [initial]=useState(()=>load(seed));
  const [session,setSession]=useState(initial.session);
  const current=useRef(session);
  const saved=useRef(initial.previous);
  const [failed,setFailed]=useState(initial.failed);
  const [page,setPage]=useState<Page|null>(null);
  const [nextCore,setNextCore]=useState<Core|null>(null);
  const [lab,setLab]=useState<false|"free"|"recipes">(false);
  const [remix,setRemix]=useState({index:0,fromLedger:false});
  const [choice,setChoice]=useState<Action>("keep");
  const [motion,setMotion]=useState<"spin"|"salute"|"follow"|"award"|null>(null);
  const [reduce,setReduce]=useState(()=>{
    try{return localStorage.getItem("midnight-lucky-hotel.reduce-flash")==="1"||!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches}catch{return false}
  });
  const s=session.stay,room=roomAt(s);
  const welds=useMemo(()=>weldBook(session),[session]);
  const inherited=useMemo(()=>carry(session),[session]);
  const atDesk=s.room===1&&s.phase==="ready"&&!s.spins.length&&!s.pending;
  const prizeSound=usePrizeSound();
  const rolling=motion==="spin"||motion==="follow",show=motion==="award";
  const salute=motion==="salute",banking=salute||show||motion==="follow";
  const active=s.phase==="ready"||s.phase==="choose"||show;
  const busy=motion!==null;
  const budget=useDrumBudget(rolling,reduce);
  useEffect(()=>{window.scrollTo?.({top:0,behavior:"instant"})},[active,s.room,lab,s.phase==="paid"]);
  const previous=s.spins.at(-1);
  const beats=useMemo(()=>banking&&previous?cashBeats(previous):[],[banking,previous]);
  const stage=Math.max(0,...session.book.collection.map(c=>c.room+1));
  const intermission=s.room===stage&&s.spins.length>=3;
  const roomStep=s.room*2+(s.cards.some(k=>k.room===s.room)?2:Number(s.spins.length>=3));
  const progress=chimeStoryProgress(stage,english,intermission,roomStep);
  const save=useCallback((next:Session)=>{
    let ok=true;
    try{saveSession(next,saved.current);saved.current=next;setFailed(false);}
    catch{ok=false;setFailed(true);}
    current.current=next;
    setSession(next);
    return ok;
  },[]);
  const home=()=>{
    if(failed)setPage("rescue");
    else if(seed!==null&&!saved.current&&onPreviewExit)onPreviewExit();
    else onHome();
  };
  useEffect(()=>{
    if(!failed)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true;};
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[failed]);
  const send=useCallback((command:Command)=>{
    if(current.current!==session)return;
    const next=dispatch(session,command);
    if(session===next)return;
    save(next);
    setChoice("keep");
    if(command.type==="pull"){
      unlockAudio();playSfx("spin");setMotion("spin");
    }else if(command.type==="collect"){
      // The ledger has already banked the slip and, if requested, drawn the
      // next ticket. Only the motor waits for the last note of a major win.
      const ticket=next.stay.spins.at(-1)!;
      prizeSound(ticket,ticket.before.core,room.bet,!!next.stay.pending);
      if(!next.stay.pending)setMotion("award");
      else if(!reduce&&chimes(ticket,room.bet))setMotion("salute");
      else {playSfx("spin");setMotion("follow");}
    }else if(command.type==="pay"){playSfx("room-clear");}
    else if(command.type==="next"){setPage("guide");playSfx("upgrade");}
    else if(command.type==="tune"||command.type==="install"||command.type==="retry"){playSfx("upgrade");}
    else playSfx("ui");
  },[session,save,reduce,room.bet,prizeSound]);
  useEffect(()=>{
    if(!motion)return;
    const ms=salute?MOTOR_LEAD_MS:rolling?(reduce?80:1420):reduce?100:previous&&chimes(previous,room.bet)?1150:620;
    return scheduleReveal(ms,rolling&&!reduce,resumed=>{
      if(salute&&!resumed){playSfx("spin");setMotion("follow");return;}
      setMotion(null);
      if((rolling||salute)&&s.pending&&!s.gear&&s.room!==4)send({type:"collect",action:"keep"});
    });
  },[motion,salute,rolling,send,reduce,s,previous,room.bet]);
  function restart(start:Entry){
    if(failed){setPage("rescue");return;}
    const next=openStay(freshHotelSeed(s.seed),nextCore??s.machine.core,start,session.book);
    save(next);setNextCore(null);setChoice("keep");setMotion(null);setPage(null);
  }
  const slips=useMemo(()=>rivalSlips(s),[s]);
  const race=s.room===3?result(s.spins,slips,s.contract,room.bet):null;
  const gardenSlip=useMemo(()=>gardenReview(s),[s]);
  const copy=useMemo(()=>carbon(session),[session]);
  const stub=copy?<CarbonStub review={copy} t={t} open={()=>setPage("carbon")}/>:null;
  const challenge=useMemo(()=>recommend(s),[s]);
  const roundNote=fieldNote(s,t);
  const canFit=!failed&&(s.phase==="rest"||s.phase==="ready"&&!s.spins.length);
  const canChoose=!!s.pending&&s.gear&&!busy&&!page;
  const moving=typeof choice==="number"?choice:null;
  const original=!busy&&s.pending?preview(s,"keep"):null;
  const shown=original?choice==="keep"?original:preview(s,choice):previous;
  // After a fitting the paper still shows the last stop. Its old wins must
  // never light a newly aimed vine or a newly installed part.
  const parked=!busy&&s.phase==="ready"&&!!previous&&s.spins.length%3===0;
  const projection=!busy&&s.pending&&shown&&"machine" in shown?projectTicket(s,choice,shown):s;
  const openSlip=projection!==s?projection.spins.at(-1):undefined;
  const faceSlip=rolling||parked?undefined:openSlip??previous;
  const pins=faceSlip?seams(faceSlip,openSlip?welds.live:welds.before.get(faceSlip)??[]):[];
  const weldTip=faceSlip?weldLine(faceSlip,pins,t):null;
  const bellTip=canChoose&&choice==="keep"&&([0,1,2] as const).some(i=>bellFeed(s,i))
    ?t("莉卡：拨进铃，试试焊颗星","Rika: Nudge in a bell to try a weld."):null;
  const city=s.room===2?cityView(s,projection):null;
  const goalTip=projection!==s?(s.room===2?cityHint(s,projection,original,t):s.room===3?matchHint(s,projection,t):taskHint(s,projection,t)):null;
  const combinedTip=openSlip&&(city?.fresh.length||s.room===1&&!met(s))?
    weldObjective(s,openSlip,pins,city,t):null;
  const display=rolling&&s.pending?gridAt(s.machine.reels,s.pending):shown?.grid??openingDisplay({initialSeed:s.seed^s.room,reels:s.machine.reels});
  const payout=shown?.payout??0;
  const effects=parked?[]:shown?.effects??[];
  const last=s.spins.length%3===2;
  const vine=salute&&previous?previous.lamp:lampActive(s)&&!met(s,1)?s.lamp:show&&previous&&pair(previous)?previous.lamp:null;
  const opening=s.room===0;
  const cue=opening&&canChoose&&choice==="keep"?last?t("本轮最后一盘 · 齿不累积","Last spin · Notch won’t carry"):
    !s.spins.length?t("莉卡：点一列试试，下方那颗会进来。","Rika: Tap a reel. The symbol below slides in."):
    t("点列试拨 · 不拨就留给下盘","Tap to try · Bank to save the notch"):null;
  const vineTip=!rolling&&vine&&original&&shown&&"machine" in shown? vineHint(s,original,shown,choice,t):null;
  const pick=(col:ReelIndex)=>{
    if(!canChoose)return;
    if(choice===col)send({type:"collect",action:col});
    else {setChoice(col);playSfx("lever");}
  };
  const swipe=(col:ReelIndex)=>{
    if(choice!==col&&(breaksPair(s,col)||losesGoal(s,col)||losesAddress(s,original,col)||caution(s,col,t))){pick(col);return;}
    send({type:"collect",action:col});
  };
  const locked=missingChance(s);
  const bankOnly=last||s.room===4||earlyExit(projection);
  const lastRecording=s.room===4&&s.phase==="ready"&&s.recording===null&&s.spins.length===room.tickets-1&&!!previous&&previous.payout>=room.bet;
  const pull=()=>{
    if(busy||page)return;
    if(lastRecording){setPage("needle");return;}
    if(s.phase==="ready")send({type:"pull"});
    else if(s.pending)send({type:"collect",action:choice,again:choice==="keep"&&!bankOnly});
  };
  const label=lastRecording?t("放下唱针","Set the needle"):!s.pending?t("拉动一转","Pull to spin"):choice==="chime"?t("敲钟","Ring bell"):
    choice!=="keep"?t("确认拨动","Nudge reel"):bankOnly?t("收下这一盘","Bank prize"):t("收下 · 再拉","Bank & spin");
  const noPay=!!previous&&!previous.payout;
  const cost=salute?t("下一张券已用 · 即将转动","Ticket used · Starting next spin"):busy?rolling?t("已用一张转券","1 ticket used"):noPay?t("房账不变","No points added"):t("已计入房账","Banked"):
    lastRecording?t("先决定要不要录音","Choose before spinning"):
    !s.pending?t("用一张转券","Uses one ticket"):
    choice!=="keep"?t("收下 "+payout+" 分 · 用掉一齿","Bank "+payout+" · Spend 1 notch"):
    !bankOnly?t("收下 "+payout+" 分 · 再用 1 张券","Bank "+payout+" · Use 1 more ticket"):
    t("收下 "+payout+" 分 · ","Bank "+payout+" · ")+(projection.phase==="rest"?t("去工房","Go to fitting"):
      projection.phase==="bill"?t("看房账","See bill"):t("不消耗新券","No new ticket"));
  const props={s,t,send};
  const royalPair=session.book.lastPair??(s.cards.some(c=>c.room===6)?s.royal:undefined);
  const selection={royalPair,post:session.book.post,duets:session.book.duets,onChoose:failed?undefined:(room:number,earlier:boolean)=>{
    if(session!==current.current||failed)return;
    const next=chooseTake(session,room,earlier);
    if(next!==session){
      if(save(next))playSfx("lever");else setPage("rescue");
    }
  }};
  const openStory=()=>setPage("story");
  const roomName=english?room.en:room.zh;
  const done=s.phase==="checkout"||s.phase==="paid"&&s.room===6;
  const song=playlist(session.book);
  const reading=page==="story"||page==="royal"||page==="finale";
  const cut=reading?cutOf(session):undefined;
  const below=callBelow(s);
  const hasReply=below&&s.spins.some(spin=>answers(below,spin));
  const mightReply=below&&!hasReply&&projection!==s&&answers(below,projection.spins.at(-1)!);
  const echoTip=mightReply?t("♪ 收下这盘就能接拍","♪ Bank for a duet"):null;
  const tart=rolling||salute?null:tartCue(s,t,projection);
  const refitted=s.phase==="ready"&&previous&&s.spins.length%3===0&&previous.before.core!==s.machine.core;
  const fitTip=!busy&&choice==="keep"&&!canRing(s)?fittingCue(s,projection,t):null;
  function stripText(){
    if(lastRecording)return t("最后一张，先录再追","Record before your last spin");
    if(banking&&previous){
      const balance=total(s);
      return previous.payout?t("房账 ","Room ")+(balance-previous.payout)+" → "+balance:receiptLine(previous.effects,t);
    }
    if(rolling)return t("等最后一声…","Listen…");
    const tip=combinedTip??vineTip??goalTip??(tart?.warning?tart.text:null)??weldTip??
      echoTip??tart?.text??fitTip??(refitted||atDesk?firstPull(s.machine,t):null)??bellTip;
    if(tip)return tip;
    if(choice!=="keep"||show)return receiptLine(effects,t);
    if(canChoose&&canRing(s))return t("钟满了，点敲钟预览","Bell ready · Tap Ring to preview");
    if(canChoose)return cue??t("点一列预览 · 上推直接拨","Tap to preview · swipe to nudge");
    if(!previous)return below?t("可选接拍 · ","Duet · ")+echoHint(below,t):t("下拉手柄，或点金键","Pull down or tap gold");
    return !s.gear&&s.room!==4?t("本轮余下的盘自动收下","Rest of round banks automatically"):t("每三转补一齿","One notch per round");
  }
  const gardenCard=song.find(card=>card.room===1)?.spin;
  const garden=s.room===1&&s.phase!=="paid"&&s.phase!=="checkout"
    ?s.spins.find(pair)??s.spins.find(x=>x.payout>0):gardenCard;
  const tag=garden?.effects.some(e=>e.source==="security"&&e.amount>0)?"scrap":
    garden?.effects.some(e=>(e.source==="kitchen"||e.source==="twins")&&e.amount>0)?"vat":
    garden?.action==="keep"&&garden.payout?"natural":"other";
  const readLabel=salute?t("本盘得分","This spin"):
    rolling?!previous?t("转动中","Spinning"):noPay?t("上盘得分","Last spin"):t("上转已收","Banked"):
    s.pending?choice==="keep"?t("原盘 · 待收","Pending"):t("预览","Preview"):
    parked?t("上轮末盘","Last spin"):!previous?t("展示盘","Display"):
    noPay?t("上盘得分","Last spin"):t("已到账","Banked");
  const leverStatus=salute?t("已收 "+payout+" 分","Banked "+payout):
    rolling?t("转动中","Spinning"):show&&noPay?t("本盘结束","Spin complete"):readLabel;
  const left=room.tickets-s.spins.length-Number(!!s.pending);
  const controls=<div className="c-nav">
    <button disabled={busy} onClick={home}>‹ {t("前台","Lobby")}</button>
    <button disabled={busy} onClick={()=>setPage("guide")}><b>{roomName}</b>{" "}
      <small>{t("回合 ","Round ")}{Math.min(Math.floor(Math.max(0,s.spins.length-Number(show))/3)+1,room.tickets/3)}/{room.tickets/3} · {left} {t("张券",left===1?"ticket":"tickets")}</small></button>
    <button disabled={busy} onClick={()=>setPage("menu")}>{t("菜单","Menu")} ☰</button>
  </div>;
  const more=page==="guide"&&<>
        {(race||atDesk)&&below&&s.phase!=="paid"&&s.phase!=="checkout"&&<details className="cm-duet">
          <summary>♪ {t("楼下房卡的接拍提示","Optional duet from downstairs")}</summary>
          <EchoInvitation s={s} english={english}/>
        </details>}
        <p>{t("每回合三张券、一齿。点列键看哪颗从底下进来，再点一次确认。也可以直接向上拨一列。留着不用，下一回合仍只有一齿。","Three tickets and one notch per round. Tap a reel to see the next symbol, tap again to commit, or swipe up. Unused notches expire.")}</p>
        <p>{t("三横两斜，每条线三个相同图案。星形百搭可替代。","Match three on any row or diagonal. Stars are wild.")}</p>
        <div className="c-paytable">{["cherry","lemon","bell","seven","wild"].map((sym,i)=><div key={sym}>{icon(sym)}{[.6,.9,1.5,3.5,5.5][i]! * room.bet}</div>)}</div>
        <p>{t("收满本房转券并完成委托，澪再收房费。结余放进旅费袋；每房最多用一张券的面额补差，或换一次强化。","Use all tickets and meet the task. Mio takes the room fee; the rest goes in your bag. Spend at most one ticket’s value per room to cover a shortfall or reroll one offer.")}</p>
        <button onClick={()=>setPage("machine")}>{t("改装台 · 换机芯","Workbench · Swap core")} ›</button>
      </>;
  if(lab)return <ChimeBoundary english={english} onBack={()=>setLab(false)}>
    <MachineLab lightweight={budget.lightweight} showRecipes={lab==="recipes"} machine={s.machine} english={english} reduce={reduce} onClose={()=>setLab(false)}/>
  </ChimeBoundary>;
  const replay=(index:number)=>{setRemix({index,fromLedger:page==="ledger"});setPage("reprise")};
  const remixTicket=s.spins[remix.index];
  const invitation=s.phase==="rest"?<EncoreInvitation s={s} t={t} answer={challenge} open={()=>setPage("encore")} fixed={()=>setPage("clock")}
    undo={core=>failed?setPage("rescue"):send({type:"core",core})}/>:null;
  const matchLink=race&&s.spins.length>=3&&s.spins.length%3===0&&!s.pending
    ? <MatchLink s={s} t={t} slips={slips} open={()=>setPage("glass")}/>:null;
  const labButton=<button onClick={()=>{setPage(null);setLab("free")}}>{t("自由试机 · 不耗券","Free play · No tickets")} ›</button>;
  return <div className="chime" data-light={budget.lightweight||undefined} data-core={s.machine.core} data-room={s.room} data-reduce={reduce||undefined}>
    {s.room>0&&<RoomBackdrop tier={s.room as RoomTier}/>}
    <div className={"c-frame"+(active?" c-live":"")}>
    {controls}
    {failed&&<div className="c-error" role="alert">{t("本局未保存，请勿刷新。","Not saved. Don’t refresh.")}<button disabled={busy} onClick={()=>setPage("rescue")}>{t("备份或重试","Back up or retry")} ›</button></div>}
    {active?<div className="c-cabinet" data-coin-cabinet="true">
      <div className="c-crown"><i/>{race?<MatchCrown guest={race.you} rival={race.she} steady={s.contract==="steady"} t={t}/>:city?<WindowStreet lit={city.lit} preview={city.fresh}/>:s.room>0?<RoomCrown tier={s.room as RoomTier}/>:<b>{t("第十三声","THIRTEENTH CHIME")}</b>}<i/></div>
      <button className="c-bill ct-panel" disabled={busy} onClick={()=>setPage("guide")}>
        <span><small>{t("房账 / 房费","Room / Fee")}　·　{t("券面 ","Value ")}{room.bet}</small>{" "}
          <b data-coin-destination="true">{total(s)} <em>/ {room.fee}</em></b></span>{" "}
        <MissionPlate s={s} next={projection} t={t}/>
        <progress aria-hidden="true" max={room.fee} value={Math.min(room.fee,total(s))}/>
      </button>
      <button className="c-score" disabled={busy} onClick={()=>setPage("ledger")}>
        <span>{readLabel}</span>{" "}<strong aria-live="polite">{banking&&previous?
          <Tally key={previous.ordinal} ticket={previous} beats={beats} reduce={reduce}/>:!shown?"—":<>
            {choice!=="keep"&&<em>{original?.payout} → </em>}
            {payout>0?"+":""}{payout}
          </>}</strong>{" "}<span className={hasReply?"ce-found":""}>{hasReply?"♪ ":""}{pins.length?<span className="ws-link">{t("焊星账本","Weld log")}</span>:t("账本","Ledger")} ›</span>
      </button>
      <div className="c-window" data-coin-source="true" data-chime={salute||undefined}>
        <ChimeDrums welds={pins} lightweight={budget.lightweight} grid={display} vine={vine} freshLines={city?.fresh} strips={s.machine.reels} spinning={rolling} reducedMotion={reduce}
          highlighted={rolling||parked?[]:shown?.lines??[]} preview={moving} spinId={s.spins.length+Number(!salute&&!!s.pending)}
          marked={rolling?[]:effects.filter(e=>e.source!=="base"&&e.source!=="lamp"&&e.source!=="recheck").flatMap(e=>e.cells??[])}
          onColumn={canChoose?pick:undefined} onSwipe={canChoose?swipe:undefined} english={english}/>
      </div>
      {banking&&previous?<CashRail ticket={previous} machine={s.machine} beats={beats} t={t}/>:<div className="c-keys">
        {([0,1,2] as const).map(i=>{
          const tape=s.machine.reels[i];
          const next=s.pending?tape[(s.pending[i]+3)%tape.length]:null;
          const feed=canChoose&&moving!==i&&bellFeed(s,i);
          const hint=canChoose&&next?(moving===i?t("用一齿收下这盘","Spend the notch to bank this spin"):
            t("试拨，底格进入","Preview only. Incoming: ")+symbolLabels(english)[next]):undefined;
          return <button key={i} data-bell={feed||undefined} aria-pressed={moving===i} aria-description={feed?t("试拨铃铛，可试焊","Nudge a bell to test a weld"):hint} disabled={!canChoose} onClick={()=>pick(i)}>
            {canChoose&&next&&icon(next)}{moving===i?t("确认","Apply"):canChoose?(english?["↑ L","↑ M","↑ R"]:["↑ 左","↑ 中","↑ 右"])[i]:["Ⅰ","Ⅱ","Ⅲ"][i]}
          </button>;
        })}
      </div>}
      <Clockwork machine={s.machine} tart={tart} before={previous?.before} preview={!busy&&s.pending&&shown&&"machine" in shown?shown.machine:undefined}
        hits={motion==="spin"?[]:effects}
        banking={banking} disabled={busy} t={t} onInspect={()=>setPage("machine")}/>
      <div className="c-strip">
        {choice!=="keep"?<button onClick={()=>setChoice("keep")}>× {t("复原","Cancel")}</button>:
          canRing(s)&&!busy?<button onClick={()=>setChoice("chime")}>{t("敲钟","Ring")} +{4.5*room.bet}</button>:
          <b>{s.gear?t("余一齿","1 notch"):t("齿已用","Spent")}</b>}
        {locked&&!busy?<button onClick={()=>setPage("shortfall")}>{locked==="steady"?t("凑不齐三次 · 查看选项","Too few spins · Options"):locked==="record"?t("来不及录音 · 查看选项","No time to record · Options"):t("无法补星 · 查看选项","Star out of reach · Options")}</button>:
        <span>{stripText()}</span>}
        {!busy&&!s.spins.length&&!s.pending&&s.room===0&&progress.pending&&<button onClick={openStory}>{t("✉ 来信","✉ Letter")}</button>}
        {!busy&&s.phase==="ready"&&<RecordKey {...props}/>}
      </div>
      <PullLever english={english} disabled={busy||!!page} onPull={pull} reducedMotion={reduce} buttonLabel={busy?leverStatus:label}
        statusLabel={leverStatus} costLabel={cost}/>
      <PrizeFlight ticket={previous} bet={room.bet} banking={banking} disabled={reduce||budget.lightweight||!!page}/>
    </div>:null}
    {!active&&<section key={s.phase+"-"+s.room} className="c-page" data-page={s.phase}>
      <Host inherited={inherited} s={s} english={english} t={t} letter={progress.label} onRead={openStory}
        heading={s.phase==="rest"?t("工房 · 试装","Fitting room"):s.phase==="bill"?t("这一晚的房账","Your bill"):s.phase==="paid"?t("房卡已烫印","Key embossed"):t("下次见，客人","Until next time")}/>
      {matchLink}
      {roundNote&&<button className="cex-reply" onClick={()=>setPage("ledger")}><span>{roundNote}</span><b>{t("查账","Slips")} ›</b></button>}
      {done&&<button onClick={()=>setPage("cards")}>{t("房卡合奏","Play the keys")} · {t("累计收藏 ","Collection ")}{session.book.collection.length}/7</button>}
      {s.phase==="rest"&&<>
        {!race&&!opening&&invitation}
        <BreakRoom key={s.machine.core} {...props} review={gardenSlip} onReplay={replay}>{race&&invitation}</BreakRoom>
        {opening&&invitation}
      </>}
      {s.phase==="bill"&&<Bill {...props} review={gardenSlip} onReplay={replay} english={english} active={!page} previousTake={song.find(c=>c.room===s.room)}>{stub}</Bill>}
      {s.phase==="paid"&&<>
        <EmbossedKey {...selection} below={below} card={s.cards.at(-1)!} english={english} active={!page}/>
        <Handover s={s} t={t}>
          {s.room<6?<button className="c-gold" onClick={()=>send({type:"next"})}>{t("上楼","Continue")} · {english?ROOMS[s.room+1]!.en:ROOMS[s.room+1]!.zh} ↑</button>:
            <><button className="c-gold" onClick={()=>setPage("royal")}>{t("推开套房门","Open the suite")}</button>
            <button onClick={()=>setPage("finale")}>{t("直接下楼听终曲","Hear the finale")}</button></>}
        </Handover>
      </>}
      {s.phase==="checkout"&&stage===7&&<button onClick={()=>setPage("finale")}>{t("听终曲","Hear the finale")} ›</button>}
      {s.phase==="checkout"&&stub}
      {s.phase==="checkout"&&<Departure s={s} t={t} onReplay={()=>replay(checkout(s).highlight!.ordinal-1)}
        onSave={()=>setLab("recipes")}/>}

      {!roundNote&&(s.phase==="bill"||s.phase==="checkout")&&s.spins.length>0&&<button onClick={()=>setPage("ledger")}>
        {t("逐盘查账 · 换芯重演","All slips · Remix")} ›</button>}
      {s.phase==="paid"&&below&&<EchoAfterword below={below} matched={pairs(below,s.cards.at(-1)!)} english={english}/>}
      <button onClick={()=>setPage("machine")}>{t("看机芯与配件","Inspect machine")}</button>
      {s.phase!=="rest"&&labButton}
      {s.phase==="paid"&&s.room===6&&<button onClick={()=>send({type:"leave"})}>{t("结清退房","Check out")}</button>}
      {done&&<button onClick={()=>setPage(failed?"rescue":"new")}>{t("再住一晚","Another stay")}</button>}
    </section>}
    </div>
    {page&&<HelpWindow key={page} closeLabel={t("关闭","Close")} title={reading?t("午夜来信","Midnight letters"):t(...names[page])} eyebrow="MIDNIGHT · 1313" interactive onClose={()=>{if(page==="new"||page==="nextCore")setNextCore(null);setPage(null)}}
        footnote={page==="carbon"?t("只试末三盘 · 不耗券 · 不改账","Last three · No cost · Original bill intact"):page==="reprise"&&remixTicket?.lamp?t("只试旧票 · 实战仅入房或中场可转灯","Trial only · Turn at entry or a break"):page==="encore"?t("只试上轮 · 不花券 · 不改原账","Last round · No cost · No score change"):t("只在本机保存 · 不涉及真实货币","Saved on this device · Fictional currency")}>
      <div className="chime-content" data-reduce={reduce||undefined}>
      {page==="rescue"&&<RescueStay session={session} english={english} onRetry={()=>{if(save(session))setPage(null)}} onDiscard={onHome} onCancel={()=>setPage(null)}/>}
      {page==="menu"&&<>
        <p>{roomName}　·　{t("旅费","Bag")} {s.bag}　·　{t("种子","Seed")} {s.seed}</p>
        <div className="c-menu-grid">{(["guide","machine","cards","story","ledger","new"] as const).map(id=><button key={id} onClick={()=>setPage(id==="new"&&failed?"rescue":id)}>{t(...names[id])} ›</button>)}</div>
        {stage===7&&<button onClick={()=>setPage("finale")}>{t("听终曲","Hear the finale")} ›</button>}
        {labButton}
        <button onClick={()=>setPage("clock")}>{t("机芯练习 · 一齿之差","Core puzzle · One notch apart")} ›</button>
        <button onClick={()=>setPage("lesson")}>{t("工房谜题 · 消失的 30 分","Workshop puzzle · The missing 30")} ›</button>
        <button onClick={()=>setPage("exhibition")}>{t("赤音练习赛 · 少拿十分也能赢","Akane · Win with ten less")} ›</button>
        <button onClick={()=>setPage("twins")}>{t("双星谜题 · 最后一张券","Twin Star puzzle · Last ticket")} ›</button>
        <LanguageSelector/>
        <label className="inline-check"><input type="checkbox" checked={reduce} onChange={e=>{setReduce(e.target.checked);try{localStorage.setItem("midnight-lucky-hotel.reduce-flash",e.target.checked?"1":"0")}catch{ /* session only */ }}}/>{t("减弱动态","Reduce motion")}</label>
        <label className="inline-check"><input type="checkbox" checked={budget.lightweight} onChange={e=>budget.select(e.target.checked)}/>
          {t("轻量转轮","Lightweight reels")}</label>
        <small className="c-motion-caption">{budget.automatic?t("刚才掉帧，已暂用轻量模式。取消勾选可重试 3D。","Slow frames detected. Uncheck to retry 3D."):
          reduce?t("减弱动态已开启，转轮将直接停稳。","Reduced motion is on. Reels settle immediately."):
          t("保留转动和回弹，关闭 3D 与飞币。","Keeps the spin and bounce without 3D or flying coins.")}</small>
        <details className="c-audio-options"><summary>{t("音乐与音效","Music & sound")}</summary><AudioSettings/></details>
        <button onClick={home}>{t("回前台","Back to reception")}</button>
      </>}
      {page==="glass"&&<GlassMatch stay={s} english={english} reduce={reduce} back={()=>setPage(null)}/>}
      {page==="exhibition"&&<GlassMatch english={english} reduce={reduce} back={()=>setPage("menu")}/>}
      {page==="encore"&&challenge&&<EncoreRoom s={s} english={english} reduce={reduce} answer={challenge}
        onFit={canFit?core=>{send({type:"core",core});setPage(null)}:undefined} onBack={()=>setPage(null)}/>}
      {page==="carbon"&&copy&&<CarbonDesk review={copy} english={english} reduce={reduce}
        close={()=>setPage(null)} rebook={s.phase==="bill"&&s.retry===null}
        proceed={failed?undefined:core=>{
          if(session!==current.current)return;
          if(s.phase==="bill"&&s.retry===null){
            const retry=dispatch(session,{type:"retry"});
            if(retry===session)return;
            const ok=save(retry.stay.machine.core===core?retry:dispatch(retry,{type:"core",core}));
            setChoice("keep");setPage(ok?null:"rescue");
            if(ok)playSfx("upgrade");
          }else{setNextCore(core);setPage("new")}
        }}/>}
      {page==="clock"&&<ClockChallenge english={english} reduce={reduce} initialCore={s.machine.core}
        onChoose={canFit?core=>{if(core!==s.machine.core)send({type:"core",core});setPage(null)}:undefined}
        onClose={()=>setPage(null)}/>}
      {page==="nextCore"&&<ClockChallenge english={english} reduce={reduce} initialCore={nextCore??s.machine.core}
        onChoose={core=>{setNextCore(core);setPage("new")}} onClose={()=>setPage("new")}/>}
      {page==="twins"&&<TwinChallenge english={english} reduce={reduce} onClose={()=>setPage(null)}/>}
      {page==="lesson"&&<WeldChallenge english={english} reduce={reduce} onClose={()=>setPage(null)}/>}
      {page==="machine"&&<Workshop {...props}/>}
      {page==="ledger"&&<>
        {faceSlip&&pins.length>0&&<WeldSlip s={s} t={t} pending={!!openSlip} ticket={faceSlip} marks={pins}/>}

        <EchoInvitation s={s} english={english}/>
        {matchLink}
        <h3>{t("本房累计","Room total")}　{total(s)} / {room.fee}</h3>
        {!previous&&<p>{t("收下第一盘后，这里才会记账。","Bank a spin to see it here.")}</p>}
        {[...s.spins].reverse().map(spin=><div key={spin.ordinal} className="ck-history">
          {inherited?.first===spin&&<span className="gp-mark">◎ {title(t,inherited.part)} · {inherited.counted?
            t("首次触发，独自点亮机件灯","First trigger · Sole device lighting the pair"):
            t("花园房首次触发","First Garden trigger")}</span>}
          <Facts spin={spin} t={t} s={s}/>
          {spin!==faceSlip&&<WeldFootnote s={s} t={t} ticket={spin} marks={seams(spin,welds.before.get(spin)??[])}/>}
          <button type="button" onClick={()=>replay(spin.ordinal-1)}>{t("换芯重演","Remix")} #{spin.ordinal} ›</button>
        </div>)}
      </>}
      {page==="reprise"&&remixTicket&&<Reprise s={s} ticket={remixTicket} reduce={reduce} english={english}
        onClose={()=>setPage(remix.fromLedger?"ledger":null)}
        onTry={s.phase==="checkout"&&!failed?core=>{setNextCore(core);setPage("new")}:undefined}/>}
      {page==="guide"&&(atDesk?<GardenDesk {...props} english={english} reduce={reduce} inherited={inherited} onGo={()=>setPage(null)}>
        {more}
      </GardenDesk>:<>
        <h3>{roomName} · {room.tickets} {t("张券","tickets")} · {t("房费 ","Fee ")}{room.fee}</h3>
        <TaskSettings {...props}/>
        {!race&&<EchoInvitation s={s} english={english}/>}
        {race&&matchLink}
        {s.room===5&&<button onClick={()=>setPage("twins")}>{t("练习 · 最后一张券","Practice · Last ticket")} ›</button>}
        <button className="c-gold" onClick={()=>setPage(null)}>{t("回到机台","To the machine")} ›</button>
        {more}
      </>)}

      {page==="cards"&&<KeyAlbum {...selection} cards={session.book.collection} english={english}/>}
      {reading&&<ChimeBoundary english={english} onBack={()=>setPage(null)}>
        <ChimeStory english={english} stage={stage} roomStep={roomStep} royal={page==="royal"}
          selected={royalPair??[]} cards={song} concert={concertOf(session)} reduced={reduce}
          recording={cut?.recorded} answer={cut?.reply} intermission={intermission} finale={page==="finale"} tag={tag} onClose={()=>setPage(null)}/>
      </ChimeBoundary>}
      {page==="needle"&&lastRecording&&<>
        <p>{t("瑟蕾丝把唱针悬在唱片上。只剩一张券，得先录下刚才的 "+previous.payout+" 分，最后一转再追平或超过它。","Celeste holds the needle over the record. Record the last "+previous.payout+" points, then match or beat that on your final ticket.")}</p>
        <button className="c-gold" onClick={()=>{send({type:"record",index:s.spins.length-1});setPage(null)}}>{t("录下这一盘","Record this spin")} · {previous.payout}</button>
        <button onClick={()=>{setPage(null);send({type:"pull"})}}>{t("不录，放弃委托并转完最后一张","Skip the task and use the last ticket")}</button>
      </>}
      {page==="shortfall"&&<>
        <p>{locked==="steady"?t("剩下的转券全拿到 50 分，也不够三次了。可以继续和赤音比完，比赛结果不改变房账。","Even if every remaining spin scores 50, that won’t make three. You can still finish your match with Akane. It doesn’t change your bill."):
          locked==="notch"?t("用齿那盘没得分。这回合没有第二齿，剩下的票拿不到用齿星了。","That notch earned no points. There’s no second notch this round, so you can’t earn the notch star."):
          locked==="tickets"?t("两颗星要用两张不同的券点亮，现在只剩一张。","Two stars take two different tickets. Only one is left."):
          t("还剩最后一张券。录音后还需要另一转来追平，这一房已无法完成委托。您也可以照常转完，看看最后一盘。","One ticket left. A recording needs a later spin to match it, so the task is now out of reach. You can still finish the last spin.")}</p>
        {s.retry===null&&<button className="c-gold" onClick={()=>{setPage(null);send({type:"retry"})}}>{t("改签 · 重新挑战此房","Rebook this room")}</button>}
        <button onClick={()=>{setPage(null);send({type:"leave"})}}>{t("退房 · 保留之前的房卡","Check out · keep earlier keys")}</button>
        <button onClick={()=>setPage(null)}>{t("回到机台，照常玩完","Return and finish playing")}</button>
      </>}
      {page==="new"&&<>
        <p>{t("重新入住将结束当前这台机器，已领取的房卡和故事保留。","Check in again to replace this machine. Keys and story choices stay.")}</p>
        <button onClick={()=>setPage("nextCore")}>{t("下次机芯：","Next core: ")}{title(t,nextCore??s.machine.core)} · {t("试一试","Try others")} ›</button>
        {([0,2,4] as const).filter(x=>x<=stage).map(x=><button key={x} onClick={()=>restart(x)}>{x===0?t("从标准房开始","Start at Standard"):t("短住 · ","Short stay · ")+(english?ROOMS[x].en:ROOMS[x].zh)}</button>)}
      </>}
      </div>
    </HelpWindow>}
  </div>;
}
