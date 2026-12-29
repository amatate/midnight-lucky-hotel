import type { Print, Stay } from "../campaign";
import type { Cut } from "../journal";
import type { T } from "../copy";
import { gramophoneReadout, pressingTier, type PressingTier } from "./mission";

export { pressingTier, type PressingTier };

export function recordName(tier:PressingTier,t:T){
  return tier==="gold"?t("金唱片","Gold record"):tier==="silver"?t("银唱片","Silver record"):t("黑胶唱片","Vinyl record");
}
export type Pressing = { tier: PressingTier; recorded: Print } & (
  | { status: "recorded"; reply: undefined }
  | { status: "matched" | "paid"; reply: Print }
);

/** Only the banked recording sets the grade. A match and even a payable
 * bill are provisional until this stay actually receives the room key. */
export function pressing(s:Stay):Pressing|undefined {
  if(s.room!==4)return;
  const {recorded,reply}=gramophoneReadout(s);
  if(!recorded)return;
  const tier=pressingTier(recorded.payout);
  if(!tier)return;
  if(!reply)return {tier,recorded,status:"recorded",reply:undefined};
  return {tier,recorded,status:s.cards.some(k=>k.room===4)?"paid":"matched",reply};
}

/** Use the journal's verified cutOf(session), never a KeyCard: the chosen
 * print can be unrelated to both takes, including on a selected B-side. */
export function paidPressing(cut:Cut|undefined):Pressing|undefined {
  if(!cut)return;
  const tier=pressingTier(cut.recorded.payout);
  if(!tier)return;
  return {tier,recorded:cut.recorded,status:"paid",reply:cut.reply};
}
