import { ROOMS, total } from "../campaign";
import { title, translateFor } from "../copy";
import type { Session } from "../journal";

// Derived from the replay only. Neither backup format stores display fields.
export function describeStay({stay,book}:Session) {
  return {
    type:"stay" as const, room:stay.room, seed:stay.seed, cards:book.collection.length,
    turn:stay.spins.length, revision:book.revision, core:stay.machine.core, total:total(stay),
    pending:!!stay.pending, gear:stay.gear, last:stay.spins.at(-1)?.action
  };
}
export type StaySummary=ReturnType<typeof describeStay>;

export function summarizeStay(info:StaySummary,english:boolean) {
  const t=translateFor(english),room=ROOMS[info.room]!;
  const {turn,cards,last}=info;
  const move=last===undefined?"":last==="keep"?t("原盘","held"):last==="chime"?t("敲钟","rang"):
    t("拨第"+(last+1)+"轮","nudged reel "+(last+1));
  return [
    t(room.zh,room.en),title(t,info.core),t("房账 "+info.total,"Room total "+info.total),
    t("已收 "+turn+" 转",turn+" spin"+(turn===1?"":"s")+" banked")+(move?t("（"+move+"）"," ("+move+")"):""),
    info.pending?t("第 "+(turn+1)+" 转待收","Spin "+(turn+1)+" pending"):"",
    info.gear?t("有齿","Notch ready"):t("已用齿","Notch used"),
    t(cards+" 张卡",cards+" key"+(cards===1?"":"s")),t("种子 ","Seed ")+info.seed,"#"+info.revision
  ].filter(Boolean).join(" · ");
}
