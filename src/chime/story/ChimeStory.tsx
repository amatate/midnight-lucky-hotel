/** @jsxImportSource react */
import { useRef, useState } from "react";
import { playSfx } from "@/presentation/audio";
import type { StoryCopy } from "@/story/chapter-one";
import { ROOMS, type KeyCard, type Print, type Task } from "../campaign";
import { Chimes } from "./Chimes";
import { RoyalView, RecordedBar } from "./StoryMusic";
import { Portrait, role, speaker } from "./Portrait";
import { available, nextChapter, openBook, saveBook, type Journal } from "./journal";
import { dialogueAt, sceneById, scenes, type Choices, type Scene, type Tag } from "./script";
import "./reader.css";

interface Props {
  english: boolean;
  stage: number;
  onClose: () => void;
  intermission?: boolean;
  tag?: Tag;
  finale?: boolean;
  roomStep?: number;
  royal?: boolean;
  cards?: readonly KeyCard[];
  selected?: readonly Task[];
  recording?: Print | undefined;
  answer?: Print | undefined;
  concert?: readonly KeyCard[] | undefined;
  reduced?: boolean;
  readOnly?: boolean;
}

function Keepsakes({ choices, english }: { choices: Choices; english: boolean }) {
  const t = (zh: string, en: string) => english ? en : zh;
  const c = choices;
  const items = [
    c.sound === "click" ? t("前奏 · 拉杆的咔嗒","Intro · lever click") : c.sound === "bell" && t("前奏 · 开场的叮当","Intro · bell"),
    c.recipe === "annotated" ? t("早餐 · 旧配方，铃音注","Breakfast · Suzu’s notes") : c.recipe === "original" && t("早餐 · 铃音的夜露果园","Breakfast · Suzu's Dewfall Orchard"),
    c.signature === "together" ? t("署名 · 客人与赤音","Signed · our guest & Akane") : c.signature === "separate" && t("署名 · 各写一页","Signed · one page each"),
    c.letter === "book" ? t("夜邮 · 预约簿里的信","Mail · the letter in the ledger") : c.letter === "receipt" && t("夜邮 · 诗织的回执","Mail · Shiori’s receipt"),
    c.sleeve === "ink" ? t("唱片 · 赤音的墨迹","Sleeve · Akane's handwriting") : c.sleeve === "line" && t("唱片 · 一条金线","Sleeve · a golden line")
  ].filter(Boolean);
  if (!items.length) return null;
  return <div className="cs-keepsakes"><h4>{t("澪的纪念页", "Mio’s keepsakes")}</h4>
    {items.map(item => <p key={String(item)}>{item}</p>)}
  </div>;
}

function opening(stage: number, intermission: boolean, finale: boolean, royal: boolean, roomStep?: number) {
  const book = openBook(stage, intermission);
  const scene = royal && !finale && book.journal.step === 14
    ? sceneById("royal") : nextChapter(book.journal, finale, roomStep);
  return { book, scene, page: scene && !book.journal.completed.includes(scene.id) ? book.journal.positions[scene.id] ?? 0 : 0 };
}

