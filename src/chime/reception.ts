import { roomAt } from "./campaign";
import { readSession } from "./journal";
import { openBook } from "./story/journal";

export function chimeWelcome(english:boolean) {
  const t=(zh:string,en:string)=>english?en:zh;
  const current=readSession();
  if(!current) return null;
  const {stay:s,book}=current;
  const room=roomAt(s), name=english?room.en:room.zh;
  const keys=book.collection.length;
  const ending=openBook(keys).journal.choices.ending;
  const greeting=ending==="night"&&(s.phase==="checkout"||s.room===6&&s.phase==="paid")?
    t("客人，今晚我九点下班。您看，老板亲手签的！","Dear guest, I get off at nine tonight. Look! The boss signed it herself."):
    s.phase==="checkout"&&!keys?t("客人，房间已经退了。那支笔我先替您收着。","All checked out. I'll keep that pen safe for you."):
    s.phase==="checkout"?
    t("客人，您退房时落了东西。听，房卡还在哼您挑的那一小节。","Dear guest, you left something behind. Listen. Your key is humming the bar you chose."):
    s.phase==="paid"&&s.room===6?
      ending==="dawn"?t("客人，早。竟然能在这儿跟您说声早……今天这杯咖啡算我的。","Good morning, dear guest. Never thought I'd get to say that here. Coffee's on me."):
        t("客人，我把大堂的灯留着了。带着七张房卡，下楼来听最后一声吧。","I left the lobby lights on. Bring all seven keys down for the last chime."):
    s.phase==="paid"?t("客人，刚烫好的卡还有点热。上楼前，贴在耳边听一听？","Still warm from the press. Care to listen before you head up?"):
    s.phase==="bill"?t("客人，您的账单还在我手里。咱们一起对一遍？","I have your bill right here. Shall we check it together?"):
    s.phase==="rest"?t("客人，工房还亮着灯。刚才那三盘，换个零件会怎么样呢？","The workshop is still lit. What if you fit a different part?"):
    t("客人，"+name+"的钥匙还在老地方。我替您数过了，桌上还剩 "+(room.tickets-s.spins.length-Number(!!s.pending))+" 张转券。","Your "+name+" key is right here. You have "+(room.tickets-s.spins.length-Number(!!s.pending))+" tickets left.");
  return {greeting,keys,name,checkout:s.phase==="checkout"};
}
