import type { KeyCard, Print, Stay } from "../campaign";
import type { T } from "../copy";

type Move = Pick<Print, "action" | "payout">;

// Only the previous paid card in *this stay*. Short stays start without a call.
// An old album choice must never rewrite the player's live invitation.
export function callBelow(s:Stay) {
  return s.cards.find(k=>k.room===s.room-1);
}
export function needFor(key:KeyCard){
  return key.spin.action==="keep"?"spent":"held";
}
export function answers(key:KeyCard|undefined, spin:Move) {
  return !!key && spin.payout>0 && (spin.action==="keep")===(needFor(key)==="held");
}
export function pairs(first:KeyCard|undefined, reply:KeyCard):first is KeyCard {
  return !!first&&first.room+1===reply.room&&answers(first,reply.spin);
}
export function echoHint(key:KeyCard,t:T){
  return needFor(key)==="held"?t("原盘得分","Keep a winning roll"):t("拨动或敲钟得分","Score with a nudge or bell");
}
// A pairing in the album is a new arrangement, not a claim about an old stay.
// Prefer the chosen take, but never lose a duet if the spare is the one that fits.
export function findPartner(reply:KeyCard, song:readonly KeyCard[], takes:readonly KeyCard[]){
  return song.find(k=>pairs(k,reply))??takes.find(k=>pairs(k,reply));
}

export function unison(key:KeyCard,reply:Print){
  return answers(key,reply)&&key.spin.grid[1][1]===reply.grid[1][1];
}
