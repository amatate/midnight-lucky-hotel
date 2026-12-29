/** @jsxImportSource react */
import { EchoAfterword, EchoInvitation } from "./keepsakes/EchoPanel";
import { answers, callBelow, echoHint, pairs } from "./keepsakes/echo";
import { ChimeBoundary } from "./ChimeBoundary";
import { EncoreInvitation, EncoreRoom } from "./lesson/EncoreRoom";
import { gardenReview } from "./feedback/garden-review";
import { recommend } from "./lesson/encore-pick";
import { auditions } from "./lesson/audition";
import { fieldNote } from "./lesson/encore-follow";
import { GardenDesk } from "./lesson/GardenDesk";
import { WeldSlip, WeldFootnote } from "./feedback/WeldSlip";
import { bellFeed, seams, weldChance, weldLine, weldObjective } from "./feedback/weld";
import { weldBook } from "./feedback/weld-trace";
import { carry } from "./feedback/carry";
import { firstPull } from "./lesson/encore-lines";
import { Rebook } from "./feedback/Rebook";
import { duoName, duoState } from "./duo/duo";
import { DuoPage } from "./duo/DuoPage";
import { CheckIn } from "./duo/CheckIn";
import { lineup } from "./keepsakes/band";
import { finalSignature, openerPerk, PartnerRail } from "./duo/PartnerRail";
import { signatureOptions, tradeText } from "./duo/opportunity";
import { PartnerEncore } from "./feedback/PartnerEncore";
import { oldRound } from "./feedback/rebooking";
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
import { NightMenu } from "./NightMenu";
import { HelpWindow } from "@/app/components/HelpWindow";
import { symbolLabels } from "@/app/labels";
import { PullLever } from "@/app/components/PullLever";
import { RescueStay } from "./backup/RescueStay";
import { ReadFailure } from "./backup/ReadFailure";
import { RoomBackdrop, RoomCrown } from "@/app/components/CabinetArtwork";
import { PrizeFlight } from "./feedback/PrizeFlight";
import { CashRail, Tally } from "./feedback/CashRail";
import { cashBeats, chimes } from "./feedback/cash-beats";
import { PrizeMarquee } from "./feedback/PrizeMarquee";
import { prizeLeadMs } from "./feedback/prize-tiers";
import { freshHotelSeed, openingDisplay } from "@/app/hotel-opening";
import type { ReelIndex, RoomTier } from "@/core/types";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { useLanguage } from "@/i18n/language";
import { canRing, capacity, earlyExit, missingChance, lampActive, met, pair, preview, projectTicket, roomAt, ROOMS, total, type Command, type Entry } from "./campaign";
import { fittingCue } from "./feedback/FirstFitting";
import { fitReading, jarTrade, tryPart } from "./feedback/try-a-part";
import { flightOf, pinCue } from "./feedback/PinFlight";
import { requestCue, requestReceipt, requestPerk, requestKey } from "./feedback/request";
import { matchedRequest, requestOptions, roundRequest, type Stay } from "./campaign";
import "./feedback/request-keys.css";
import { ReturnStub, ReturnTray } from "./feedback/ReturnTray";
import { MissionPlate } from "./feedback/MissionPlate";
import { feePlan } from "./feedback/FeePlan";
import { RoyalOrder, spareCue } from "./feedback/RoyalOrder";
import { royalNotchTrial, royalNotchOptions } from "./campaign";
import { breaksPair, caution, vineHint, opportunityCue, roomOpportunity, chapelHint } from "./feedback/decision";
import { GlassMatch } from "./lesson/GlassMatch";
import { MatchLink } from "./feedback/MatchBoard";
import { MatchCrown } from "./feedback/MatchCrown";
import { rivalSlips } from "./feedback/rival";
import { matchHint, losesGoal, result } from "./feedback/match";
import { WindowStreet } from "./keepsakes/WindowStreet";
import { cityHint, cityView, losesAddress, postChoice, postOffer } from "./feedback/panorama";
import { bellFinish, savesRoom } from "./feedback/last-slip";
import { saveTheBell } from "./feedback/save-the-bell";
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
import { chooseTake, concertOf, cutOf, dispatch, openStay, playlist, readSession, rebookStay, saveSession, spareTake, type Session } from "./journal";
import { marginSource } from "./story/marginSource";
import type { Action, Core } from "./types";
import { chimeStoryProgress } from "./story/journal";
import "./chime.css";
import "./deco.css";

