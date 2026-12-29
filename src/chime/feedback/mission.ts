import { allowance, deficit, met, missingChance, preview as heldPreview, ROOMS, roomAt, twinSheet, type Stay } from "../campaign";
import type { T } from "../copy";

export type PressingTier = "plain" | "silver" | "gold";
export function pressingTier(score:number):PressingTier|undefined {
  if(!Number.isFinite(score)||score<ROOMS[4].bet)return;
  return score>=180?"gold":score>=120?"silver":"plain";
}

// A recording is not its own reply. Freeze the first later match; neither
// a bigger prize nor the ticket eventually printed on the key replaces it.
export function gramophoneReadout(s:Stay,next:Stay=s){
  const {bet,tickets}=roomAt(s);
  const i=s.recording;
  const recorded=i===null?undefined:s.spins[i];
  const target=recorded?.payout??bet;
  const reply=i===null?undefined:s.spins.find((spin,j)=>j>i&&spin.payout>=target);
  const last=s.spins.at(-1);
  const candidate=!reply&&(s.phase==="ready"||s.phase==="rest")&&last&&last!==recorded&&last.payout>=bet
    ?last:undefined;
  const tooLate=!recorded&&!candidate&&s.spins.length>=tickets-1;
  // During motion the caller passes the same stay twice. Only an explicit
  // projection of the visible ticket can move the needle before banking.
  const preview=!reply&&!tooLate&&s.phase==="choose"&&s.pending&&next.room===s.room&&
    next.spins.length===s.spins.length+1 ?next.spins.at(-1):undefined;
  return {recorded,reply,target,candidate,preview,tooLate,deadline:tickets-1};
}

function recordingHint(s:Stay,next:Stay,t:T) {
  const {recorded,target,preview,deadline,tooLate}=gramophoneReadout(s,next);
  if(tooLate)return t("末盘不能录音","Too late to record");
  if(!preview)return null;
  const score=preview.payout;
  if(!recorded){
    if(preview.ordinal===deadline)return score>=target
      ?t("收下后录音，末盘再追","Bank, record, then match")
      :t("最后录音机会 · 差 ","Last chance to record · short ")+(target-score);
    const tier=pressingTier(score);
    if(!tier)return null;
    return (tier==="gold"?t("可录金版","Gold take"):tier==="silver"?t("可录银版","Silver take"):t("可录黑胶","Vinyl take"))+
      t(" · 再赢 ≥"," · Match ≥")+score;
  }
  if(score>=target){
    if(next.phase==="bill"){
      const gap=Math.max(0,deficit(next)-allowance(next));
      if(gap)return t("能追上 · 房费差 ","Match · fee short ")+gap;
    }
    return t("收下就追上第 "+recorded.ordinal+" 盘","Bank to match #"+recorded.ordinal);
  }
  if(next.phase==="bill")return t("最后一盘 · 还差 ","Final spin · short ")+(target-score);
  if(score>=roomAt(s).bet)return t("收下可改录为 ","Bank to lower target to ")+score;
  return null;
}

// A hint can explain the ticket on the glass. It must not inspect a reel's
// future stops or turn into a hidden policy which chooses a column for you.
export function twinHint(s:Stay,next:Stay,t:T):string|null {
  if(next.spins.length!==s.spins.length+1||s.room!==5||met(s))return null;
  const before=twinSheet(s), after=twinSheet(next);
  const ticket=next.spins.at(-1)!;
  const used=ticket.action!=="keep";
  if(next.phase==="bill"){
    const gap=Math.max(0,deficit(next)-allowance(next));
    if(after.count===2){
      if(gap)return t("双星齐 · 房费还差 "+gap,"Both stars · short "+gap);
      return t("双星齐 · 房费够了","Both stars · fee covered");
    }
    if(!after.count)return t("这盘拿不到星","No star on this spin");
    if(after.natural&&used&&!ticket.payout)return t("用齿没得分，试另一列","No prize · try another reel");
    return after.natural?t("最后一张 · 要用齿赢","Last ticket · win with notch"):
      t("最后一张 · 要原盘赢","Last ticket · win untouched");
  }
  if(next.spins.length<=3){
    if(!ticket.payout)return used?t("拨了没得分，不留星","No prize, no star"):null;
    if(after.firstNatural&&after.firstSpent)return t("两种都赢过 · 中场选一颗","Both won · pick one at break");
    if(!before.count)return used?t("收下点亮用齿星","Bank for a notch star"):t("原盘收下，点亮自然星","Bank for a natural star");
    return null;
  }
  if(missingChance(next)==="notch")return t("用齿没得分，之后没齿补星","No prize · last notch lost");
  if(missingChance(next)==="tickets")return t("还需两颗星，收下后只剩一张","Need both · one ticket left after");
  if(used&&s.pending&&ticket.payout>0&&before.count===1&&heldPreview(s,"keep").payout===ticket.payout){
    return before.natural?t("同分 · 这手补用齿星","Same score · Gain notch star"):
      t("同分 · 复原可补自然星","Same score · Cancel for natural star");
  }
  if(after.count===2)return t("收下，双星就齐了","Bank to light both stars");
  if(after.count>before.count)return used?t("得用齿星 · 再原盘赢","Notch star · next win untouched"):
    t("得自然星 · 再用齿赢","Natural star · next win with notch");
  return before.natural?t("要用齿得分，才有第二颗","Score with a notch for star 2"):
    before.spent?t("直接收下有分的原盘","Bank an untouched prize"):null;
}

export function taskHint(s:Stay,next:Stay,t:T){
  if(next.spins.length!==s.spins.length+1||met(s))return null;
  if(s.room===5)return twinHint(s,next,t);
  if(s.room===4)return recordingHint(s,next,t);
  if(s.room===0||s.room===1)return null;
  if(met(next))return t("✓ 收下就能完成委托","✓ Bank to finish the task");
  if(s.room===6&&s.royal.some(r=>met(next,r)&&!met(s,r)))
    return t("收下，点亮一张旧卡","Bank to light one key");
  // Panorama has its own live hint, including post-task stamps.
  return null;
}