/** Optional reader only. Its parent owns the modal, the focus trap and all game state. */
export function ChimeStory({ english, stage, onClose, intermission = false, tag = "other", finale = false, readOnly = false,
  roomStep, royal = false, cards = [], selected = [], recording, answer, concert, reduced=false }: Props) {
  const t = (zh: string, en: string) => english ? en : zh;
  const copy = (pair: StoryCopy) => pair[english ? 1 : 0];
  const [state, setState] = useState(() => opening(stage, intermission, finale, royal, roomStep));
  const [ringing, setRinging] = useState(false);
  const [screening, setScreening] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const {scene, page} = state;
  // An unconfirmed stay may be played locally but cannot write its unlocks
  // or ending into the separate visitor book of a different, saved stay.
  const book = readOnly ? {...state.book, readonly:true} : state.book;
  const j = book.journal;
  const replay = scene && j.completed.includes(scene.id);
  const choices = screening ? { ...j.choices, ending: j.choices.ending === "night" ? "dawn" as const : "night" as const } : j.choices;
  const beat = scene && dialogueAt(scene, page, j.marginTag ?? tag);
  const isLast = scene && page === scene.nodes.length - 1;
  const cue = beat && "actor" in beat ? beat.cue : null;
  const record = recording ?? cards.find(card => card.room === 4)?.spin;
  const royalView = scene?.id === "royal" && (page === 0 || isLast);
  const text = () => {
    if (!beat || !("actor" in beat)) return "";
    if (cue==="clock" && concert?.some(k=>k.room===6)) {
      const voices=selected.filter(id=>concert.some(k=>k.room===id)).map(id=>t(ROOMS[id].zh,ROOMS[id].en));
      return voices.length
        ? t(voices.join("、")+"……皇家卡接过旋律。第十三声，澪把桌铃往你这边推了推。",
          voices.join(", ")+"… Your Royal key takes up the tune. Mio slides the bell your way for the last chime.")
        : t("皇家卡上的音，沿着十二扇窗一路亮下来。澪把桌铃往你这边推了推。",
          "Your Royal key sings down twelve windows. Mio slides the bell your way for the last chime.");
    }
    if (cue === "overture" && !recording) return record
      ? t("唱针落下。瑟蕾丝哼起卡背留下的那一转，唯独空出最后一拍。", "The needle drops. Celeste hums the spin on the back of your key, leaving the last beat empty.")
      : t("机芯轻响。瑟蕾丝哼着熟悉的旋律，唯独空出最后一拍。", "The clockwork hums. Celeste sings a familiar tune, leaving the last beat empty.");
    if (royalView && isLast && (concert??cards).length < 7) return t("长窗下，唱机旁有七个卡槽。楼下的灯一盏也没熄。", "Seven slots sit by the gramophone. Downstairs, every light is still on.");
    return copy(typeof beat.text === "function" ? beat.text(choices) : beat.text);
  };

  const visit = (target?: Scene, journal = j, alternate = false) => {
    const next = target && !journal.completed.includes(target.id) ? journal.positions[target.id] ?? 0 : 0;
    const saved = journal === j ? book : saveBook(book, journal);
    setState({book: saved, scene: target, page: next});
    setScreening(alternate);
    if (scroll.current) scroll.current.scrollTop = 0;
  };

  const advance = (value?: string) => {
    if (!scene || !beat) return;
    if (scroll.current) scroll.current.scrollTop = 0;
    if ("actor" in beat && beat.cue === "press") playSfx("lever");
    const cursor = j.positions[scene.id] ?? 0;
    if (replay || page < cursor) {
      if (isLast) visit(royal && scene.id === "royal" ? sceneById("desk") :
        (royal || finale) && scene.id === "desk" ? sceneById("epilogue") : undefined);
      else setState({...state, page: page + 1});
      return;
    }
    if ("choice" in beat && !beat.options.some(o => o.value === value)) return;
    const updated: Journal = {
      ...j,
      ...(scene.id === "margin" && !j.marginTag ? { marginTag: tag } : {}),
      choices: "choice" in beat ? {...j.choices, [beat.choice]: value} : j.choices,
      positions: { ...j.positions, [scene.id]: isLast ? page : page + 1 },
      bookmark: isLast ? null : scene.id,
      completed: isLast ? [...j.completed, scene.id] : j.completed
    };
    if (isLast) {
      const handoff = scene.id === "royal" ? "desk" : scene.id === "desk" ? "epilogue" : undefined;
      visit(handoff ? scenes.find(s => s.id === handoff) : undefined, updated);
    } else {
      setState({book: saveBook(book, updated), scene, page: page + 1});
    }
  };

  const actor = beat && "actor" in beat ? beat.actor : "guest";
  const activeActor = beat && "actor" in beat ? beat : scene?.nodes.slice(0, page).findLast(node => "actor" in node);
  const clock = cue === "clock";
  const pending = nextChapter(j, false, roomStep);
  const bookmark = j.bookmark ? sceneById(j.bookmark) : scenes.findLast(s => j.positions[s.id] && !j.completed.includes(s.id));
  const firstLock = scenes.find(s => !available(s, j));
  const continueLabel = beat && "actor" in beat && beat.cue === "press"
    ? t("替她压卡", "Press her key")
    : clock && ringing ? t("跳过演出 ›", "Skip chimes ›")
    : !isLast ? t("下一句 ›", "Next ›")
      : royal && scene?.id === "royal" ? t("下楼听终曲", "Hear the finale")
      : (royal || finale) && scene?.id === "desk" ? t("尾声 ›", "Coda ›")
      : replay ? t("回到目录", "Contents")
        : scene?.id === "royal" ? t("下楼听终曲", "Hear the finale")
          : scene?.id === "desk" ? t("尾声 ›", "Coda ›")
            : t("收好便笺", "Keep this note");
  const actorId = activeActor && "actor" in activeActor ? activeActor.actor : "room";
  const ending = j.completed.includes("epilogue") && j.choices.ending;
  return <section className="cs-reader" lang={english ? "en" : "zh-CN"}>
    <div className="cs-toolbar">
      {scene ? <button type="button" onClick={() => visit()}>{t("‹ 目录", "‹ Contents")}</button> : <span>{t("来访簿","Guest book")}</span>}
      <small>{scene
        ? <>{screening ? t("试映","PREVIEW") : replay ? t("重温","REPLAY") : "№ 1313"} · {page + 1}/{scene.nodes.length}</>
        : <>{j.completed.length} / {scenes.length}</>}
      </small>
      <button type="button" onClick={onClose}>{t("暂放", "Pause")}</button>
    </div>
    {book.readonly && <p className="cs-warning" role="alert">{t("暂时无法保存，原记录未改。仍可阅读，关闭后进度会丢失。","Read only. Your original record is safe, but progress here won't be saved.")}</p>}
    <div className="cs-scroll" ref={scroll}>
      {scene && beat ? <div className="cs-page">
        <small>{copy(scene.location)}</small>
        <h3>{copy(scene.title)}</h3>
        {clock ? <Chimes english={english} onPlaying={setRinging} live={concert} selected={selected} reduced={reduced}/> :
          royalView ? null :
          cue === "overture" && record ? <RecordedBar reply={answer} english={english} spin={record} sound={choices.sound} recorded={!!recording}/> :
          <Portrait key={actorId} id={scene.id} actor={actorId} expression={activeActor && "actor" in activeActor ? activeActor.expression : 0} english={english} />}
        <div className="cs-letter" aria-live="polite" aria-atomic="true">
          <strong>{speaker(actor, english)} <span>{role(actor, english)}</span></strong>
          {"actor" in beat
            ? <p>{text()}</p>
            : <div className="cs-options">
              {beat.options.map(option => <button type="button" key={option.value}
                aria-pressed={choices[beat.choice] === option.value}
                disabled={!!choices[beat.choice] && choices[beat.choice] !== option.value}
                onClick={() => advance(option.value)}>{copy(option.text)}{choices[beat.choice] === option.value ? " ✓" : ""}</button>)}
              <small>{screening ? t("试映不会更改我的结局。", "Preview only. Your ending stays the same.") :
                choices[beat.choice] ? t("保留原选择。", "Your original choice.") :
                beat.choice==="ending"&&!book.readonly?t("选择后会记下结局。读完可试映另一条，不改原选择。","This choice saves your ending. Finish to preview the other one without changing it.") :
                t("只改变故事与纪念页。", "Only the story and keepsakes change.")}</small>
            </div>}
        </div>
        {royalView&&<RoyalView concert={concert} english={english} cards={cards} selected={selected} sound={choices.sound}/>}
      </div> : <>
        {ending && <section className="cs-postscript" data-ending={ending} aria-label={t("结局留念","Ending keepsake")}>
          <div className="cs-afterword" role="status">
            <Portrait actor="mio" id="epilogue" english={english} expression={ending==="dawn"?2:0}/>
            <div>
              <small>№ 1313 · {book.readonly?t("仅本次阅读","This reading only"):t("我的结局","My ending")}</small>
              <h3>{ending==="dawn"?t("大厅日出","Daybreak"):t("轮班夜场","Lamplight")}</h3>
              <p>{ending==="dawn"?t("澪：客人，日出替我看一眼。我再睡五分钟。","Mio: Watch the sunrise for me, dear guest. Five more minutes…"):
                t("澪：客人，前台换班了。咖啡我请！……小杯哦。","Mio: Shift’s over, dear guest. Coffee’s on me! …A small one.")}</p>
            </div>
          </div>
          <button type="button" className="cs-preview" onClick={() => visit(sceneById("epilogue"), j, true)}>
            {t("试映另一结局 · 不覆盖记录","Preview the other ending · no changes")}
          </button>
        </section>}
        <div className="cs-index">
          <h3>{t("第十三声", "The Thirteenth Chime")}</h3>
          <small>{t("随时翻看，不影响机台。", "Read in any order. The reels stay untouched.")}</small>
          {bookmark && <button type="button" className="cs-bookmark" onClick={() => visit(bookmark)}>
            {t("书签 · ", "Bookmark · ")}{copy(bookmark.title)} ›
          </button>}
          {scenes.filter(s => available(s, j)).map(s => <button type="button" key={s.id} onClick={() => visit(s)}>
            <span>{copy(s.title)}</span>
            <small>{j.completed.includes(s.id) ? t("重温","Replay") : j.positions[s.id] ? t("接着读","Resume") : t("未读","New")}</small>
          </button>)}
        </div>
        {firstLock && <p className="cs-note">{firstLock.id === "epilogue" ? t("读完「第十三声」开启尾声。", "Finish The Thirteenth Chime for the coda.")
          : firstLock.step % 2 ? t("下一张便笺在休息时送达。", "Next note at a room break.") : t("下一张便笺在收卡后送达。", "Next note with a new room key.")}</p>}
        <Keepsakes choices={j.choices} english={english} />
      </>}
    </div>
    <div className="cs-footer">
      {scene && beat ? <>
        <button type="button" disabled={!page} onClick={() => {
          if (scroll.current) scroll.current.scrollTop = 0;
          setState({...state, page: page - 1});
        }}>{t("上一句","Previous")}</button>
        {"actor" in beat ? <button className="cs-next" type="button" data-own-sound={beat.cue === "press" ? "" : undefined} onClick={() => advance()}>{continueLabel}</button>
          : <button type="button" onClick={() => visit()}>{t("稍后再答", "Decide later")}</button>}
      </> : pending
        ? <button className="cs-next" type="button" onClick={() => visit(pending)}>{copy(pending.title)} ›</button>
        : <button className="cs-next" type="button" onClick={onClose}>{t("合上来访簿","Close guest book")}</button>}
    </div>
  </section>;
}
