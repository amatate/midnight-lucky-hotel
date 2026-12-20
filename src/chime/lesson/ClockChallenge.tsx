/** @jsxImportSource react */
import { useState } from "react";
import { BASE_REELS } from "@/content/base-machine";
import type { ReelIndex, StopSet } from "@/core/types";
import { playSfx, unlockAudio } from "@/presentation/audio";
import { CORES, ROOMS } from "../campaign";
import { ChimeDrums } from "../ChimeDrums";
import { title, translateFor, type T } from "../copy";
import { dial } from "../feedback/status";
import { gridAt, score } from "../score";
import { newMachine, type Core, type Machine, type Settlement } from "../types";
import { AkaneChallenge } from "./AkaneChallenge";
import "../feedback/clockwork.css";
import "./weld-challenge.css";
import "./clock-challenge.css";

const columns = [0, 1, 2] as const;
const stops: StopSet = [0, 1, 0];
const initial = gridAt(BASE_REELS, stops);
const value = ROOMS[0].bet;
const lessons = ["first", "second", "repair", "security", "chapel"] as const;
type Lesson = typeof lessons[number];
type Move = ReelIndex | "keep";

// Second spin of the round, one notch available. Rebuild every outcome from
// these starting strips: the previous try cannot spend a notch or leave a weld.
function ticket(lesson: Lesson) {
  const machine = newMachine(lesson === "first" || lesson === "second" ? "kitchen" : lesson, BASE_REELS);
  if (lesson === "second") machine.fruit = 2;
  const play = (action: Move) => score(machine, stops, action, value, false, null, true);
  const nudges = columns.map(play);
  const best = Math.max(...nudges.map(x => x.payout));
  return { machine, nudges, best, keep: play("keep") };
}

function solved(before: Machine, result: Settlement, action: Move, best: number) {
  switch (before.core) {
    case "kitchen": return result.payout === best;
    case "repair": return result.machine.silver > before.silver;
    case "security": return result.effects.some(e => e.source === "security" && e.amount > 0);
    case "chapel": return action === "keep" && result.machine.omen > before.omen;
  }
}

function describe(t: T, before: Machine, result: Settlement, won: boolean) {
  const hit = result.effects.find(e => e.source === before.core);
  switch (before.core) {
    case "kitchen":
      if (hit?.amount) return t("顶排樱桃填满最后一格。开桶加奖，反超了铃铛！", "Top-row cherries fill the last mark. The vat bonus beats the bells!");
      if (hit) return t("樱桃攒了一格，桶还没满。再找条更值钱的线？", "Cherries add a mark, but the vat isn't full. Can you find a better line?");
      if (!result.lines.length) return t("没连上。每次都从原盘拨，试试另一列。", "No line. Try another reel from the same starting board.");
      return won ? t("斜线三铃，拿得最多。铃铛不加果酱。", "Three bells on the diagonal pay best. No jam added.") :
        t("三铃的奖金没变。还差哪种图案能开桶？", "The bells pay the same. What would fill that last mark?");
    case "repair":
      return won ? t("左下的铃焊成了百搭。下次转到这里，星还在。", "The lower-left bell is now Wild. The star stays on the strip.") :
        t("试试把三颗铃连起来，找找斜线。", "Try lining up three bells. Look diagonally.");
    case "security":
      return won ? t("拨齿一份，右下空白再一份。两份正好回收。", "One scrap for the nudge, one for the lower-right blank. Two cash out.") :
        t("拨齿拿了一份。哪列能再拨进一个空白？", "A nudge gives one scrap. Which reel brings in a blank too?");
    case "chapel":
      return won ? t("空盘蓄了一格。没动齿，下一盘还能拨。", "A miss charges the bell. Your notch is still available next spin.") :
        t("拨了就会用掉这颗齿。试着收下原盘。", "Nudging spends your notch. Try keeping the board untouched.");
  }
}

interface Props {
  english: boolean;
  reduce: boolean;
  onClose: () => void;
  initialCore?: Core | undefined;
  onChoose?: ((core: Core) => void) | undefined;
}

