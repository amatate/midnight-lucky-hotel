/** @jsxImportSource react */
import { MioPortrait } from "@/meta/MioPortrait";
import { allowance, cleared, lineCount, met, pair, recordMet, roomAt, twinSheet, total, windows, type Stay } from "../campaign";
import type { Carry } from "../feedback/carry";
import { feePlan } from "../feedback/FeePlan";
import { pressing } from "../feedback/pressing";
import { result } from "../feedback/match";
import { markName } from "../feedback/panorama";
import { rivalSlips } from "../feedback/rival";
import { answers, callBelow } from "../keepsakes/echo";
import { title, type T } from "../copy";
import { duoActors, qualifies } from "../duo/duo";
import { Portrait, role, speaker } from "./Portrait";
import type { Voice } from "./script";
import "./host.css";

interface Greeting {
  actor:Voice;
  text:string;
  expression?:0|1|2;
}

// The first Standard break is also the first chance to change partners.
// Changing the fitting must not hand credit for the old slips to the new core.
function firstBreak(s:Stay,margin:number,t:T):Greeting {
  const signed=s.spins.find(qualifies);
  if(!signed&&margin>=0)return {actor:"mio",expression:2,text:margin>0?t(
    "客人，房费够啦！剩下三张，挑个好听的声音留在卡上。多出的 "+margin+" 分，结账时归您。",
    "Fee covered! Three tickets to find a sound for your key. You’re "+margin+" points ahead."):
    t("客人，房费刚好够啦！剩下三张，挑个好听的声音留在卡上。","Fee covered exactly! Three tickets to find a sound for your key.")};
  const core=(signed??s.spins[0]!).before.core;
  if(!signed&&s.phase==="rest"&&core!==s.machine.core){
    const next=s.machine.core;
    const gap=t("还差 "+(-margin)+" 分，剩三盘。","Three spins, "+(-margin)+" points short. ");
    const lesson={
      kitchen:t("水果连线就直接收！再攒 "+(3-s.machine.fruit)+" 格，我就开果酱桶。",
        "Bank fruit lines untouched! My jam needs "+(3-s.machine.fruit)+" more marks."),
      security:t("拨齿、空白各算一份。凑两份，废料归我，分归你！",
        "One nudge and one blank. I get two scraps, you get the points!"),
      repair:t("拨进一颗铃。没连成铃线？我给它焊成百搭，管一盘！",
        "Nudge in a bell. No bell line? I’ll weld a Wild for this spin!"),
      chapel:t("嘘，空盘蓄一格。留着齿，满两格见 7 再敲钟。",
        "Shh. A miss adds one charge. Save the notch. At two, ring on a 7.")
    };
    return {actor:duoActors[next],text:gap+lesson[next],expression:next==="security"||next==="chapel"?2:0};
  }
  const n=signed?.ordinal;
  const line={
    kitchen: n?t("第 "+n+" 盘，签名旁边那点红是果酱。","That red dot by my name on #"+n+"? Jam.")
      :t("我的食谱也得先试味。","Even my recipes need a taste test."),
    security: n?t("第 "+n+" 盘我签了，废料也能拿分！","I signed #"+n+". Even scrap scores!")
      :t("空白算一份料，拨齿也算一份。","A blank’s one scrap. A nudge is another."),
    repair: n?t("第 "+n+" 盘签好了，墨水可没焊牢！","I signed #"+n+". Don’t smudge it!")
      :t("合不合适，机器说了算。","Let the machine do the talking."),
    chapel: n?t("第 "+n+" 盘，我在签名上添了颗音符。","I drew a note beside my name on #"+n+".")
      :t("休止也是一拍。","A rest counts as a beat, too.")
  };
  const cue=margin<0?t("还差 "+(-margin)+" 分，拿刚才三盘试装吧。"," Try a part on those three spins. Still "+(-margin)+" short.")
    :margin>0?t("比房费多 "+margin+" 分啦。试装一件？"," You’re "+margin+" over the fee. Try a part?")
    :t("房费够了，拿前三盘试试新零件？"," Fee covered. Test a part on those three?");
  return {actor:duoActors[core],text:line[core]+cue,expression:core==="security"||core==="chapel"?2:0};
}