const MachineLab=lazy(()=>import("./lab/MachineLab").then(m=>({default:m.MachineLab})));
const ChimeStory=lazy(()=>import("./story/ChimeStory").then(m=>({default:m.ChimeStory})));
type Page="duo"|"rebook"|"carbon"|"glass"|"exhibition"|"encore"|"menu"|"ledger"|"machine"|"guide"|"cards"|"story"|"royal"|"finale"|"shortfall"|"new"|"rescue"|"lesson"|"twins"|"clock"|"reprise"|"nextCore"|"needle"|"spare"|"return";
const names:Record<Page,[string,string]>={
  return:["澪的换件单","Mio’s exchange slip"],
  spare:["澪的备用齿","Mio’s spare notch"],
  duo:["今晚的合拍册","Tonight’s playbill"],
  rebook:["澪的改签单","Mio’s rebooking slip"],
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
interface StayEntry {seed:number|null;onHome:()=>void;onPreviewExit?:()=>void}
interface LoadedStay {session:Session;previous:Session|null;temporary:boolean}

function load(seed:number|null):LoadedStay|null {
  try {
    const previous=readSession();
    return {session:previous??openStay(seed??freshHotelSeed(),"kitchen"),previous,temporary:false};
  }catch{return null;}
}

export default function ChimeScreen(props:StayEntry){
  const english=useLanguage()==="en";
  const [initial,setInitial]=useState(()=>load(props.seed));
  if(!initial)return <ReadFailure english={english} onBack={props.onHome}
    onRetry={()=>{const next=load(props.seed);setInitial(next);return next!==null}}
    onTemporary={()=>setInitial({session:openStay(props.seed??freshHotelSeed(),"kitchen"),previous:null,temporary:true})}/>;
  return <StayScreen {...props} initial={initial}/>;
}

function StayScreen({seed,onHome,onPreviewExit,initial}:StayEntry&{initial:LoadedStay}){
  const english=useLanguage()==="en",t=translateFor(english);
  const [session,setSession]=useState(initial.session);
  const current=useRef(session);
  const saved=useRef(initial.previous);
  const [failed,setFailed]=useState(initial.temporary);
  const [page,setPage]=useState<Page|null>(null);
  const [focusSlot,setFocusSlot]=useState<number>();
  useEffect(()=>{if(page!=="machine")setFocusSlot(undefined)},[page]);
  const [nextCore,setNextCore]=useState<Core|null>(null);
  const [lab,setLab]=useState<false|"free"|"recipes">(false);
  const [remix,setRemix]=useState({index:0,fromLedger:false});
  const [choice,setChoice]=useState<Action>("keep");
  const [draft,setDraft]=useState<{stay:Stay;reel:ReelIndex}|null>(null);
  const [motion,setMotion]=useState<"spin"|"salute"|"follow"|"award"|null>(null);
  const [reduce,setReduce]=useState(()=>{
    try{return localStorage.getItem("midnight-lucky-hotel.reduce-flash")==="1"||!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches}catch{return false}
  });
  const s=session.stay,room=roomAt(s);
  const spareMoves=useMemo(()=>royalNotchOptions(s),[s]);
  const spare=useMemo(()=>spareMoves.size?royalNotchTrial(s):undefined,[s,spareMoves]);
  const duo=useMemo(()=>duoState(session),[session]);
  const showSignature=finalSignature(s,duo);
  const {notes:signable,risks}=useMemo(()=>signatureOptions(s,duo),[s,duo]);
  const unsignedOnRetry=Object.values(duo.stamps).filter(stamp=>stamp.room===s.room).map(stamp=>stamp.ticket.before.core);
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
  const [skipped,setSkipped]=useState<typeof previous>();
  const quietWin=reduce||skipped===previous;
  function skipPrize(){
    // The ticket and optional next spin are already committed. Only advance
    // the presentation, never replay a command or consume the next ticket.
    if(!previous||(!salute&&!show)||skipped===previous)return;
    setSkipped(previous);
    prizeSound.stop();
    if(salute){playSfx("spin");setMotion("follow");}
    else setMotion(null);
  }
  const requests=useMemo(()=>requestOptions(s),[s]);
  const ask=!busy&&!page&&requests.length>0;
  const order=ask&&draft?.stay===s?requests.find(n=>n.reel===draft.reel):undefined;
  const asked=roundRequest(s);
  const gift=asked&&matchedRequest(asked)?asked:undefined;
  function selectOrder(reel:ReelIndex){
    if(!ask||!requests.some(n=>n.reel===reel))return;
    setDraft(order?.reel===reel?null:{stay:s,reel});
    playSfx("ui");
  }
  const beats=useMemo(()=>banking&&previous?cashBeats(previous):[],[banking,previous]);
  const stage=Math.max(0,...session.book.collection.map(c=>c.room+1));
  const intermission=s.room===stage&&s.spins.length>=3;
  const roomStep=s.room*2+(s.cards.some(k=>k.room===s.room)?2:Number(s.spins.length>=3));
  const progress=chimeStoryProgress(stage,english,intermission,roomStep);
  const save=useCallback((next:Session)=>{
    // A deliberately temporary stay must not claim the slot if the original
    // becomes readable, or another tab removes it, while we are playing.
    let ok=!initial.temporary;
    if(ok){
      try{saveSession(next,saved.current);saved.current=next;setFailed(false);}
      catch{ok=false;setFailed(true);}
    }
    current.current=next;
    setSession(next);
    return ok;
  },[initial.temporary]);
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
    setDraft(null);
    setChoice("keep");
    if(command.type==="pull"){
      unlockAudio();playSfx("spin");setMotion("spin");
    }else if(command.type==="collect"){
      // The ledger has already banked the slip and, if requested, drawn the
      // next ticket. Only the motor waits for the last note of a major win.
      const ticket=next.stay.spins.at(-1)!;
      prizeSound(ticket,ticket.before.core,room.bet,!!next.stay.pending,!!duoState(next).latest,!reduce);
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
    const ms=salute&&previous?prizeLeadMs(previous,room.bet):rolling?(reduce?80:1420):reduce?100:duo.latest||previous&&chimes(previous,room.bet)?1150:620;
    return scheduleReveal(ms,rolling&&!reduce,resumed=>{
      if(salute&&!resumed){playSfx("spin");setMotion("follow");return;}
      setMotion(null);
      if((rolling||salute)&&s.pending&&!s.gear&&s.room!==4&&!spare)send({type:"collect",action:"keep"});
    });
  },[motion,salute,rolling,send,reduce,s,previous,room.bet,duo.latest,spare]);
  function restart(start:Entry){
    if(failed){setPage("rescue");return;}
    const next=rebookStay(session,freshHotelSeed(s.seed),nextCore??s.machine.core,start);
    save(next);setNextCore(null);setChoice("keep");setMotion(null);setPage(null);
  }
  const slips=useMemo(()=>rivalSlips(s),[s]);
  const race=s.room===3?result(s.spins,slips,s.contract,room.bet):null;
  const gardenSlip=useMemo(()=>gardenReview(s),[s]);
  const copy=useMemo(()=>carbon(session),[session]);
  const prior=useMemo(()=>oldRound(session),[session]);
  const rebook=(core:Core)=>{
    if(session!==current.current||failed)return;
    const retry=dispatch(session,{type:"retry"});
    if(retry===session)return;
    const ok=save(retry.stay.machine.core===core?retry:dispatch(retry,{type:"core",core}));
    setChoice("keep");setPage(ok?null:"rescue");
    if(ok)playSfx("upgrade");
  };
  const askRebook=()=>setPage(failed?"rescue":"rebook");
  const stub=copy?<CarbonStub review={copy} t={t} open={()=>setPage("carbon")}/>:null;
  const challenge=useMemo(()=>recommend(s),[s]);
  const guests=useMemo(()=>auditions(s,challenge),[s,challenge]);
  const opener=guests.find(g=>g.answer===challenge)??guests.find(g=>!g.practice)??guests[0];
  const invited=opener?.answer??challenge;
  const roundNote=fieldNote(s,t);
  const canFit=!failed&&(s.phase==="rest"||s.phase==="ready"&&!s.spins.length);
  const canChoose=!!s.pending&&(s.gear||!!spare)&&!busy&&!page;
  // The untouched board never borrows the extra notch (e.g. Security
  // awards for saving one). All nudge trials use the post-cost budget.
  const trying=spare&&choice!=="keep"?spare:s;
  const tradeBill=spareMoves.get(choice);
  const moving=typeof choice==="number"?choice:null;
  const original=!busy&&s.pending?preview(s,"keep"):null;
  const shown=original?choice==="keep"?original:preview(trying,choice):previous;
  // After a fitting the paper still shows the last stop. Its old wins must
  // never light a newly aimed vine or a newly installed part.
  const parked=!busy&&s.phase==="ready"&&!!previous&&s.spins.length%3===0;
  const projection=!busy&&s.pending&&shown&&"machine" in shown?tradeBill??projectTicket(trying,choice,shown):s;
  const openSlip=projection!==s?projection.spins.at(-1):undefined;
  const trade=openSlip&&risks.get(choice);
  const warning=trade?tradeText(trade,t):undefined;
  const invite=canFit&&!busy?(core:Core)=>{if(core!==s.machine.core)send({type:"core",core})}:undefined;
  const partners=<PartnerRail stay={s} english={english} duo={duo} open={()=>setPage("duo")} busy={busy}
    pick={invite} ticket={openSlip} actions={openSlip?signable:[]} warning={warning}/>;
  const faceSlip=rolling||parked?undefined:openSlip??previous;
  const pins=faceSlip?seams(faceSlip,openSlip?welds.live:welds.before.get(faceSlip)??[]):[];
  const weldTip=faceSlip?weldLine(faceSlip,pins,t,openSlip&&choice!=="keep"?original?.payout:undefined):null;
  const bellTip=canChoose&&choice==="keep"&&([0,1,2] as const).some(i=>!risks.has(i)&&bellFeed(s,i))
    ?t("莉卡：拨进铃，试试焊颗星","Rika: Nudge in a bell to try a weld."):null;
  const city=s.room===2?cityView(s,projection):null;
  const postcard=useMemo(()=>!busy?postChoice(s):undefined,[s,busy]);
  const goalTip=projection!==s?(s.room===2?cityHint(s,projection,original,t):s.room===3?matchHint(s,projection,t):taskHint(s,projection,t)):null;
  const combinedTip=openSlip&&(city?.fresh.length||s.room===1&&!met(s))?
    weldObjective(s,openSlip,pins,city,t):null;
  const display=rolling&&s.pending?gridAt(s.machine.reels,s.pending):shown?.grid??openingDisplay({initialSeed:s.seed^s.room,reels:s.machine.reels});
  const payout=shown?.payout??0;
  // Compare complete tickets, including lost wins and any effects that
  // pay only on the untouched board. This is not a sum of new effects.
  const difference=original&&choice!=="keep"?payout-original.payout:null;
  const comparison=difference===null?null:difference>0?t("比原盘多 "+difference,difference+" more"):
    difference<0?t("比原盘少 "+(-difference),(-difference)+" less"):t("与原盘同分","Same score");
  const effects=parked?[]:shown?.effects??[];
  const last=s.spins.length%3===2;
  const vine=salute&&previous?previous.lamp:lampActive(s)&&!met(s,1)?s.lamp:show&&previous&&pair(previous)?previous.lamp:null;
  const opening=s.room===0;
  const casting=opening&&!busy&&s.phase==="ready"&&!s.spins.length&&!!invite;
  const cue=opening&&canChoose&&choice==="keep"?last?t("本轮最后一盘 · 齿不累积","Last spin · Notch won’t carry"):
    !s.spins.length?duoName(s.machine.core,t)+t("：点一列试试，预览不花齿。",": Tap a reel. Preview is free."):
    t("点列试拨 · 不拨就留给下盘","Tap to try · Bank to save the notch"):null;
  const vineTip=!rolling&&vine&&original&&shown&&"machine" in shown? vineHint(s,original,shown,choice,t):null;
  const chance=useMemo(()=>busy?null:roomOpportunity(s,choice),[s,choice,busy]);
  const pick=(col:ReelIndex)=>{
    if(!canChoose)return;
    if(spare){setChoice(col);playSfx("lever");return;}
    if(choice===col)send({type:"collect",action:col});
    else {setChoice(col);playSfx("lever");}
  };
  const swipe=(col:ReelIndex)=>{
    if(!canChoose)return;
    if(spare){pick(col);return;}
    if(choice!==col){
      // On the first floor, a single swipe can silently spend the only
      // notch that lets the guest ring a charged bell later this round.
      const waiting=opening&&s.machine.core==="chapel"&&s.machine.omen===2&&!last&&
        saveTheBell(s,projectTicket(s,col,preview(s,col)),t);
      if(waiting||risks.has(col)||breaksPair(s,col)||losesGoal(s,col)||losesAddress(s,original,col)||caution(s,col,t)||savesRoom(s,col)||bellFinish(s,col)||roomOpportunity(s,col)){
        pick(col);return;
      }
    }
    send({type:"collect",action:col});
  };
  const locked=missingChance(s);
  const bankOnly=last||s.room===4||earlyExit(projection);
  const lastRecording=s.room===4&&s.phase==="ready"&&s.recording===null&&s.spins.length===room.tickets-1&&!!previous&&previous.payout>=room.bet;
  const pull=()=>{
    if(busy||page)return;
    if(spare){setPage(failed?"rescue":"spare");return;}
    if(lastRecording){setPage("needle");return;}
    if(s.phase==="ready")send(order?{type:"pull",request:order.reel}:{type:"pull"});
    else if(s.pending)send({type:"collect",action:choice,again:choice==="keep"&&!bankOnly});
  };
  const label=lastRecording?t("放下唱针","Set the needle"):!s.pending?t("拉动一转","Pull to spin"):choice==="chime"?t("敲钟","Ring bell"):
    choice!=="keep"?t("确认拨动","Nudge reel"):bankOnly?t("收下这一盘","Bank prize"):t("收下 · 再拉","Bank & spin");
  const noPay=!!previous&&!previous.payout;
  const lastBill=!spare&&projection!==s&&projection.phase==="bill";
  const missingFee=lastBill?feePlan(projection).required:0;
  const shortBill=lastBill&&(!met(projection)||missingFee>0);
  const lastNote=!lastBill?null:!met(projection)?t("委托未完 · 过不了关","Task open · Won’t clear"):
    missingFee?t("还差 "+missingFee+" 分 · 过不了关","Short "+missingFee+" · Won’t clear"):
    total(projection)<room.fee?t("旅费补 "+(room.fee-total(projection))+" 可付清","Top up "+(room.fee-total(projection))+" to pay"):
    t("可付清房费","Ready to pay");
  const autoLeft=opening&&choice!=="keep"?2-s.spins.length%3:0;
  const cost=salute?t("下一张券已用 · 即将转动","Ticket used · Starting next spin"):busy?rolling?t("已用一张转券","1 ticket used"):noPay?t("房账不变","No points added"):t("已计入房账","Banked"):
    lastRecording?t("先决定要不要录音","Choose before spinning"):
    order?t("用 1 张券 · 装后：","1 ticket · Fit: ")+requestPerk(s,order,t):
    ask?t("用 1 张券 · 也可直接转","1 ticket · Request optional"):
    !s.pending?opening&&!s.spins.length?t("用 1 张券 · 3 盘后选配件","1 ticket · Fit a part after 3 spins"):t("用一张转券","Uses one ticket"):
    lastNote?(choice==="keep"?t("收下 "+payout+" 分","Bank "+payout):t("用掉一齿","Spend 1 notch"))+" · "+lastNote:
    autoLeft>0?t("收下 "+payout+" 分 · 用掉一齿，余 "+autoLeft+" 盘自动收",
      "Bank "+payout+" · 1 notch · Auto-bank "+autoLeft):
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
  const tonight=s.cards.some(card=>card.room===6);
  const finaleLabel=stage!==7?null:
    progress.resumeCoda?t("继续尾声","Continue the coda"):
    tonight?t("下楼听终曲","Hear the finale"):
    concertOf(session)?t("重听上次皇家终曲","Replay the last Royal finale"):t("听酒店版终曲","Hear the house finale");
  const song=playlist(session.book);
  const reading=page==="story"||page==="royal"||page==="finale";
  const cut=reading||page==="cards"||(s.phase==="paid"&&s.room===4)?cutOf(session):undefined;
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
    if(order)return requestCue(order,t,english);
    if(!busy&&s.phase==="ready"&&gift)return requestReceipt(gift,t);
    if(ask)return previous?.request?t("没接上 · 可再点一件","Missed · Pick again or spin"):
      t("点列键 · 同列再出，工房多一件","Tap a key · Match for an extra choice");
    if(s.pending&&openSlip?.request)return requestReceipt(openSlip,t,true);
    if(spare)return spareCue(choice,projection,!!tradeBill,t);
    if(savesRoom(s,choice))return t("这手过不了 · 复原可过关","Would fail · Cancel to clear");
    if(bellFinish(s,choice))return choice==="keep"?t("原盘过不了 · 敲钟能过","Hold fails · Ring to clear"):
      t("这手过不了 · 复原再敲钟","Cancel, then Ring to clear");
    if(warning&&!opening)return warning;
    if(chance){
      const ring=chance==="pair"&&choice==="keep"&&canRing(s)?chapelHint(s,t):null;
      return ring??opportunityCue(chance,choice,t);
    }
    if(postcard&&(choice==="keep"||choice===postcard.cash.action||choice===postcard.stamp.action)){
      return postOffer(postcard,t).map(item=>
        <span className="cp-option" key={item.action} aria-current={choice===item.action||undefined}>
          <strong>{choice===item.action?"▸ ":""}{item.label}</strong> · {item.result}
        </span>);
    }
    const tip=combinedTip??vineTip??goalTip??(tart?.warning?tart.text:null)??
      (opening&&canChoose&&choice==="keep"&&!signable.length?weldChance(s,t):null)??weldTip??saveTheBell(s,projection,t)??
      (opening&&openSlip&&canChoose&&choice==="keep"&&!signable.includes("keep")?tryPart(s,openSlip,t):null)??
      (opening&&original?jarTrade(s,original,projection,t):null)??
      (opening&&openSlip&&!busy&&s.spins.length>=3?fitReading(s,openSlip,t):null)??
      (canChoose&&openSlip?pinCue(s,openSlip,t):null)??
      echoTip??tart?.text??fitTip??(refitted||atDesk||s.retry===s.room&&!s.spins.length&&!s.pending?firstPull(s.machine,t):null)??bellTip;
    if(tip)return tip;
    if(choice!=="keep"||show)return receiptLine(effects,t,s.machine.paint,display);
    if(canChoose&&canRing(s))return t("钟满了，点敲钟预览","Bell ready · Tap Ring to preview");
    if(canChoose)return cue??t("点一列预览 · 上推直接拨","Tap to preview · swipe to nudge");
    if(s.room===6&&s.phase==="ready"){
      const {limit,required}=feePlan(s);
      if(required)return limit?t("最多补 "+limit+" · 还需 "+required,"Top-up ≤"+limit+" · Need "+required)
        :t("无补款 · 还需 "+required,"No top-up · Need "+required);
    }
    if(!previous)return below?t("可选接拍 · ","Duet · ")+echoHint(below,t):t("下拉手柄，或点金键","Pull down or tap gold");
    return !s.gear&&s.room!==4&&s.room!==6?t("本轮余下的盘自动收下","Rest of round banks automatically"):t("每三转补一齿","One notch per round");
  }
  const {tag}=marginSource(s,song);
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
        {s.rules===10&&s.room!==4&&<p>{t("点单（选做）｜用齿后，如果这回合结束要去工房，拉杆前可点列键选一件配件。下一盘同列任意位置再出现键上的图案，工房就多它一件，仍只装一件。百搭只算星形。每回合最多点中一次，不改分。",
          "Requests are optional. After using the notch, before a fitting, tap a reel key to request a part. Match that exact icon anywhere on that reel next spin to add the part to the tray. Wilds match only stars. One match per round, one fitting, no points.")}</p>}
        <div className="c-paytable">{["cherry","lemon","bell","seven","wild"].map((sym,i)=><div key={sym}>{icon(sym)}{[.6,.9,1.5,3.5,5.5][i]! * room.bet}</div>)}</div>
        <p>{t("收满本房转券并完成委托，澪再收房费。结余放进旅费袋；每房最多用一张券的面额补差，或换一次强化。","Use all tickets and meet the task. Mio takes the room fee; the rest goes in your bag. Spend at most one ticket’s value per room to cover a shortfall or reroll one offer.")}</p>
        <button onClick={()=>setPage("machine")}>{t("改装台 · 换机芯","Workbench · Swap core")} ›</button>
      </>;
  if(lab)return <ChimeBoundary english={english} onBack={()=>setLab(false)}>
    <MachineLab lightweight={budget.lightweight} showRecipes={lab==="recipes"} machine={s.machine} english={english} reduce={reduce} onClose={()=>setLab(false)}/>
  </ChimeBoundary>;
  const replay=(index:number)=>{setRemix({index,fromLedger:page==="ledger"});setPage("reprise")};
  const remixTicket=s.spins[remix.index];
  const invitation=s.phase==="rest"&&!prior?<EncoreInvitation s={s} t={t} answer={invited} practice={!!opener?.practice} open={()=>setPage("encore")} fixed={()=>setPage("clock")}
    undo={core=>failed?setPage("rescue"):send({type:"core",core})}/>:null;
  const matchLink=race&&s.spins.length>=3&&s.spins.length%3===0&&!s.pending
    ? <MatchLink s={s} t={t} slips={slips} open={()=>setPage("glass")}/>:null;
  const company=opener&&invitation?<div className="cex-duet">{partners}{invitation}</div>:
    (s.phase==="rest"||s.phase==="checkout")&&partners;
  const pinBreak=s.room===5&&s.phase==="rest"&&s.spins.length===3;
  const labButton=<button onClick={()=>{setPage(null);setLab("free")}}>{t("自由试机 · 不耗券","Free play · No tickets")} ›</button>;
  return <div className="chime" data-light={budget.lightweight||undefined} data-core={s.machine.core} data-room={s.room} data-reduce={reduce||undefined}>
    {s.room>0&&<RoomBackdrop tier={s.room as RoomTier}/>}
    <div className={"c-frame"+(active?" c-live":"")}>
    {controls}
    {failed&&<div className="c-error" role="alert">
      {initial.temporary?t("临时局 · 离开前请导出","Temporary stay · Export before leaving"):t("本局未保存，请勿刷新。","Not saved. Don’t refresh.")}
      <button disabled={busy} onClick={()=>setPage("rescue")}>{initial.temporary?t("导出这局","Export stay"):t("备份或重试","Back up or retry")} ›</button>
    </div>}
    {active?<div className="c-cabinet" data-deco="" data-casting={casting||undefined} data-coin-cabinet="true" data-short-bill={shortBill||undefined}>
      <div className="cd-balcony" aria-hidden="true"/>
      {partners}
      <div className="c-crown" data-scene={!!(race||city)||undefined}><i/>{opening?<span className="cd-sun" aria-hidden="true"/>:race?<MatchCrown guest={race.you} rival={race.she} steady={s.contract==="steady"} t={t}/>:city?<WindowStreet lit={city.lit} preview={city.fresh}/>:<RoomCrown tier={s.room as RoomTier}/>}<i/></div>
      <div className="cd-meter">
      <button className="c-bill ct-panel" disabled={busy} onClick={()=>setPage("guide")}>
        <span><small>{t("房账 / 房费","Room / Fee")}　·　{t("券面 ","Value ")}{room.bet}</small>{" "}
          <b data-coin-destination="true">{total(s)} <em>/ {room.fee}</em></b></span>{" "}
        <MissionPlate s={s} next={projection} t={t}/>
        <progress aria-hidden="true" max={room.fee} value={Math.min(room.fee,total(s))}/>
      </button>
      <button className="c-score" data-compare={difference===null?undefined:Math.sign(difference)} disabled={busy} onClick={()=>setPage("ledger")}>
        <span>{readLabel}</span>{" "}{casting?<span className="cr-perk" aria-live="polite" aria-atomic="true">
          <b>{duoName(s.machine.core,t)} · {t("点头像换搭档","Tap a face to switch")}</b>
          {openerPerk(s.machine.core,room.bet,t)}
        </span>:<strong aria-live="polite">{banking&&previous?
          <Tally key={previous.ordinal} ticket={previous} beats={beats} reduce={quietWin}/>:!shown?"—":<>
            {choice!=="keep"&&<em>{original?.payout} → </em>}
            {payout>0?"+":""}{payout}
          </>}</strong>}{" "}{comparison&&<span className="cd-delta" aria-live="polite">{comparison}</span>}
        <span className={hasReply?"ce-found":""}>{hasReply?"♪ ":""}{pins.length?<span className="ws-link">{t("焊星账本","Weld log")}</span>:t("账本","Ledger")} ›</span>
      </button>
      </div>
      <div className="c-window" data-coin-source="true" data-chime={salute||undefined}>
        <ChimeDrums welds={pins} flight={flightOf(faceSlip)} request={order??faceSlip?.request} requesting={!!order} lightweight={budget.lightweight} grid={display} vine={vine} freshLines={city?.fresh} strips={s.machine.reels} spinning={rolling} reducedMotion={reduce}
          highlighted={rolling||parked?[]:shown?.lines??[]} preview={moving} spinId={s.spins.length+Number(!salute&&!!s.pending)}
          marked={rolling?[]:effects.filter(e=>e.source!=="base"&&e.source!=="lamp"&&e.source!=="recheck").flatMap(e=>e.cells??[])}
          onColumn={canChoose?pick:undefined} onSwipe={canChoose?swipe:undefined} english={english}/>
        {banking&&duo.latest&&!quietWin&&<PartnerEncore slip={duo.latest.ticket} english={english} reduce={reduce}/>}
      </div>
      {banking&&previous?<CashRail ticket={previous} machine={s.machine} beats={beats} t={t} quiet={quietWin}/>:ask?
        <div className="c-keys cq-keys" role="group" aria-label={t("点单 · 下盘同列再出这个图案，工房加选一件","Request · Match this symbol on the same reel next spin for a workshop choice")}>
          {([0,1,2] as const).map(i=>{
            const note=requests.find(r=>r.reel===i);
            return note?<button key={i} type="button" onClick={()=>selectOrder(i)}
              aria-label={t("点单 · ","Request · ")+requestCue(note,t,english)} aria-pressed={order===note}>
              {icon(note.symbol)}<span>{requestKey(note,t)}</span>
            </button>:<button type="button" key={i} disabled>{["Ⅰ","Ⅱ","Ⅲ"][i]}</button>;
          })}
        </div>:<div className="c-keys">
        {([0,1,2] as const).map(i=>{
          const tape=s.machine.reels[i];
          const next=s.pending?tape[(s.pending[i]+3)%tape.length]:null;
          const feed=canChoose&&moving!==i&&!risks.has(i)&&bellFeed(s,i);
          const hint=canChoose&&next?(moving===i&&!spare?t("用一齿收下这盘","Spend the notch to bank this spin"):
            t("试拨，底格进入","Preview only. Incoming: ")+symbolLabels(english)[next]):undefined;
          const note=canChoose&&signable.includes(i);
          const description=feed?t("试拨铃铛，可试焊","Nudge a bell to test a weld"):hint;
          return <button key={i} data-note={note||undefined} data-bell={feed||undefined} aria-pressed={moving===i} aria-description={note?[description,t("可得签名","Earn a signature")].filter(Boolean).join(" · "):description} disabled={!canChoose} onClick={()=>pick(i)}>
            {canChoose&&next&&icon(next)}{moving===i&&!spare?t("确认","Apply"):canChoose?(english?["↑ L","↑ M","↑ R"]:["↑ 左","↑ 中","↑ 右"])[i]:["Ⅰ","Ⅱ","Ⅲ"][i]}
            {canChoose&&signable.includes(i)&&<span className="cr-note" aria-hidden="true">♪</span>}
          </button>;
        })}
      </div>}
      <Clockwork machine={s.machine} tart={tart} before={previous?.before} preview={!busy&&s.pending&&shown&&"machine" in shown?shown.machine:undefined}
        bell={{gear:s.gear,canRing:canRing(spare??s),nudging:moving!==null}}
        hits={motion==="spin"?[]:effects}
        banking={banking} disabled={busy} t={t} sockets={capacity(s)}
        onInspect={slot=>{setFocusSlot(slot);setPage("machine")}}/>
      <div className="c-strip">
        {order?<button type="button" onClick={()=>setDraft(null)}>× {t("撤单","Cancel")}</button>:
          choice!=="keep"?<button className="cd-alternate" onClick={()=>setChoice("keep")}>× {t("复原","Cancel")}</button>:
          canRing(spare??s)&&!busy?<button className="cd-alternate" onClick={()=>setChoice("chime")}>{icon("bell")}{t("敲钟","Ring")} +{4.5*room.bet}</button>:
          spare&&!busy?<b>{t("备用齿","Spare")}</b>:
          ask?<b>{t("点单","Request")}</b>:<b>{(show&&previous?previous.gear&&previous.action==="keep":s.gear)
            ?opening&&s.spins.length<3?t("可拨 1 次","1 nudge"):t("余一齿","1 notch"):t("齿已用","Spent")}</b>}
        {locked&&!busy?<button onClick={()=>setPage("shortfall")}>{locked==="steady"?t("凑不齐三次 · 查看选项","Too few spins · Options"):locked==="record"?t("来不及录音 · 查看选项","No time to record · Options"):t("无法补星 · 查看选项","Star out of reach · Options")}</button>:
        <span className={postcard?"cp-offer":undefined}>{stripText()}</span>}
        {!busy&&!s.spins.length&&!s.pending&&s.room===0&&progress.pending&&<button onClick={openStory}>{t("✉ 来信","✉ Letter")}</button>}
        {!busy&&s.phase==="ready"&&<RecordKey {...props}/>}
      </div>
      <PullLever english={english} disabled={busy||!!page} onPull={pull} reducedMotion={reduce}
        buttonLabel={busy?leverStatus:spare?tradeBill?t("核对换齿","Review move"):t(...names.spare):label}
        statusLabel={leverStatus} costLabel={spare&&!busy?t("旅费 "+room.bet+" · 不再补款","Bag −"+room.bet+" · No top-up"):cost}/>
      <PrizeFlight ticket={previous} bet={room.bet} banking={banking} disabled={quietWin||budget.lightweight||!!page}/>
      {(salute||show)&&previous&&!page&&<PrizeMarquee ticket={previous} bet={room.bet} english={english}
        reduce={quietWin} light={budget.lightweight} onSkip={skipPrize}/>}
    </div>:null}
    {!active&&<section key={s.phase+"-"+s.room} className="c-page" data-page={s.phase}>
      <Host inherited={inherited} s={s} english={english} t={t} letter={progress.label} onRead={openStory}
        onSuite={s.phase==="paid"&&s.room===6?()=>setPage("royal"):undefined}
        heading={s.phase==="rest"?t("工房 · 试装","Fitting room"):s.phase==="bill"?t("这一晚的房账","Your bill"):s.phase==="paid"?t("房卡已烫印","Key embossed"):t("下次见，客人","Until next time")}/>
      {matchLink}
      {showSignature&&partners}
      {!pinBreak&&company}
      {roundNote&&<button className="cex-reply" onClick={()=>setPage("ledger")}><span>{roundNote}</span><b>{t("查账","Slips")} ›</b></button>}
      {s.phase==="rest"&&<>
        {!pinBreak&&!race&&!opener&&invitation}
        <BreakRoom key={[s.machine.core,...s.machine.parts,"bench",...s.bench].join(":")} {...props}
          prior={prior} reduce={reduce} review={gardenSlip} onReplay={replay}>
          {pinBreak?<>{company}{!opener&&invitation}</>:race&&invitation}
        </BreakRoom>
      </>}
      {s.phase==="bill"&&<Bill {...props} send={c=>c.type==="retry"?askRebook():send(c)} review={gardenSlip} onReplay={replay} english={english} active={!page}
        selectedSong={song} previousTake={song.find(c=>c.room===s.room)} spareTake={spareTake(session.book,s.room)}>{stub}</Bill>}
      {s.phase==="paid"&&<>
        <EmbossedKey {...selection} selectedSong={song} cut={cut} below={below} card={s.cards.at(-1)!} english={english} active={!page}/>
        {s.room===0&&<ReturnStub s={s} t={t} open={()=>setPage(failed?"rescue":"return")}/>}
        <Handover s={s} t={t}>
          {s.room<6?<button className="c-gold" onClick={()=>send({type:"next"})}>{t("上楼","Continue")} · {english?ROOMS[s.room+1]!.en:ROOMS[s.room+1]!.zh} ↑</button>:
            <><button onClick={()=>setPage("finale")}>{finaleLabel}</button>
            <button onClick={openStory}>✉ {progress.label} ›</button></>}
        </Handover>
      </>}
      {s.phase==="checkout"&&finaleLabel&&<button onClick={()=>setPage("finale")}>{finaleLabel} ›</button>}
      {done&&<button onClick={()=>setPage("cards")}>{t("房卡合奏","Play the keys")} · {t("累计收藏 ","Collection ")}{session.book.collection.length}/7
        {!!song.length&&<small className="cl-spare">{t("房卡乐队","Key band")} {lineup(song).length}/4 ›</small>}</button>}
      {s.phase==="checkout"&&stub}
      {s.phase==="checkout"&&<Departure s={s} t={t} onReplay={()=>replay(checkout(s).highlight!.ordinal-1)}
        onSave={()=>setLab("recipes")}/>}

      {!roundNote&&(s.phase==="bill"||s.phase==="checkout")&&s.spins.length>0&&<button onClick={()=>setPage("ledger")}>
        {t("逐盘查账 · 换芯重演","All slips · Remix")} ›</button>}
      {s.phase==="paid"&&s.room!==2&&below&&(!hasReply||pairs(below,s.cards.at(-1)!))&&
        <EchoAfterword below={below} matched={!!hasReply} english={english}/>}
      {(s.phase==="paid"||s.phase==="bill"&&!showSignature)&&partners}
      <button onClick={()=>setPage("machine")}>{t("看机芯与配件","Inspect machine")}</button>
      {s.phase!=="rest"&&labButton}
      {s.phase==="paid"&&s.room===6&&<button onClick={()=>send({type:"leave"})}>{t("结清退房","Check out")}</button>}
      {done&&<button onClick={()=>setPage(failed?"rescue":"new")}>{t("再住一晚","Another stay")}</button>}
    </section>}
    </div>
    {page&&<HelpWindow key={page} closeLabel={t("关闭","Close")} title={reading?t("午夜来信","Midnight letters"):t(...names[page])} eyebrow="MIDNIGHT · 1313" interactive onClose={()=>{if(page==="new"||page==="nextCore")setNextCore(null);setPage(null)}}
        footnote={page==="carbon"?s.phase==="bill"&&s.retry===null?t("试算不改账 · 确认改签才用券","Practice is free · Confirm to use your pass"):t("只试末三盘 · 不耗券 · 不改账","Last three · No cost · Original bill intact"):page==="reprise"&&remixTicket?.lamp?t("只试旧票 · 实战仅入房或中场可转灯","Trial only · Turn at entry or a break"):page==="encore"?t("实收仍是 "+total(s)+" · 试演不花券，不带走进度","Banked "+total(s)+" · Free trial, no progress carries over"):t("只在本机保存 · 不涉及真实货币","Saved on this device · Fictional currency")}>
      <div className="chime-content" data-reduce={reduce||undefined}>
      {page==="return"&&<ReturnTray {...props} close={()=>setPage(null)}/>}
      {page==="spare"&&spare&&original&&<RoyalOrder s={s} choice={choice} bill={tradeBill} trial={projection}
        held={projectTicket(s,"keep",original)} t={t} back={()=>setPage(null)}
        commit={action=>{
          if(failed){setPage("rescue");return;}
          if(action==="keep")send({type:"collect",action});
          else if(spareMoves.has(action))send({type:"collect",action,royalNotch:true});
          setPage(null);
        }}/>}
      {page==="duo"&&<DuoPage session={session} english={english} close={()=>setPage(null)} onCore={invite}/>}
      {page==="rescue"&&<RescueStay session={session} english={english} temporary={initial.temporary} onRetry={()=>{if(save(session))setPage(null)}} onDiscard={onHome} onCancel={()=>setPage(null)}/>}
      {page==="menu"&&<NightMenu t={t} labels={names} roomName={roomName} bag={s.bag} seed={s.seed}
        signatures={duo.count} finale={finaleLabel} labButton={labButton} home={home}
        open={id=>setPage(id==="new"&&failed?"rescue":id)}
        reduce={reduce} setReduce={setReduce} budget={budget}/>}
      {page==="glass"&&<GlassMatch stay={s} english={english} reduce={reduce} back={()=>setPage(null)}/>}
      {page==="exhibition"&&<GlassMatch english={english} reduce={reduce} back={()=>setPage("menu")}/>}
      {page==="encore"&&invited&&<EncoreRoom s={s} english={english} reduce={reduce} answer={invited} guests={guests}
        onFit={canFit?core=>{send({type:"core",core});setPage(null)}:undefined} onBack={()=>setPage(null)}/>}
      {page==="rebook"&&<Rebook s={s} t={t} unsigned={unsignedOnRetry}
        initial={s.room===0&&s.spins[0]?s.spins[0].before.core:s.entry.machine.core} confirm={rebook}
        back={()=>setPage(s.phase==="bill"?null:"shortfall")}/>}
      {page==="carbon"&&copy&&<CarbonDesk review={copy} english={english} reduce={reduce} unsigned={unsignedOnRetry}
        close={()=>setPage(null)} rebook={s.phase==="bill"&&s.retry===null}
        proceed={failed?undefined:core=>{
          if(session!==current.current)return;
          if(s.phase==="bill"&&s.retry===null){
            rebook(core);
          }else{setNextCore(core);setPage("new")}
        }}/>}
      {page==="clock"&&<ClockChallenge english={english} reduce={reduce} initialCore={s.machine.core}
        onChoose={canFit?core=>{if(core!==s.machine.core)send({type:"core",core});setPage(null)}:undefined}
        onClose={()=>setPage(null)}/>}
      {page==="nextCore"&&<ClockChallenge english={english} reduce={reduce} initialCore={nextCore??s.machine.core}
        onChoose={core=>{setNextCore(core);setPage("new")}} onClose={()=>setPage("new")}/>}
      {page==="twins"&&<TwinChallenge english={english} reduce={reduce} onClose={()=>setPage(null)}/>}
      {page==="lesson"&&<WeldChallenge english={english} reduce={reduce} onClose={()=>setPage(null)}/>}
      {page==="machine"&&<Workshop {...props} focusSlot={focusSlot}/>}
      {page==="ledger"&&<>
        {faceSlip&&pins.length>0&&<WeldSlip s={s} t={t} pending={!!openSlip} ticket={faceSlip} marks={pins}/>}

        <EchoInvitation s={s} english={english}/>
        {matchLink}
        <h3>{t("本房累计","Room total")}　{total(s)} / {room.fee}</h3>
        {s.royalNotch&&<p>{t("第九盘 · 备用齿 · 旅费 −","#9 · Spare notch · Bag −")}{room.bet}</p>}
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

      {page==="cards"&&<KeyAlbum {...selection} cut={cut} cards={session.book.collection} english={english}
        invite={done&&!failed?core=>{setNextCore(core);setPage("new")}:undefined}/>}
      {reading&&<ChimeBoundary english={english} onBack={()=>setPage(null)}>
        <ChimeStory english={english} stage={stage} roomStep={roomStep} royal={page==="royal"} readOnly={failed}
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
        {s.retry===null&&<button className="c-gold" onClick={askRebook}>{t("改签 · 重新挑战此房","Rebook this room")} ›</button>}
        <button onClick={()=>{setPage(null);send({type:"leave"})}}>{t("退房 · 保留之前的房卡","Check out · keep earlier keys")}</button>
        <button onClick={()=>setPage(null)}>{t("回到机台，照常玩完","Return and finish playing")}</button>
      </>}
      {page==="new"&&<CheckIn english={english} core={nextCore??s.machine.core} stage={stage} song={song}
        pick={setNextCore} practice={()=>setPage("nextCore")} start={restart}/>}
      </div>
    </HelpWindow>}
  </div>;
}
