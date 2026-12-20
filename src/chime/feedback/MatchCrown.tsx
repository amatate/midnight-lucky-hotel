/** @jsxImportSource react */
import type { T } from "../copy";
import "./match-crown.css";

type Props={guest:number;rival:number;steady:boolean;t:T};

export function MatchCrown({guest,rival,steady,t}:Props){
  const metric=steady?t("达标次数","Hits ≥50"):t("最高分","Best spin");
  const description=steady?t("单盘至少 50 分的次数","Spins worth at least 50 points"):t("单盘最高分","Best single spin");
  const you=t("你","You"),akane=t("赤音","Akane");
  return <span className="match-crown" role="img"
    aria-label={description+t("：",": ")+you+" "+guest+t("，",", ")+akane+" "+rival}>
    <span className="match-crown-side"><span>{you}</span><strong>{guest}</strong></span>
    <span className="match-crown-event">{metric}</span>
    <span className="match-crown-side"><span className="match-crown-ribbon">{akane}</span><strong>{rival}</strong></span>
  </span>;
}
