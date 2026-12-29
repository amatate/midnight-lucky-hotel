/** @jsxImportSource react */
import { useEffect, useRef, useState } from "react";
import { translateFor } from "../copy";
import { Portrait, speaker } from "../story/Portrait";
import type { Core } from "../types";
import { duoActors } from "./duo";

// Opening the book, protecting the blank line, recalling a move, passing the pen.
// Each role belongs to the person who actually signed in that position.
const parts={
  kitchen:[
    ["我先签的，从第二行写起。第一行可没沾果酱，是我故意空的。","I signed first, on line two. No jam on the top line. I left it blank on purpose."],
    ["第一行我拿糖纸盖着呢。有人吃夜宵爱掉渣。","I covered the top line with a candy wrapper. Someone here drops crumbs."],
    ["果子熟的时候，客人刚好松手。这份火候，菜谱上可没写。","Our guest let go just as the fruit ripened. You won’t find timing like that in a recipe."],
    ["我签完第四个啦。笔给客人。别舔笔尖，那不是蜂蜜。","Fourth name, done. Pass our guest the pen. Don’t lick the nib. That’s not honey."]
  ],
  security:[
    ["我第一个签，故意跳过第一行。对，这次我放过了一个空白。","I signed first and skipped the top line. Yes, I let one blank get away."],
    ["谁说空白就得回收？这一行，拿奖杯来换我也不给。","Not every blank is scrap. I wouldn’t trade this one for a trophy."],
    ["客人那一下拨齿，把废料凑成了一对。我画了三遍才画对。","Our guest made a pair of scraps with one nudge. Took me three tries to sketch it."],
    ["第四个，签好了。这回不抢第一。客人，接笔！","Fourth and last. For once I don’t want first place. Catch the pen!"]
  ],
  repair:[
    ["我头一个签，空了第一行。喂，别拿尺量，我没写歪！","I signed first but left the top line open. Put the ruler away. My writing’s straight!"],
    ["别补那条空行！我连扳手都收起来了。","Leave that gap alone! Even I put my wrench away."],
    ["今晚那颗百搭，我只管焊。哪一齿该拨，还是客人挑的。","I welded that Wild, sure. But our guest picked the notch."],
    ["第四个名字签完，笔也修好了。客人，试试手感？","Fourth name signed, pen fixed. Want to take it for a spin?"]
  ],
  chapel:[
    ["我先签在第二行。第一行，是开场前专门留的一拍。","I signed first, on the second line. The top one is a rest before the first note."],
    ["嘘，别急着填。好听的那一拍，有时得先空着。","Shh. Don’t fill it yet. Sometimes the best beat starts with silence."],
    ["客人的钟声一落，我才敢把那个高音唱到底。","When our guest rang the bell, I finally had the nerve to hold that high note."],
    ["第四个名字落笔。客人，最后这一拍，交给你了。","Four names on the page. The last beat is yours, dear guest."]
  ]
} as const;

export function FifthSignature({order,english,back}:{order:readonly Core[];english:boolean;back:()=>void}) {
  const t=translateFor(english);
  const [page,turn]=useState(0);
  const [together,choose]=useState(false);
  const stage=useRef<HTMLElement>(null);
  const core=order[page];
  const actor=core?duoActors[core]:"mio";
  const words=core?parts[core][page]![english?1:0]:page===4
    ?t("客人，套房专用的金墨水，一滴就值……哎呀，算我请！第五个签名怎么写？",
      "Dear guest, this gold ink is for suites only. One drop costs… oh, my treat! What shall we write?")
    :together?t("『我们』？客人，那我也在里面啦！一滴金墨水，换我一个位置。赚翻了！",
      "“Us”? That includes me, dear guest! A place on the bill for a drop of ink. What a deal!")
    :t("第五个签名，第一行。客人，下次开场我就念你的名字。你一回头，我就开灯。",
      "Fifth to sign, first on the bill. Next time I’ll call your name, dear guest. Turn around and I’ll bring up the lights.");
  useEffect(()=>{stage.current?.focus();},[page]);
  return <article className="duo-theatre" ref={stage} tabIndex={-1}
    aria-label={t("第五个签名","The Fifth Signature")+" · "+(page+1)+"/6"}>
    <div className="duo-progress">
      <span>{t("第五个签名","The Fifth Signature")}</span><b>{page+1} / 6</b>
    </div>
    <div className="duo-curtain" key={actor}>
      <Portrait actor={actor} id="margin" english={english}
        expression={core==="repair"||core==="kitchen"?0:page===4?1:2}/>
    </div>
    <div className="duo-script" aria-live="polite" aria-atomic="true">
      <b>{speaker(actor,english)}</b>{words}
    </div>
    <div className="duo-choices">
      {page===4?<>{[false,true].map(us=>
        <button type="button" key={String(us)} onClick={()=>{choose(us);turn(5);}}>
          {us?t("写「我们」吧。","Write “Us.”"):t("第一行，写我的名字。","My name on the first line.")}
        </button>)}</>:<button type="button" className="c-gold" onClick={()=>page===5?back():turn(page+1)}>
        {page===5?t("返回合拍册","Back to playbill"):t("下一句","Next")}
      </button>}
      {page!==5&&<button type="button" className="duo-skip" onClick={back}>
        {t("跳过 · 返回合拍册","Skip · Back to playbill")}
      </button>}
    </div>
  </article>;
}