// The street earns the stamp; only the pressed slip supplies the foil and the duet.
function nightMail(s:Stay,t:T):Greeting {
  const spin=s.cards.at(-1)!.spin;
  const lit=lineCount(s), gold=windows([spin]).length;
  const foil=!gold?t("一弯月牙","a crescent"):
    gold===1?t("一扇金窗","one gold window"):t(gold+" 扇金窗",gold+" gold windows");
  const address=lit>=4?markName(lit,t)+t("配"+foil+"。"," and "+foil+". "):
    t("对街亮了 "+lit+" 扇窗，信封上是"+foil+"。",lit+" lights across the street, "+foil+" on the envelope. ");
  const below=callBelow(s);
  if(!below)return {actor:"shiori",expression:1,text:address+t(
    "收件人？等她睡醒，我就知道了。","Who’s it for? I’ll know when she wakes.")};
  if(answers(below,spin))return {actor:"shiori",expression:2,text:address+t(
    "第 "+spin.ordinal+" 盘的回信，我踮着脚送。别吵醒花。",
    "I’ll tiptoe back to the Garden with #"+spin.ordinal+". The flowers are asleep.")};
  const reply=s.spins.find(slip=>answers(below,slip));
  return {actor:"shiori",expression:reply?1:0,text:address+(reply?
    t("第 "+reply.ordinal+" 盘接上了花园的回音，你却寄了第 "+spin.ordinal+" 盘。",
      "I heard #"+reply.ordinal+" answer the Garden. You mailed #"+spin.ordinal+" instead."):
    t("花园那封还没回？没关系，夜邮不催人。","No reply to the Garden? Night mail can wait."))};
}

