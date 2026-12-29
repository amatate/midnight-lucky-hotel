/** @jsxImportSource react */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { duoName } from "../duo/duo";
import type { Core } from "../types";
import { arrange, voiceOf } from "./band";
import { BandStand, switchNote } from "./BandStand";
import { RoomBackdrop } from "@/app/components/CabinetArtwork";
import { symbolLabels } from "@/app/labels";
import { RoyalSeals } from "../feedback/RoyalKeys";
import type { Task } from "../campaign";
import type { LineWin, RoomTier } from "@/core/types";
import { ROOMS, type KeyCard } from "../campaign";
import { title, translateFor, type T } from "../copy";
import { openBook } from "../story/journal";
import { NightPost } from "./NightPost";
import { samePrint, type Book, type Cut, type Duet } from "../journal";
import { RecordSide } from "./RecordSide";
import { Portrait, speaker } from "../story/Portrait";
import { findPartner, pairs, unison } from "./echo";
import { DuetControl, EchoAfterword } from "./EchoPanel";
import { inscription } from "./inscription";
import type { Choices } from "../story/script";
import { noteName, scoreKey } from "./melody";
import { usePlayer } from "./usePlayer";
import "./album.css";

const lines: Record<LineWin["lineId"], [string, string]> = {
  top: ["上排", "Top"], middle: ["中排", "Middle"], bottom: ["下排", "Bottom"],
  "diagonal-down": ["左上至右下", "Downward diagonal"], "diagonal-up": ["左下至右上", "Upward diagonal"]
};
const voices: Record<Score["instrument"], [string, string]> = {
  felt: ["绒锤琴", "Felt piano"], glass: ["玻璃瓶", "Glass"], bronze: ["教堂低钟", "Chapel bell"],
  silver: ["焊铃", "Silver bell"], iron: ["废铁片", "Scrap metal"]
};
const roomName = (room: number, t: T) => t(ROOMS[room]!.zh, ROOMS[room]!.en);
const serial = (room: number) => "0" + (room + 1);


interface PrintProps { card: KeyCard; english: boolean }
interface Selection {
  selectedSong?:readonly KeyCard[]|undefined;
  invite?:((core:Core)=>void)|undefined;
  cut?:Cut|undefined;
  post?:Book["post"];
  royalPair?:readonly Task[]|undefined;
  below?:KeyCard|undefined;
  duets?:readonly Duet[]|undefined;
  onChoose?:((room:number,earlier:boolean)=>void)|undefined;
}
interface AlbumProps extends Selection { cards: readonly KeyCard[]; english: boolean }
type Score = ReturnType<typeof scoreKey>;

function Imprint({ card, score, note, english }: PrintProps & { score: Score; note: number }) {
  const t = translateFor(english);
  const { spin, room } = card;
  const mark=inscription(card,t);
  const labels = symbolLabels(english);
  const text = spin.grid.map(column => column.map(s => labels[s]).join(", ")).join(" / ");
  const action = spin.action === "keep" ? t("原盘", "Held") : spin.action === "chime" ? t("敲钟", "Rang the bell")
    : t("拨第", "Nudged reel ") + (spin.action + 1) + t("轮", "");
  return <article key={room} className="ck-card" data-floor={room} aria-label={roomName(room, t)}>
    {room > 0 && <RoomBackdrop tier={room as RoomTier}/>}
    <div className="ck-label">
      <span className="ck-serial">№ {serial(room)} <span>·</span> MIDNIGHT</span>
      <b>{roomName(room, t)}</b>
      <span>#{spin.ordinal} · {action}</span>
      <strong>+{spin.payout}</strong>
      <span className="ck-turn-hint">↻ {speaker(mark.actor,english)}{t("的留言","’s note")}</span>
    </div>
    <div className="ck-imprint" role="img" aria-label={t("三列图案：", "Reels: ") + text}>
      <svg viewBox="0 0 90 90" focusable="false" aria-hidden="true">
        {spin.lines.map(win => <polyline key={win.lineId} data-line={win.lineId}
          points={win.cells.map(([x, y]) => (x * 30 + 15) + "," + (y * 30 + 15)).join(" ")} />)}
      </svg>
      {score.notes.map(({x,y,symbol,accent}, i) => <span key={x * 3 + y}
        style={{gridColumn:x + 1, gridRow:y + 1}} data-accent={accent} data-note={i === note}>
        <img src={import.meta.env.BASE_URL + "art/reels/" + symbol + "-v2.webp"} alt="" draggable={false}/>
      </span>)}
    </div>
  </article>;
}