export function ClockChallenge({ english, reduce, onClose, initialCore="kitchen", onChoose }: Props) {
  const t = translateFor(english);
  const [challenge,setChallenge] = useState(false);
  const [core, setCore] = useState(initialCore);
  const [jam, setJam] = useState<"first" | "second">("first");
  const lesson = core==="kitchen" ? jam : core;
  const [done, setDone] = useState<readonly Lesson[]>([]);
  const [tried, setTried] = useState<readonly Move[]>([]);
  const [cases] = useState(() => lessons.map(ticket));
  const index = lessons.indexOf(lesson);
  const { machine, nudges, best, keep } = cases[index]!;
  const selected = tried.at(-1);
  const result = selected === undefined ? null : selected === "keep" ? keep : nudges[selected]!;
  const hits = result?.effects ?? [];
  const info = dial(t, machine, result?.machine ?? machine, hits);
  const lines = hits.find(e => e.source === "base")?.amount ?? 0;
  const marked = hits.find(e => e.source === core)?.cells ?? [];
  const won = !!result && selected !== undefined && solved(machine, result, selected, best);
  const completed = (id: Core) => id==="kitchen" ? done.includes("first") && done.includes("second") : done.includes(id);
  const labels = [t("拨左", "Left"), t("拨中", "Middle"), t("拨右", "Right")];
  const question = {
    kitchen: lesson === "first" ? t("拨哪列赚得最多？", "Which reel pays best?") : t("还是同一盘。换列吗？", "Same reels. Same move?"),
    repair: t("焊一颗永久百搭。", "Weld a permanent Wild."),
    security: t("只拨一次，回收两份料。", "Cash two scraps in one move."),
    chapel: t("蓄一格钟声，留住一齿。", "Charge the bell. Save a notch.")
  }[core];
  const instruction = {
    kitchen: t("点一列或向上拨。水果线加一格果酱，满三格开桶。", "Tap a reel or swipe up. Fruit lines add one jam mark. Three open the vat."),
    repair: t("点一列或上拨。中铃铛线，第一颗铃就会焊成百搭。", "Tap or swipe up. Match bells to weld the first bell into a Wild."),
    security: t("点一列或上拨。拨齿和空白各给一份料，两份回收加奖。", "Tap or swipe up. Each blank and each nudge give one scrap. Two pay a bonus."),
    chapel: t("空盘蓄一格。蓄满两格后，见到 7 就能用齿敲钟。", "A miss adds one charge. At two, spend a notch to ring when you see a 7.")
  }[core];

  function choose(action: Move) {
    const spin = action === "keep" ? keep : nudges[action]!;
    const success = solved(machine, spin, action, best);
    unlockAudio();
    playSfx(success && !done.includes(lesson) ? "upgrade" : "hold");
    setTried(previous => [...previous.filter(m => m !== action), action]);
    if (success && !done.includes(lesson)) setDone(previous => [...previous, lesson]);
  }
  function changeJam(next: "first" | "second") { setJam(next); setTried([]); }
  function reset() {
    if (core==="kitchen") setJam("first");
    setTried([]);
    setDone(previous => previous.filter(x => core==="kitchen" ? x!=="first" && x!=="second" : x!==core));
  }

  if (challenge) return <AkaneChallenge english={english} reduce={reduce} onBack={() => setChallenge(false)}/>;
  return <section className="weld-lesson clock-lesson" data-engine={core} data-success={won || undefined}>
    <div className="cc-cores" role="group" aria-label={t("换机芯", "Change core")}>
      {CORES.map(id => <button key={id} type="button" aria-pressed={core===id}
        onClick={() => { if(core!==id){setCore(id);setTried([]);} }}>
        {completed(id)&&<i aria-hidden="true">✓</i>}{id==="kitchen" ? t("厨房","Kitchen") : title(t,id)}
      </button>)}
    </div>
    <div className="wl-intro">
      <div><small>{onChoose ? t("只带走机芯，不带练习结果", "Only the core carries over") :
          t("练习不改正式进度", "Practice · Your stay is unchanged")} · {t("面值 ", "Value ")}{value}</small>
        <b>{question}</b></div>
      <output aria-live="polite" aria-label={t("本次得分", "Score")}>{result?.payout ?? "—"}</output>
    </div>
    <div className="cc-gauge">
      <i className="cw-asset" aria-hidden="true"/>
      <div><b>{title(t,core)}</b>
        <span className="cw-lights" aria-hidden="true">{Array.from({length:info.limit}, (_,i) =>
          <i key={i} data-light={i<info.prev ? i<info.now?"on":"spent" : i<info.now?"incoming":"off"}/>)}</span>
      </div>
      <span>{info.name} {info.prev}{info.now!==info.prev && !info.bonus && "→"+info.now}/{info.limit}</span>
      {result && (!info.active || info.bonus>0 || core==="repair") &&
        <strong>{info.active ? info.message : t("未触发", "No trigger")}</strong>}
    </div>
    <div className="wl-board" data-own-sound>
      <ChimeDrums lightweight grid={result?.grid ?? initial} strips={machine.reels} spinning={false} reducedMotion={reduce}
        highlighted={result?.lines ?? []} marked={marked} preview={typeof selected === "number" ? selected : null}
        english={english} spinId={index} onColumn={choose} onSwipe={choose}/>
    </div>
    <div className="wl-nudges" data-own-sound>
      {columns.map(i => <button key={i} type="button" aria-pressed={selected===i} onClick={() => choose(i)}>
        ↑ {labels[i]}{tried.includes(i) && <b>{nudges[i]!.payout}</b>}
      </button>)}
    </div>
    {core==="chapel" && <button className="wl-swap" type="button" data-own-sound onClick={() => choose("keep")}>
      {t("不拨 · 留住一齿", "Keep · Save the notch")}
    </button>}
    <div className="cc-note" role="status">
      {result ? <>
        <b>{won && "✓ "}{t("连线 ", "Lines ")}{lines}{info.bonus>0 && <> + {title(t,core)} {info.bonus} = {result.payout}</>}</b>
        <span>{describe(t,machine,result,won)}</span>
      </> : <span>{instruction}</span>}
    </div>
    {core==="kitchen" && !completed(core) && done.includes("first") && <button type="button" className="wl-swap"
      onClick={() => changeJam(jam==="first" ? "second" : "first")}>
      {lesson==="first" ? t("同盘再试 · 果酱 2/3", "Try the same board · Jam 2/3") : t("回看 · 果酱 1/3", "Review · Jam 1/3")}
    </button>}
    {core==="kitchen" && completed(core) && <div className="cc-comparison">
        {(["first","second"] as const).map((item,i) => {
          const sample=cases[i]!;
          return <button type="button" key={item} aria-pressed={lesson===item} onClick={() => changeJam(item)}>
            <small>{t("果酱 ", "Jam ")}{sample.machine.fruit}/3</small>
            {([0,2] as const).map(c => <span key={c} data-best={sample.nudges[c]!.payout===sample.best||undefined}>
              {labels[c]} {sample.nudges[c]!.payout}</span>)}
          </button>;
        })}
      </div>}
    <div className="wl-controls" data-selectable={!!onChoose||undefined}>
      <button type="button" onClick={reset} disabled={!tried.length&&!completed(core)&&!(core==="kitchen"&&done.includes("first"))}>{t("重试", "Reset")}</button>
      <button type="button" onClick={onClose}>{!onChoose&&completed(core)?t("完成", "Done"):t("返回", "Back")}</button>
      {onChoose&&<button type="button" className="wl-swap" aria-description={title(t,core)}
        onClick={() => onChoose(core)}>{t("用这枚机芯", "Use this core")}</button>}
    </div>
    <button type="button" className="cc-akane" onClick={() => setChallenge(true)}>
      <b>{t("赤音出题", "Akane’s challenge")}</b>
      <small>{t("新盘 · 双机对决", "Two machines, fresh boards")} ›</small>
    </button>
  </section>;
}
