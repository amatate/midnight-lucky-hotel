/** @jsxImportSource react */
import { SymbolFace } from "@/app/components/SymbolFace";
import { symbolLabels } from "@/app/labels";
import { type KeyCard, ROOMS, type Stay } from "../campaign";
import { translateFor, type T } from "../copy";
import { echoLine } from "../story/echo-lines";
import { Portrait, speaker } from "../story/Portrait";
import { answers, callBelow, echoHint, needFor, unison } from "./echo";
import "./echo.css";

function Call({below,moment,english}:{below:KeyCard;moment:"invite"|"matched"|"farewell";english:boolean}){
  const t=translateFor(english);
  const {actor,text,expression}=echoLine(below.room+1,needFor(below),moment,t);
  return <div className="ce-host">
    <Portrait id="margin" actor={actor} english={english} expression={expression}/>
    <div><strong>{speaker(actor,english)} · {t("楼上的回音","Upstairs")}</strong>
      <p>{text}</p></div>
  </div>;
}

export function EchoInvitation({s,english}:{s:Stay;english:boolean}){
  const below=callBelow(s);
  if(!below||s.phase==="paid"||s.phase==="checkout")return null;
  const t=translateFor(english);
  const room=ROOMS[below.room]!;
  const center=below.spin.grid[1][1];
  const name=symbolLabels(english)[center];
  const together=s.spins.find(x=>unison(below,x));
  const hit=together??s.spins.find(x=>answers(below,x));
  const over=s.phase==="bill"&&!hit;
  return <section className="ce-invite">
    <Call below={below} english={english} moment={hit?"matched":over?"farewell":"invite"}/>
    <b>♪ {t("接拍 · 可选","Optional duet")}　{t(room.zh,room.en)} #{below.spin.ordinal}</b>
    <div>{hit?t("第 "+hit.ordinal+" 盘接上了。能上楼时，选音符票就能印下来。","Spin #"+hit.ordinal+" answers it. When you clear the room, print a marked spin."):
    over?t("这次没有接拍，不影响房费或上楼。","No duet this time. The fee and task are unchanged."):
    echoHint(below,t)+t("，结账时印下那一盘。只添一段二重奏，不影响通关。",". Print that spin at checkout. Only the music changes.")}</div>
    {!over&&<div className="ce-center"><SymbolFace symbol={center} decorative/>
      <span>{together?t("♬ 同心铃 · 两盘正中都是"+name+"，多响一声。","♬ Unison · "+name+" in both centers adds a chime."):
        t("接拍时正中也是"+name+"，就会多响一声同心铃。","Match the center ("+name+") on a duet for an extra chime.")}</span>
    </div>}
  </section>;
}

export function DuetControl({lead,reply,t,playing,onPlay,quiet,active}:{
  lead:KeyCard;reply:KeyCard;t:T;playing:boolean;onPlay:()=>void;quiet:boolean;active:boolean
}){
  const room=ROOMS[lead.room]!;
  return <button className="ce-play" onClick={onPlay} type="button" disabled={!active} aria-pressed={playing}>
    <span>{playing?t("■ 停止二重奏","■ Stop duet"):quiet?t("♫ 看二重奏","♫ Follow duet"):t("♫ 听二重奏","♫ Hear duet")}</span>
    <small>{unison(lead,reply.spin)&&t("同心铃 · ","Unison · ")}{t(room.zh,room.en)} #{lead.spin.ordinal} → #{reply.spin.ordinal}</small>
  </button>;
}

export function EchoAfterword({below,matched,english}:{below:KeyCard;matched:boolean;english:boolean}){
  return <aside className="ce-invite"><Call below={below} english={english} moment={matched?"matched":"farewell"}/></aside>;
}