function CardBack({card,english,royalPair,street}:PrintProps & Pick<Selection,"royalPair"> & {street:readonly LineWin["lineId"][]|undefined}) {
  const t=translateFor(english);
  const {actor,expression,text,heading}=inscription(card,t);
  return <article className="ck-postcard" data-floor={card.room} aria-label={heading}>
    <div>
      <Portrait actor={actor} expression={expression} english={english} id="margin"/>
      <small>{speaker(actor,english)}</small>
    </div>
    <div>
      <strong>{heading}</strong>
      <p>{text}</p>
      {card.room===6&&royalPair?.length===2&&<RoyalSeals t={t} selected={royalPair}/>}
      <small>№ {serial(card.room)} · #{card.spin.ordinal}　↻ {t("翻回正面","Turn over")}</small>
    </div>
    {card.room===2&&<NightPost paid lit={street} t={t} spin={card.spin}/>}
  </article>;
}

function Takes({duet,latest,earlier,t,select,choose,active}:{
  duet:Duet; latest:KeyCard; earlier:boolean; t:T; active:boolean;
  select:(earlier:boolean)=>void; choose?:((room:number,earlier:boolean)=>void)|undefined
}){
  const current=duet.useEarlier===earlier;
  return <div className="ck-takes" role="group" aria-label={t("对照两次录音","Compare recordings")}>
    {([true,false] as const).map(old=>{
      const take=old?duet.earlier:latest;
      const selected=old===duet.useEarlier;
      return <button key={String(old)} type="button" disabled={!active} aria-pressed={earlier===old} onClick={()=>select(old)}>
        {selected&&<b><span className="ck-reader">{t("合奏中 · ","In song · ")}</span><span aria-hidden="true">♪ </span></b>}{old?t("旧版","Older"):t("新版","Latest")} · +{take.spin.payout}
      </button>;
    })}
    {choose&&<button type="button" disabled={!active||current} onClick={()=>choose(latest.room,earlier)}>
      {current?t("已入合奏","In song"):t("选入合奏","Use take")}
    </button>}
  </div>;
}

function Receipt({ card, english }: PrintProps) {
  const t = translateFor(english);
  const { spin, total, topup } = card;
  const fee = ROOMS[card.room]!.fee;
  return <details className="ck-receipt">
    <summary>{t("卡背 · 连线与账单", "On the back · Lines & bill")}</summary>
    <div>{spin.lines.map(win => t(...lines[win.lineId]) + " · " + symbolLabels(english)[win.symbol]).join(" / ") ||
      t("这盘没有连线", "No line on this spin")}</div>
    {spin.effects.map(e => <div key={e.source}>{title(t, e.source)}<b>{e.amount ? "+" + e.amount : t("触发", "Triggered")}</b></div>)}
    <div className="ck-sum">{t("这一转到账", "This spin")}<b>+{spin.payout}</b></div>
    <div>{t("本房总收入（含这一转）", "Room total (includes this spin)")}<b>{total}</b></div>
    <div>{t("房费", "Room fee")}<b>−{fee}</b></div>
    <div className="ck-sum">{topup ? t("旅费补差", "From bag") : t("存入旅费", "To bag")}
      <b>{topup ? "−" + topup : "+" + (total - fee)}</b></div>
  </details>;
}

