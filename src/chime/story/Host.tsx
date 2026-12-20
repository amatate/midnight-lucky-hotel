/** @jsxImportSource react */
import { MioPortrait } from "@/meta/MioPortrait";
import { allowance, cleared, lineCount, met, pair, recordMet, roomAt, twinSheet, total, type Stay } from "../campaign";
import type { Carry } from "../feedback/carry";
import { result } from "../feedback/match";
import { rivalSlips } from "../feedback/rival";
import { title, type T } from "../copy";
import { Portrait, role, speaker } from "./Portrait";
import type { Voice } from "./script";
import "./host.css";

interface Greeting {
  actor:Voice;
  text:string;
  expression?:0|1|2;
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
    const voices=[
      ["akane","我带了张练习票。上花园比一盘？分归我，灯归你。","I brought a practice slip. One round in the Garden? I get the points. You get the lights."],
      ["akane","这一页我没签名。笔放在小票旁边了。","I left this page unsigned. The pen’s beside the slip."],
      ["shiori","信封上写着『明早收』。奇怪，我明早才来上班。","It says ‘deliver tomorrow morning.’ Funny. That’s when my shift starts."],
      ["mio","预约号 1313？客人，您先别翻到最后一页。","Booking 1313? Please don’t turn to the last page yet."],
      ["celeste","唱针没坏。我空着这一拍，是在等楼下那位跟上来。","The needle’s fine. I left that beat open for someone downstairs."],
      ["iris","多搬一把椅子不收钱。别让澪知道我这么说。","No charge for the second chair. Don’t tell Mio I said that."],
      ["mio","皇家套房，一位。客人，记得带房卡下楼，我有件事想拜托您。","One guest in the Royal Suite. Bring your key downstairs. I have a favor to ask."]
    ] as const;
    const [actor,zh,en]=voices[s.room]!;
    return {actor,text:t(zh,en),expression:2};
  }
  if(!s.spins.length)return desk(t("客人，刚才那笔账我已经划掉了。改签送一次试装，要不要换个花样？","I crossed out that bill. Rebooking comes with a free fitting. Want to try a different setup?"),2);
  if(s.room===0) {
    if(margin>=0)return desk(t("客人，房费够啦！剩下三张，挑个好听的声音留在卡上。多出的 "+margin+" 分，结账时归您。","Fee covered! Three tickets to find a sound for your key. You’re "+margin+" points ahead."),2);
    return {actor:"rika",text:t("还差 "+(-margin)+" 分？先拿刚才三盘试装。合不合适，机器说了算。",(-margin)+" short? Try a part on your last three spins. Let the machine do the talking.")};
  }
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
    if(s.phase==="rest"&&spin&&spin===first)return {actor:"akane",text:t(
      "双灯那张我可没忘。最后三盘，换你来给我记分？",
      "I remember that double light. Three spins left. Your turn to keep score?")};
    const part=spin?.effects.find(e=>!["lamp","base","recheck"].includes(e.source));
    if(spin&&part)return {actor:"akane",expression:2,text:t(
      "我圈了第 "+spin.ordinal+" 盘。斜灯和"+title(t,part.source)+"一起亮的那下，看清了吗？",
      "I circled spin "+spin.ordinal+". Did you see the vine and "+title(t,part.source)+" light up together?")};
    if(s.machine.core==="chapel"&&s.machine.omen===2)return {actor:"suzu",text:t("嘘，钟上满弦了。绿斜线亮的时候，盘上有 7，就留一齿给我敲钟。","Shh. The bell is wound. If a 7 shows with the green diagonal, save a notch for me to ring it.")};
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
    s.recording===null?t("录下至少 60 分的一盘。最好别太高，后面还得追上它呢。","Record at least 60. Not too high, though. You still have to match it."):
    t("唱针放好了。再来一盘至少 "+s.spins[s.recording]!.payout+" 分，就跟上拍子了。","Needle’s down. Another "+s.spins[s.recording]!.payout+" points in one spin will do it.")};
  if(s.room===5){
    const stars=twinSheet(s);
    if(stars.firstNatural&&!stars.firstSpent)return {actor:"rika",text:t("自然星我替你别好了。那一齿可别白用，先点一下看分。","I pinned your natural star. Tap to check the prize before spending your notch.")};
    if(stars.firstSpent&&!stars.firstNatural)return {actor:"rika",text:t("用齿星到手了。接下来？听我的，看到原盘有分就先收一张。","Got the notch star. Next? Trust me. Bank an untouched prize.")};
    return {actor:"rika",text:stars.count?
    t("上半场的星留哪颗？选好了，另一颗就得靠相反的手法拿。","Which star are you keeping? Win the other one the opposite way."):
    t("上半场没点亮？还来得及。用齿赢一盘，再不花齿赢一盘。","No stars yet? You can still win once with a notch and once without.")};
  }
  return {actor:"iris",text:met(s)?
    t("两张卡我都验过了。这一层的窗，我替你留着。","Both keys checked. I’ll keep the window seat for you."):
    t("客人，您挑的两张房卡，各有一项旧约定。点房名能看进度。","Each key came with a promise. Tap the room name at the machine to see both.")};
}

export function Host({s,t,inherited,english,heading,letter,onRead}:{s:Stay;t:T;inherited?:Carry|undefined;english:boolean;heading:string;letter:string;onRead:()=>void}){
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
    <button className="c-letter" onClick={onRead}>✉　{letter}　›</button>
  </div>;
}
