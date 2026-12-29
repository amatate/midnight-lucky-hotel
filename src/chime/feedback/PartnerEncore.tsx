/** @jsxImportSource react */
import type { Ticket } from "../campaign";
import { duoActors } from "../duo/duo";
import { Portrait, speaker } from "../story/Portrait";
import type { Core } from "../types";
import { partnerMotifs } from "./partner-cue";
import "./partner-encore.css";

const replies = {
  kitchen:  ["甜度刚好！", "So sweet!"],
  security: ["这手漂亮！", "Nice play!"],
  repair:   ["焊上啦！", "Welded!"],
  chapel:   ["合拍了。", "In tune!"],
} as const;

// The stamp covers at most the near two reels. Prefer empty corners even
// on diagonal wins; tuck against the rim if both outside rows are busy.
function corner(slip:Ticket) {
  const marks = [
    ...slip.lines.flatMap(line => line.cells),
    ...slip.effects.flatMap(effect => effect.cells ?? []),
  ];
  const candidates = [[0,0],[2,0],[0,2],[2,2]] as const;
  return candidates.map(([x,y]) => ({
    right: x === 2, bottom: y === 2,
    weight: marks.reduce((sum,[col,row]) => sum + (row !== y ? 0 : col === x ? 2 : col === 1 ? 1 : 0), 0),
  })).sort((a,b) => a.weight - b.weight)[0]!;
}

function BrassStaff({core}:{core:Core}) {
  const y = {67:22, 71:18, 74:14};
  return <svg className="cp-engraving" viewBox="0 0 44 32" aria-hidden="true" focusable="false">
    <path d="M2 10H42M2 14H42M2 18H42M2 22H42M2 26H42" stroke="currentColor" opacity=".44"/>
    {partnerMotifs[core].map(([ms,pitch],i) => (
      <g key={ms} transform={"translate("+(8+13*i)+" "+y[pitch]+")"}>
        <g className="cp-ink" style={{animationDelay:ms+"ms"}}>
          <ellipse rx="4" ry="2.85" transform="rotate(-22)"/>
          <path d="M3 0V-11" stroke="currentColor" strokeWidth="1.8"/>
        </g>
      </g>
    ))}
  </svg>;
}

export function PartnerEncore({slip,english,reduce}:{
  slip:Ticket; english:boolean; reduce:boolean;
}) {
  const core = slip.before.core;
  const actor = duoActors[core];
  const {right,bottom,weight} = corner(slip);
  const reply = replies[core][english ? 1 : 0];
  return <div className="cp-encore" data-quiet={reduce||undefined} data-right={right||undefined}
    data-bottom={bottom||undefined} data-tight={weight>0||undefined} role="status"
    aria-label={speaker(actor,english)+(english?" signed: ":"已签名：")+reply}>
    <div className="cp-ribbon" aria-hidden="true">
      <Portrait actor={actor} id="margin" expression={core==="chapel"||core==="security"?2:0} english={english}/>
      <span>{reply}</span>
      <div className="cp-brass"><BrassStaff core={core}/></div>
    </div>
  </div>;
}