function Sleeve({ choices, t }: { choices: Choices; t: T }) {
  return <div className="ck-sleeve">
    <span>{t("共用封套 · 起奏 · ", "Album sleeve · Intro · ")}{choices.sound === "click" ? t("拉杆咔嗒", "Lever click") :
      choices.sound === "bell" ? t("铃铛叮当", "Bell chime") : t("机芯轻响", "Clockwork")}</span>
    {choices.sleeve === "line" && <i aria-label={t("客人画的线", "A line drawn by the guest")} role="img"/>}
    {choices.sleeve === "ink" && <em>{t("赤音题字", "Lettered by Akane")}</em>}
    {choices.signature && <span>{choices.signature === "together" ? t("客人 & 赤音", "Guest & Akane")
      : t("客人与赤音 · 各签一页", "Guest & Akane · Separate pages")}</span>}
  </div>;
}

function Rack({ cards, english, selected, onSelect }: AlbumProps & {selected?: number | undefined; onSelect: (room:number) => void}) {
  const t = translateFor(english);
  return <>
    <div className="ck-head"><b>{t("酒店夜曲", "Hotel nocturne")}</b><span>{cards.length} / {ROOMS.length}</span></div>
    <div className="ck-rack" role="group" aria-label={t("选一张房卡", "Choose a key")}>
      {ROOMS.map((_, room) => {
        const owned = cards.some(card => room === card.room);
        return <button key={room} type="button" disabled={!owned} aria-pressed={room === selected}
          aria-label={roomName(room,t) + (owned ? "" : t(" · 未收藏", " · Not collected"))}
          data-floor={room} onClick={() => onSelect(room)}>
          <span aria-hidden="true">{owned ? "◆" : "◇"}</span>{serial(room)}
        </button>;
      })}
    </div>
  </>;
}