// Speak to this stay, not the highest card in the permanent album.
// This is ambient conversation; it must never advance a letter or answer for a player.
export function greeting(s:Stay,t:T,inherited?:Carry):Greeting {
  const desk=(text:string,expression:0|1|2=0):Greeting=>({actor:"mio",text,expression});
  const fee=roomAt(s).fee;
  const margin=total(s)-fee;
  if(s.phase==="checkout"){
    if(s.cards.at(-1)?.room===6)return desk(t("客人，这次换我坐您旁边听。前台？有铃呀。","I’ll sit beside you this time. The desk? That’s what the bell is for."),2);
    return desk(s.cards.length
      ?t("客人，钥匙得还。录在房卡上的声音，您可以带走。","I need the key back, dear guest. The music on the card is yours.")
      :t("客人，别忙着走。您袖口还沾着一小片金箔呢。","Wait a moment. There’s a scrap of gold leaf on your cuff."),1);
  }
  if(s.phase==="bill"){
    if(s.room===2&&cleared(s))return desk(t("客人，夜景算房费里的。哪几扇窗烫金？您挑张票。","The view’s included, dear guest. Pick a slip for the gold leaf."),2);
    if(!met(s))return desk(s.retry===null?t("客人，委托那一栏还空着。先看看小票，再决定要不要改签吧。","The task box is still empty. Check the receipts before deciding whether to rebook."):
      t("客人，委托还差一步。小票我都留好了，随时可以翻看。","The task’s still open. I kept the slips for you."),1);
    if(margin<0)return desk(-margin<=allowance(s)
      ?t("旅费袋正好能补上差的 "+(-margin)+" 分。客人，要我替您数吗？","Your bag can cover the missing "+(-margin)+" points. Shall I count them out?")
      :allowance(s)>0?t("客人，旅费能补 "+allowance(s)+" 分。算进去还差 "+(-margin-allowance(s))+" 分。","Your bag covers "+allowance(s)+". That leaves "+(-margin-allowance(s))+" still to pay.")
      :t("这张账单我算了两遍。房费还差 "+(-margin)+" 分，客人。","I checked twice. You’re "+(-margin)+" points short of the fee."),1);
    return desk(t("客人，挑张想重听的吧。放心，换票不扣钱！","Pick a spin, dear guest. Changing your mind is free!"),2);
  }
  if(s.phase==="paid"){
    if(s.room===1){
      const pressed=s.cards.at(-1)!.spin;
      const first=s.spins.find(pair)!;
      return {actor:"akane",expression:2,text:pair(pressed)
        ?t("第 "+pressed.ordinal+" 盘，双灯！你把声音带走，我把灯画下来。","Both lamps on #"+pressed.ordinal+"! You keep the music. I’ll sketch the lights.")
        :t("我圈了第 "+first.ordinal+" 盘的双灯，你却选了第 "+pressed.ordinal+" 盘。借我听听？",
          "I circled both lights on #"+first.ordinal+". You picked #"+pressed.ordinal+" instead. Can I listen?")};
    }
    if(s.room===2)return nightMail(s,t);
    if(s.room===4){
      const take=pressing(s);
      if(take?.status==="paid")return {actor:"celeste",expression:2,text:take.tier==="gold"?
        t("金唱片！我把两盘的中心格，藏在最后两声里了。",
          "Gold. I signed the ending with the two centre tiles. Can you hear which ones?"):
        take.tier==="silver"?t("银唱片。听下面那一声，像不像有人在楼下跟着你哼？",
          "Silver. Hear that lower voice? Like someone humming along downstairs."):
        t("一盘唱，另一盘答。两道声音刻进黑胶，谁也没抢拍。","A call and an answer on vinyl. Neither came in a beat too soon.")};
    }
    if(s.room===5){
      const {natural,spent,pin}=twinSheet(s);
      const print=s.cards.at(-1)!.spin.ordinal;
      if(natural&&spent){
        const stars=t("自然星 #"+natural.ordinal+"，用齿星 #"+spent.ordinal+"。","Natural #"+natural.ordinal+", Notch #"+spent.ordinal+". ");
        const note=print===natural.ordinal?
          t("你选了 #"+print+"。我能挨着另一颗坐吗？","You chose #"+print+". May I sit by the other one?"):
          print===spent.ordinal?
          t("听，#"+print+" 那一下，像有人拉开了椅子。","Hear #"+print+"? It sounds like someone pulling up a chair."):
          t("你偏爱 #"+print+"？我再搬把椅子来。","You picked #"+print+"? I’ll fetch another chair.");
        return {actor:"iris",expression:print===natural.ordinal?1:2,text:
          (pin===null?t("下半才凑齐！","Both in the second half! "):"")+stars+note};
      }
    }
    const voices=[
      ["akane","我带了张练习票。上花园比一盘？分归我，灯归你。","I brought a practice slip. One round in the Garden? I get the points. You get the lights."],
      null, // Garden responds to the actual print above.
      null, // Shiori handles tonight’s night mail above.
      ["mio","预约号 1313？客人，您先别翻到最后一页。","Booking 1313? Please don’t turn to the last page yet."],
      ["celeste","唱针没坏。我空着这一拍，是在等楼下那位跟上来。","The needle’s fine. I left that beat open for someone downstairs."],
      ["iris","多搬一把椅子不收钱。别让澪知道我这么说。","No charge for the second chair. Don’t tell Mio I said that."],
      ["mio","皇家套房，一位。客人，记得带房卡下楼，我有件事想拜托您。","One guest in the Royal Suite. Bring your key downstairs. I have a favor to ask."]
    ] as const;
    const [actor,zh,en]=voices[s.room]!;
    return {actor,text:t(zh,en),expression:2};
  }
  if(!s.spins.length)return desk(t("客人，新券先别拆。旧票我留了三张，挑件东西试试？这次改装算我的。","Don’t open the new tickets yet! Try a part on three old slips. This refit’s on me."),2);
  if(s.room===0)return firstBreak(s,margin,t);
  if(s.room===1){
    const first=inherited?.first;
    if(s.phase==="rest"&&inherited&&first&&s.spins.slice(-3).includes(first)){
      const name=title(t,inherited.part);
      const bonus=first.effects.find(e=>e.source===inherited.part)!.amount;
      const claim=inherited.counted
        ?t(name+"独自点亮了机件灯！",name+" lit the device lamp all by itself!")
        :t(name+"总算出手了！",name+" finally kicked in!");
      const note=bonus?t("这 "+bonus+" 分可不是我让的。"," I didn’t give you those "+bonus+" points.")
        :t("它那行写着 0，我也给它画了圈。"," It says zero on that row. I circled it anyway.");
      return {actor:"akane",expression:2,text:"#"+first.ordinal+t("，",": ")+claim+note};
    }
    const spin=s.spins.find(pair);
    if(s.phase==="rest"&&s.spins.length===6){
      if(!spin)return {actor:"akane",text:t(
        "最后三盘。斜灯要不要转个向？绿线和机件同一盘亮，我才画圈。",
        "Last three. Turn the vine? I only circle a green win if a device lights up too.")};
      const {required}=feePlan(s);
      return {actor:"akane",expression:required?0:2,text:required?t(
        "双灯那张我收好了。最后三盘，挑件能多拿分的，别让澪来催账！",
        "I saved your double light. Three spins to earn the rest. Pick a part before Mio calls!"):t(
        "双灯有了，房费也有着落了。最后三盘，想给房卡留个什么声音？",
        "Both lamps and enough for the fee. Three spins to find a sound for your key. What’ll it be?")};
    }
    const part=spin?.effects.find(e=>!["lamp","base","recheck"].includes(e.source));
    if(spin&&part)return {actor:"akane",expression:2,text:t(
      "我圈了第 "+spin.ordinal+" 盘。斜灯和"+title(t,part.source)+"一起亮的那下，看清了吗？",
      "I circled spin "+spin.ordinal+". Did you see the vine and "+title(t,part.source)+" light up together?")};
    if(s.machine.core==="chapel"&&s.machine.omen===2)return {actor:"celeste",text:t("嘘，钟上满弦了。绿斜线亮、盘上又有 7，花一齿敲钟，我就跟上。","The bell’s ready. See a 7 with the green diagonal? Spend a notch to ring. I’ll join in.")};
    return {actor:"suzu",text:t("只亮绿灯可不算。让机件跟它同一盘亮，攒一格也行。","A green light alone won’t do. Trigger a device on the same spin. Even one charge counts.")};
  }
  if(s.room===2){
    const n=lineCount(s);
    return {actor:"shiori",expression:n>=4?2:0,text:
      n===5?t("整条街都醒了。嘘，别惊动前台那位。","The whole street’s awake. Shh. Don’t tell the front desk."):
      n===4?t("只剩一扇没亮。我先把日出那枚戳拿出来。","One dark window. I’ll get the sunrise stamp ready."):
      n>=2?t("地址写好了。还有三张票，想给信封添枚月亮吗？","There’s our address. Three slips left. A moon on the envelope?"):
      n?t("我认得这扇窗。换一排，或者沿楼梯斜着走？","I know that window. Try another row, or take the stairs diagonally?"):
      t("对街还黑着。三排窗，两道楼梯，照亮两处就能写地址。","The street’s dark. Three rows, two stairways. Light any two for an address.")};
  }
  if(s.room===3){
    const opponent=rivalSlips(s);
    const {lead}=result(s.spins,opponent,s.contract,roomAt(s).bet);
    return {actor:"akane",expression:lead>0?2:0,text:
      s.changed?t("说好，旧分不擦。换支红笔，圈另一栏。","No erasing. Red pencil, other column."):
      lead>0?t("等会儿。你刚才那一手，能慢点再来一遍吗？","Wait. Could you play that move back a little slower?"):
      lead<0?t("先说好，铅笔借你，橡皮不借。你看看我在哪一盘动的手。","You can borrow my pencil. Not the eraser. See when I spent my notch?"):
      opponent.every((x,i)=>x.action===s.spins[i]?.action)?
        t("你也听见那个拍子了？刚好三下。","You heard that rhythm too? Three neat clicks."):
        t("手都没往一个地方伸，怎么打平的？","We didn’t even reach for the same thing. How did we tie?")};
  }
  if(s.room===4)return {actor:"celeste",text:recordMet(s)?
    t("对，就这样。听见那一下回声了吗？","There. Did you catch the echo?"):
    s.recording===null?t("低音好追。可要是你敢录到 180 分，我就给这首曲子加个金色的尾声。","Low notes are easy to follow. Record 180 or more and I’ll write a golden coda if you match it."):
    t("唱针放好了。再来一盘至少 "+s.spins[s.recording]!.payout+" 分，就跟上拍子了。","Needle’s down. Another "+s.spins[s.recording]!.payout+" points in one spin will do it.")};
  if(s.room===5){
    const {pin,firstNatural,firstSpent}=twinSheet(s);
    const star=pin?firstSpent:firstNatural;
    if(!star)return {actor:"rika",expression:1,text:t(
      "两颗都没钉？工具先别收。后三盘，原盘、用齿各赢一盘。",
      "No stars? Tools out. Three spins left. Win untouched and win with a notch.")};
    const other=pin?firstNatural:firstSpent;
    const label=pin?t("用齿星","Notch"):t("自然星","Natural");
    const fixed=t("#"+star.ordinal+" "+label+"钉好啦。",label+" #"+star.ordinal+" pinned. ");
    const task=pin?t("下半原盘有分就收！","Bank an untouched win next."):
      t("下半要用齿得分！","Score with a notch next.");
    const swap=other?t("没焊死，能换 #"+other.ordinal+"。"," Not welded! Want #"+other.ordinal+" instead?"):"";
    return {actor:"rika",expression:other?2:0,text:fixed+task+swap};
  }
  return {actor:"iris",text:met(s)?
    t("两张卡我都验过了。这一层的窗，我替你留着。","Both keys checked. I’ll keep the window seat for you."):
    t("客人，您挑的两张房卡，各有一项旧约定。点房名能看进度。","Each key came with a promise. Tap the room name at the machine to see both.")};
}

