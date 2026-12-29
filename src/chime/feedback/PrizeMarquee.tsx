/** @jsxImportSource react */
import type { Ticket } from "../campaign";
import { headliner, prizeTier, type Headliner } from "./prize-tiers";
import "./prize-marquee.css";

// Short enough to read before the next pull. No promise of a future win,
// separate pool, extra payout or signature: only react to the booked slip.
const cheers={
  kitchen:[["刚刚好！","Just right!"],["甜得冒泡！","So sweet!"],["碰杯，客人！","Cheers!"]],
  security:[["漂亮！","Nice!"],["这手够狠！","What a play!"],["这回你赢了！","You win!"]],
  repair:[["转得真顺！","So smooth!"],["火花四溅！","Sparks!"],["整层都亮了！","All lit up!"]],
  chapel:[["听见了吗？","Hear that?"],["钟声好美。","Pure music."],["午夜齐鸣！","Midnight!"]]
} as const;
const level:Record<Headliner,number>={big:0,mega:1,jackpot:2};

type Props={
  ticket:Ticket; bet:number; english:boolean; light:boolean;
  reduce:boolean; onSkip:()=>void;
};

// The parent mounts this only for award/salute, never the pending preview.
// The whole engraved plate is a single skip target; it has no command port.
export function PrizeMarquee({ticket,bet,english,light,reduce,onSkip}:Props) {
  const tier=prizeTier(ticket,bet);
  if(reduce||!headliner(tier))return null;
  const label=tier.toUpperCase();
  const factor=Number((ticket.payout/bet).toFixed(2));
  const line=cheers[ticket.before.core][level[tier]]![english?1:0];
  return <>
    <span className="pm-cheer" aria-hidden="true">{line}</span>
    <div className="pm-stage" data-tier={tier} data-quiet={light||undefined}>
      <span className="pm-call" role="status">{label} · {english?"Banked ":"已收 "}{ticket.payout}</span>
      <button type="button" className="pm-skip" data-own-sound=""
        aria-label={english?"Skip celebration":"跳过演出"} onClick={onSkip}>
        <span className="pm-name" aria-hidden="true">{label}<b>+{ticket.payout}</b></span>
        <span className="pm-rate" aria-hidden="true">{english?"Value":"券面"} ×{factor}
          <span>{english?"Skip":"跳过"} ››</span></span>
      </button>
    </div>
  </>;
}