function Player({cards, english, album, active=true, duets, onChoose, below, royalPair, post, cut,selectedSong,invite}:AlbumProps & {album:boolean; active?:boolean}){
  const t = translateFor(english);
  const { position, play, stop, quiet } = usePlayer(active);
  const [selected,setSelected]=useState<number>();
  const [compare,setCompare]=useState<boolean>();
  const [back,setBack]=useState(false);
  const findDuet=(room:number)=>duets?.find(d=>d.earlier.room===room);
  const [showBand,show]=useState(false);
  const launch=useRef<HTMLButtonElement>(null);
  const returning=useRef(false);
  useLayoutEffect(()=>{
    if(!showBand&&returning.current)launch.current?.focus();
    returning.current=showBand;
  },[showBand]);
  const plan=useMemo(()=>arrange(cards,duets),[cards,duets]);
  const {song,band,changes}=plan;
  // Duets play the two keys without changing the card being inspected.
  const cursor=position?.echo?null:position;
  const room=cursor?.card.room??selected;
  const latest=cards.find(c=>c.room===room)??cards.at(-1);
  const duet=latest&&findDuet(latest.room);
  const earlier=cursor?cursor.card===duet?.earlier:compare??(album&&!!duet?.useEarlier);
  const card=earlier&&duet?duet.earlier:latest;
  const score=useMemo(()=>card&&scoreKey(card),[card]);
  const lead=card&&(album
    ? findPartner(card,song,[...cards,...(duets??[]).map(d=>d.earlier)])
    : !earlier&&pairs(below,card)?below:undefined);
  const playingSolo=position&&!position.echo&&!position.all;
  function browse(room:number,old?:boolean) {
    stop();
    setSelected(room);
    setCompare(old);
    setBack(false);
  }
  // Re-read after dismissing the story over a paid card. No story or
  // collection changes are made by looking at a card or playing a record.
  const choices = useMemo(() => active ? openBook(0).journal.choices : {}, [active]);
  const note = position?.echo&&position.card===lead?-1:position?.note??-1;
  const playingScore=position?.echo?scoreKey(position.card):score;
  if(album&&showBand)return <BandStand plan={plan} english={english} sound={choices.sound}
    back={()=>show(false)} invite={invite} inspect={(id,old)=>{browse(id,old);show(false)}}/>;
  const voice=card&&voiceOf(card.spin);
  const switchLabel=card&&duet&&duet.useEarlier!==earlier&&switchNote(selectedSong??song,card,t);
  return <div className="ck-player" data-album={album} aria-hidden={!active||undefined}>
    {album&&cards.length>0&&<button ref={launch} className="ck-show" type="button" onClick={()=>{stop();show(true);}}>
      <b>♫ {t("房卡乐队","Key band")} {band.length}/4</b>
      <small>{changes.length?t("有可换的声部","Try a swap"):band.length===4?t("四人同台","Full band"):t("看阵容","Lineup")} ›</small>
    </button>}
    {album && <Rack cards={cards} selected={card?.room} english={english} onSelect={room=>browse(room)}/>}
    {card && score ? <>
      {duet&&latest&&<Takes duet={duet} latest={latest} earlier={earlier} t={t}
        select={old=>browse(latest.room,old)} choose={onChoose?(id,old)=>{stop();onChoose(id,old)}:undefined} active={active}/>}
      {switchLabel&&<div className="ck-switch" role="status">{switchLabel}</div>}
      <div className="ck-flip" data-back={back||undefined}>
        {back?<CardBack card={card} english={english} street={earlier?post?.earlier:post?.latest} royalPair={earlier?undefined:royalPair}/>:
          <Imprint card={card} english={english} score={score} note={note}/>}
        <button type="button" className="ck-turn" disabled={!active}
          aria-label={back?t("翻回正面","Show key"):t("翻看留言","Read the inscription")}
          onClick={()=>{stop();setSelected(card.room);setCompare(earlier);setBack(!back)}}/>
      </div>
      <div className="ck-caption">
        <span aria-live="polite" aria-atomic="true">
          {position && roomName(position.card.room, t) + " · "}{t(...voices[playingScore!.instrument])}
          {voice&&!position&&<span className="ck-voice"> · {duoName(voice,t)}{!switchLabel&&(!duet||duet.useEarlier===earlier)?t("入选"," in song"):""}</span>}
        </span>
        {quiet && <span>{t("静音 · 看谱", "Muted · Visual score")}</span>}
      </div>
      <div className="ck-roll" role="img" aria-label={t("乐谱：", "Score: ") + playingScore!.notes.map(n => noteName(n.midi)).join(", ")}>
        {playingScore!.notes.map((n, index) => <span key={index} data-note={index === position?.note} data-accent={n.accent}>
          {noteName(n.midi)}
        </span>)}
      </div>
      <div className="ck-controls" data-own-sound="">
        <button type="button" disabled={!active} onClick={() => {setBack(false);setSelected(card.room);setCompare(earlier);if(playingSolo)stop();else play([card],false,choices.sound)}}>
          {playingSolo ? t("■ 停止", "■ Stop") : quiet ? t("▶ 看谱", "▶ Follow score") : t("▶ 听这张", "▶ Play key")}
        </button>
        {cards.length > 1 && <button type="button" disabled={!active} onClick={() => {setBack(false);if(position?.all)stop();else play(song,true,choices.sound)}}>
          {position?.all ? t("■ 停止连播", "■ Stop all") : t("连播 ", "Play all · ") + cards.length + t(" 张", "")}
        </button>}
      </div>
      {cut&&card.room===4&&!earlier&&<RecordSide cut={cut} t={t} active={active} stopKey={stop}/>}
      {lead&&<DuetControl lead={lead} reply={card} active={active} quiet={quiet} t={t}
        playing={!!position?.echo} onPlay={()=>{
          if(position?.echo){stop();return;}
          setSelected(card.room);setCompare(earlier);setBack(false);
          play([lead,card],false,choices.sound,true);
        }}/>}
      {album && <>
        <div className="ck-hint">{t("一轮一拍，拨过的那列从下往上读。金线上的音更响。", "One beat per reel. A nudged reel reads upwards. Gold lines play louder.")}</div>
        <Sleeve t={t} choices={choices}/>
      </>}
      {duet&&<small className="ck-take-tip">{t("♪ 合奏版会保留。只有烫印不同的新卡，才会替换另一版。","♪ stays in your song. Only a different print replaces the other take.")}</small>}
      <Receipt card={card} english={english}/>
      {album&&lead&&<EchoAfterword below={lead} matched english={english}/>}
    </> : <div className="ck-empty">{t("付清房费，挑一盘印在卡背。每张卡，都是这首曲子的一小节。",
      "Pay the room fee and pick a spin to stamp on the back. Each key adds one bar to your song.")}</div>}
  </div>;
}

