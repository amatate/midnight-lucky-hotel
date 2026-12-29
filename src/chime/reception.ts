import { roomAt } from "./campaign";
import { duoName } from "./duo/duo";
import { readSession } from "./journal";
import { openBook } from "./story/journal";

export function chimeWelcome(english:boolean) {
  const t=(zh:string,en:string)=>english?en:zh;
  const current=readSession();
  if(!current) return null;
  const {stay:s,book}=current;
  const room=roomAt(s), name=english?room.en:room.zh;
  const keys=book.collection.length;
  // The entry badge counts the album. Mio is holding only tonight’s keys.
  const key=s.cards.at(-1);
  const ending=key?.room===6?openBook(keys).journal.choices.ending:undefined;
  const partner=duoName(s.machine.core,t);
  const left=room.tickets-s.spins.length;
  const greeting=ending==="night"?
    t("客人，今晚我九点下班。您看，老板亲手签的！","Dear guest, I get off at nine tonight. Look! The boss signed it herself."):
    s.phase==="checkout"&&!s.cards.length?t("客人，房间已经退了。那支笔我先替您收着。","All checked out. I'll keep that pen safe for you."):
    s.phase==="checkout"?
    t("客人，您退房时落了东西。听，房卡还在哼您挑的那一小节。","Dear guest, you left something behind. Listen. Your key is humming the bar you chose."):
    s.phase==="paid"&&s.room===6?
      ending==="dawn"?t("客人，早。竟然能在这儿跟您说声早……今天这杯咖啡算我的。","Good morning, dear guest. Never thought I'd get to say that here. Coffee's on me."):
        t("客人，我把大堂的灯留着了。带上今晚的房卡，下楼来听最后一声吧。","I left the lobby lights on. Bring tonight’s keys down for the last chime."):
    s.phase==="paid"&&key?t("客人，您挑的第 "+key.spin.ordinal+" 盘，已经烫进房卡啦。上楼前，贴在耳边听听？",
      "Spin #"+key.spin.ordinal+" is on your key, dear guest. Care to listen before you head up?"):
    s.phase==="bill"?t("客人，您的账单还在我手里。咱们一起对一遍？","I have your bill right here. Shall we check it together?"):
    s.phase==="rest"&&!s.spins.length?t("客人，改签办好了。新券还没拆，先拿旧票试装？","All rebooked. Your new tickets are untouched. Try a part on the old slips?"):
    s.phase==="rest"?t("客人，工房还亮着灯。刚才那三盘，换个零件会怎么样呢？","The workshop is still lit. What if you fit a different part?"):
    s.pending?t("客人，"+name+"第 "+(s.spins.length+1)+" 盘还没收下。"+partner+"替您守着呢。",
      "Dear guest, spin #"+(s.spins.length+1)+" in "+name+" is ready to bank. "+partner+" saved your seat."):
    t("客人，"+partner+"在"+name+"等您。桌上还有 "+left+" 张转券。",
      partner+" is waiting in "+name+", dear guest. You have "+left+(left===1?" ticket":" tickets")+" left.");
  return {greeting,keys,name,checkout:s.phase==="checkout",
    feedback:{room:name,seed:s.seed,rules:s.rules}};
}