function BreakTally({s,t}:{s:Stay;t:T}){
  const {limit,required}=feePlan(s);
  const banked=total(s), fee=roomAt(s).fee;
  return <div className="c-break-tally" aria-live="polite">
    <span>{t("房费 ","Fee ")}{banked} / {fee}</span>
    <strong>{banked>=fee?t("房费已够","Fee covered"):
      !required?t("可补 "+(fee-banked)+" 付清","Top up "+(fee-banked)+" to pay"):
      limit?t("补 "+limit+" 后还差 "+required,"Top up "+limit+" · Need "+required):
      t("还差 "+required,"Need "+required)}</strong>
  </div>;
}

export function Host({s,t,inherited,english,heading,letter,onRead,onSuite}:{s:Stay;t:T;inherited?:Carry|undefined;english:boolean;heading:string;letter:string;onRead:()=>void;onSuite?:(()=>void)|undefined}){
  const {actor,text,expression=0}=greeting(s,t,inherited);
  const pose=actor!=="mio"?null:s.phase==="bill"?(cleared(s)?"proud":"concerned"):
    s.phase==="paid"?"delighted":null;
  return <div className="c-visit">
    <button className="c-host-bust" title={speaker(actor,english)} aria-label={t("读信","Read letter")+" · "+letter} onClick={onRead}>
      {pose?<span className="cs-portrait"><MioPortrait expression={pose} eager/></span>:
        <Portrait key={actor} actor={actor} expression={expression} id="arrival" english={english}/>}
    </button>
    <div>
      <small>{speaker(actor,english)}　/　{role(actor,english)}</small>
      <h2>{heading}</h2>
      <p>{text}</p>
    </div>
    <div className="c-visit-foot">
      {onSuite?<button className="c-gold" onClick={onSuite}>{t("推开套房门","Open the suite")}</button>:
        <button className="c-letter" onClick={onRead}>✉ {letter} ›</button>}
      {s.phase==="rest"&&s.spins.length>0&&s.room>0&&s.room<6&&<BreakTally s={s} t={t}/>}
    </div>
  </div>;
}