export function KeyAlbum({ cards, english,...selection }: AlbumProps) {
  const order = useMemo(() => [...cards].sort((a, b) => a.room - b.room), [cards]);
  return <Player {...selection} cards={order} english={english} album/>;
}

export function EmbossedKey({card, english, active = true,...selection}: PrintProps & Selection & {active?:boolean}) {
  return <Player {...selection} key={card.room} cards={[card]} english={english} active={active} album={false}/>;
}

function printNotice(card:KeyCard, song:KeyCard, spare:KeyCard|undefined, t:T) {
  function label(take:KeyCard) {
    const voice=voiceOf(take.spin);
    return "#"+take.spin.ordinal+" +"+take.spin.payout+(voice?" · "+duoName(voice,t):"");
  }
  const keep=label(song);
  const repeat=samePrint(song,card);
  const first=repeat?t("重印合奏版 ","Reprinting your song take "):t("合奏保留 ","Keeping in song: ");
  const second=!spare
    ? repeat?t("不占新格。","No extra slot used."):t("新卡存入空位。","New print fills the spare slot.")
    : repeat?t("保留备用版 ","Keeping spare: ")+label(spare)
      : samePrint(spare,card)?t("重印备用版 ","Reprinting spare: ")+label(spare)
        : t("付款会替换备用版 ","Payment replaces spare: ")+label(spare);
  return <small role="status">{first}{keep}<br/>{second}</small>;
}

// Only a needle test. The actual key and its receipt come from the pay command.
export function PressPreview({card,previous,spare,below,active,english}:PrintProps&{
  below?:KeyCard|undefined;
  spare?:KeyCard|undefined;
  previous:KeyCard|undefined;active:boolean
}){
  const t=translateFor(english);
  const {position,play,stop,quiet}=usePlayer(active);
  const [sound]=useState(()=>openBook(0).journal.choices.sound);
  const now=position?.card??card;
  const score=scoreKey(now);
  const mark=inscription(now,t);
  const lead=pairs(below,card)?below:undefined;
  const solo=(take:KeyCard)=>position?.card.spin===take.spin&&!position.echo;
  const listen=(take:KeyCard)=>solo(take)?stop():play([take],false,sound);
  const label=(take:KeyCard)=>solo(take)?t("■ 停止","■ Stop"):quiet?t("看谱","Score"):t("试听","Hear");
  return <div className="ck-proof" data-own-sound="" data-echo={!!lead||undefined}>
    <span>{position?.echo?roomName(now.room,t)+" · #"+now.spin.ordinal+" · ":""}{speaker(mark.actor,english)} · {mark.heading}</span>
    <div className="ck-controls">
      <button type="button" disabled={!active} onClick={()=>listen(card)}>{label(card)} #{card.spin.ordinal}</button>
      {previous&&<button type="button" disabled={!active} onClick={()=>listen(previous)}>
        {label(previous)} · {t("合奏版","In song")}</button>}
      {lead&&<button type="button" className="ce-sample" disabled={!active} aria-pressed={!!position?.echo}
        onClick={()=>position?.echo?stop():play([lead,card],false,sound,true)}>
        {position?.echo?t("■ 停止二重奏","■ Stop duet"):unison(lead,card.spin)?t("♬ 同心铃","♬ Unison"):t("♪ 二重奏","♪ Duet")}</button>}
    </div>
    <div className="ck-roll" aria-hidden="true">{score.notes.map((n,i)=>
      <span key={i} data-note={position?.note===i} data-accent={n.accent}>{noteName(n.midi)}</span>)}</div>
    {previous&&printNotice(card,previous,spare,t)}
  </div>;
}
