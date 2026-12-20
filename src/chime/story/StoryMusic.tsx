/** @jsxImportSource react */
import { useState } from "react";
import { RoomBackdrop } from "@/app/components/CabinetArtwork";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import { ROOMS, type KeyCard, type Print, type Task } from "../campaign";
import { translateFor } from "../copy";
import { BAR_MS, INTRO_MS, noteName, renderKeys, scoreKey } from "../keepsakes/melody";
import { usePlayer } from "../keepsakes/usePlayer";
import type { Choices } from "./script";

type MusicProps = { english: boolean; sound: Choices["sound"] };

export function RoyalView({ english, cards, selected, sound, concert }: MusicProps & {
  concert?: readonly KeyCard[] | undefined; cards: readonly KeyCard[]; selected: readonly Task[];
}) {
  const t = translateFor(english);
  const { play, stop, position, quiet } = usePlayer(true);
  const [mix,setMix] = useState(false);
  const canMix = concert && JSON.stringify(concert)!==JSON.stringify(cards);
  const live = concert && !mix;
  const order = [...(live ? concert : cards)].sort((a,b) => a.room - b.room);
  return <div className="cs-suite" data-own-sound="">
    <RoomBackdrop tier={6}/>
    {canMix ? <div className="cs-sources">
      {[false,true].map(arranged => <button type="button" key={String(arranged)} aria-pressed={mix===arranged}
        onClick={()=>{if(mix!==arranged){stop();setMix(arranged);}}}>
        {arranged?t("我的合奏","My arrangement"):t("当晚实录","Live take")}
      </button>)}
    </div> : <strong>{live?t("当晚实录","Live take"):t("我的合奏","My arrangement")}</strong>}
    {selected.length!==2&&<p>{t("旧账上没写那两张委托，唱机里还留着您的曲子。","The old ledger lost the names of your tasks. The player still has your tune.")}</p>}
    <div className="cs-pair">
      {selected.map(room => {
        const k = order.find(c => c.room === room);
        const name = t(ROOMS[room].zh, ROOMS[room].en);
        return <button type="button" key={room} disabled={!k}
          aria-pressed={position?.card.room === room}
          onClick={() => k && (position?.card.room === room ? stop() : play([k], false, sound))}>
          <strong>{name}</strong>
          {k ? <>
            <span className="cs-stops">{k.spin.grid.flatMap((col,x) => col.map((sym,y) =>
              <img key={x*3+y} alt="" style={{gridColumn:x+1, gridRow:y+1}}
                src={import.meta.env.BASE_URL+"art/reels/"+sym+"-v2.webp"}/>))}</span>
            <span>#{k.spin.ordinal} · +{k.spin.payout}</span>
          </> : <span>{live?t("借用纹样","On loan"):t("旧卡 · 未留盘面", "Old key · No print")}</span>}
        </button>;
      })}
    </div>
    <div className="cs-slots" aria-hidden="true">{ROOMS.map((_,room) =>
      <span key={room} data-owned={order.some(c => c.room === room)} data-on={position?.card.room === room}>
        {room + 1}
      </span>)}</div>
    {order.length > 0 && <button className="cs-listen" type="button"
      onClick={() => position ? stop() : play(order, true, sound)}>
      {position ? t("停止 · ", "Stop · ") + t(ROOMS[position.card.room]!.zh, ROOMS[position.card.room]!.en)
        : (quiet ? t("看谱 · ", "Follow · ") : t("连播 · ", "Play all · ")) + order.length + t(" 张房卡", " keys")}
    </button>}
  </div>;
}

// A live recording and a later embossing need not be the same spin. Use the
// actual recorded stop order, but let Celeste pull back for the final beat.
export function celesteTake(key: KeyCard, sound: Choices["sound"]) {
  const take = renderKeys([key], sound);
  const end = Math.floor((INTRO_MS + 2 * BAR_MS / 3) * SAMPLE_RATE / 1000);
  const fade = Math.round(.08 * SAMPLE_RATE);
  for (let i = 0; i < fade; i++) take[end - fade + i] = take[end - fade + i]! * (1 - i / fade);
  take.fill(0, end);
  return take.subarray(0, Math.ceil((INTRO_MS + BAR_MS) * SAMPLE_RATE / 1000));
}

function asKey(spin: Print): KeyCard {
  return {room:4, spin, total:spin.payout, topup:0};
}

export function RecordedBar({spin, sound, english, recorded, reply}: MusicProps & {
  spin:Print; recorded:boolean; reply?: Print | undefined;
}) {
  const t = translateFor(english);
  const key = asKey(spin);
  const {play, stop, position, quiet} = usePlayer(true,(keys,intro) =>
    keys.length===1 ? celesteTake(keys[0]!,intro) : renderKeys(keys,intro));
  const notes = scoreKey(position?.card ?? key).notes;
  const beat = position ? Math.floor(position.note/3) : -1;
  const active = position?.card.spin.ordinal;
  return <div className="cs-record" data-own-sound="">
    <strong>{recorded ? t("留声录音", "Recording") : t("房卡留声", "Key print")} · #{spin.ordinal}</strong>
    {reply&&<div className="cs-grooves">
      <span data-on={active===spin.ordinal}>{t("录下","Take")} #{spin.ordinal} · +{spin.payout}</span>
      <span data-on={active===reply.ordinal}>{t("追上","Answer")} #{reply.ordinal} · +{reply.payout}</span>
    </div>}
    <div>{[0,1,2].map(i => <span key={i} data-on={i===beat}>
      {i===2&&!position?.all ? t("空拍", "Rest") : notes.slice(i*3,i*3+3).map(n => noteName(n.midi)).join(" ")}
    </span>)}</div>
    <div className="cs-sources">
      <button type="button" onClick={()=>position&&!position.all?stop():play([key],false,sound)}>
        {position&&!position.all ? t("停止", "Stop") : quiet ? t("跟着看谱", "Follow score") : t("听这一转", "Hear this spin")}
      </button>
      {reply&&<button type="button" onClick={()=>position?.all?stop():play([key,asKey(reply)],true,sound)}>
        {position?.all ? t("停止","Stop") : quiet ? t("看两盘谱","Follow both") : t("听两盘","Hear both")}
      </button>}
    </div>
    {reply&&<small>{t("瑟蕾丝：唱片上有两道针脚。第一道是你落的，第二道，是你追上自己的地方。","Celeste: Two grooves. You cut the first one. The second is where you caught up with yourself.")}</small>}
  </div>;
}
