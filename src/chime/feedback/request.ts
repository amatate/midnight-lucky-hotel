import {symbolLabels} from "@/app/labels";
import {matchedRequest,roomAt,type Stay,type Ticket,type RequestNote} from "../campaign";
import {title,type T} from "../copy";
import {stamps} from "./status";

const shortNames:Partial<Record<RequestNote["part"],string>>={
  warmth:"Afterglow",echo:"Voice",hymn:"Chapel",twins:"Twin"
};

export function requestKey(note:RequestNote,t:T){
  const [zh,en]=stamps[note.part];
  return t(zh,shortNames[note.part]??en);
}

export function requestCue(note:RequestNote,t:T,english:boolean){
  const where=t(["左","中","右"][note.reel]+"列",["left","middle","right"][note.reel]!);
  const symbol=symbolLabels(english)[note.symbol];
  const part=title(t,note.part);
  return t(where+"任一格出"+symbol+" → 加选"+part,symbol+" anywhere on "+where+" → "+part);
}

// The lever still costs one ticket. This is a preview of the default fitting,
// not extra points for matching an icon or a promise to install the part.
export function requestPerk(s:Stay,note:RequestNote,t:T) {
  const b=roomAt(s).bet;
  switch(note.part){
    case "twins":return t("留樱桃线多攒一格","Keep cherries: extra jam");
    case "lacquer":return s.machine.core==="kitchen"?
      t("拨入水果可补铃线","Nudge fruit to finish bells"):
      t("水果线中间的水果变铃","Paint middle fruit into a bell");
    case "supper":return (s.machine.meal==="fruit"?t("首条水果线","First fruit line"):t("首条非水果线","First non-fruit line"))+" +"+6*b/10;
    case "curtain":return t("同盘两线以上","2+ lines together")+" +"+6*b/10;
    case "warmth":return t("留空盘，下次基础线","Keep a miss, next base line")+" +"+4*b/10;
    case "pastry":return t("开罐后拨入水果变百搭","After jar: nudge fruit to Wild");
    case "echo":return t("改图案多出新线","New line after a change")+" +"+b;
    case "infection":return t("留三真柠檬线永久传染","Keep 3 real lemons to spread");
    case "sugar":return t("回收三次","3 salvages")+" +"+2*b;
    case "rivet":return t("拨出的图案能补空成线","Pin outgoing tile to fill a line");
    case "watchmaker":return t("回收时空白补成铃","Salvage: blank to bell");
    case "hymn":return t("铃线让下盘首个7变百搭","Bells: next spin’s first 7 is Wild");
  }
}

export function requestReceipt(ticket:Ticket,t:T,pending=false) {
  if(!ticket.request)return null;
  if(pending)return matchedRequest(ticket)?t("收下就能加选","Bank to add ")+title(t,ticket.request.part):
    t("同列没出现 · 点单未中","No match on that reel");
  return matchedRequest(ticket)?t("点单成功 · 加选","Matched · Offer: ")+title(t,ticket.request.part):
    t("这列没接上 · 点单未中","No match for this request");
}
