import { useEffect, useState } from "react";
import { HelpWindow } from "@/app/components/HelpWindow";
import type { RunState } from "@/core/types";
import { useLanguage } from "@/i18n/language";
import { MioPortrait } from "@/meta/MioPortrait";
import { CHAPTER_ONE, STORY_ACTORS, keepsakeCopy, type ActorId, type SceneId, type StoryCopy } from "./chapter-one";
import { STORY_EVENT, STORY_KEY, advanceStory, emptyStory, nextStory, observeStory, readStory } from "./story-journal";
import "./story-dialogue.css";

function Portrait({ actor, expression }: { readonly actor: ActorId; readonly expression: 0 | 1 | 2 }): React.JSX.Element {
  const [failed, setFailed] = useState(false);
  const info = STORY_ACTORS[actor];
  // The original opaque concept sheets remain intact. Frame their expression panels,
  // rather than presenting a cream-backed card as a transparent game sprite.
  return <div className="story-portrait" data-actor={actor} aria-hidden="true">
    {actor === "mio" ? <MioPortrait expression={(["welcome", "thinking", "smile"] as const)[expression]} framing="bust" eager />
      : failed ? <span className="story-portrait-fallback">{info.name[1].slice(0, 1)}</span>
        : <svg viewBox={info.frames[expression]} focusable="false">
          <image href={`${import.meta.env.BASE_URL}art/story/${info.image}`} width="1536" height="1024" onError={() => setFailed(true)} />
        </svg>}
    <span className="story-portrait-seal">MIDNIGHT HOTEL</span>
  </div>;
}

/** Optional, cross-run conversations. No run commands or random numbers belong here. */
export function StoryAccess({ state }: { readonly state?: RunState | null | undefined }): React.JSX.Element {
  const language = useLanguage(), english = language === "en";
  const t = (zh: string, en: string) => english ? en : zh;
  const copy = (pair: StoryCopy) => pair[english ? 1 : 0];
  const [journal, setJournal] = useState(emptyStory);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SceneId | null>(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const refresh = () => { try { setJournal(readStory()); setError(false); } catch { setError(true); } };
    const changed = (event: StorageEvent) => { if (event.key === STORY_KEY || event.key === null) refresh(); };
    window.addEventListener(STORY_EVENT, refresh);
    window.addEventListener("storage", changed);
    try { setJournal(observeStory(state)); setError(false); } catch { setError(true); }
    return () => { window.removeEventListener(STORY_EVENT, refresh); window.removeEventListener("storage", changed); };
  }, [state]);
  const pending = nextStory(journal);
  const scene = CHAPTER_ONE.find(item => item.id === selected);
  const node = scene?.nodes[page];
  const replay = selected !== null && journal.completed.includes(selected);
  const cursor = selected === null ? 0 : journal.cursors[selected] ?? 0;
  const visit = (id: SceneId) => {
    setSelected(id); setPage(journal.completed.includes(id) ? 0 : journal.cursors[id] ?? 0);
  };
  const proceed = (option?: string) => {
    if (!scene || !node) return;
    if (replay || page < cursor) { if (page + 1 < scene.nodes.length) setPage(page + 1); else setSelected(null); return; }
    try {
      const updated = advanceStory(scene.id, page, option);
      setJournal(updated); setError(false);
      if (updated.completed.includes(scene.id)) setSelected(null);
      else setPage(updated.cursors[scene.id] ?? 0);
    } catch { setError(true); }
  };
  const warning = t("剧情记录暂时无法保存或已在别处更新，原记录未覆盖。请关闭后重试；机台仍可正常游玩。", "The story record cannot be saved or changed elsewhere. Its original data is untouched. Close and retry; the cabinets remain playable.");
  const currentActor = node && "actor" in node ? node.actor : scene?.nodes.slice(0, page).findLast(item => "actor" in item);
  const actor: ActorId = typeof currentActor === "string" ? currentActor : currentActor && "actor" in currentActor ? currentActor.actor : "mio";
  const expression = node && "expression" in node ? node.expression : 0;
  return <>
    <button type="button" className="story-invitation" aria-haspopup="dialog" aria-expanded={open} onClick={() => {
      // Re-read on opening: another tab may have moved the conversation while this screen was idle.
      try { const latest = observeStory(state); setJournal(latest); setError(false); const next = nextStory(latest);
        setSelected(next); setPage(next ? latest.cursors[next] ?? 0 : 0);
      } catch { setError(true); setSelected(null); }
      setOpen(true);
    }}>
      <span className="story-envelope" aria-hidden="true">✉</span>
      <span><small>{t("澪的来访便笺", "A NOTE FROM MIO")}{pending && !error ? t(" · 有人等你", " · Someone's here") : ""}</small>
        <strong>{error ? t("夜班故事 · 查看记录", "Night stories · view journal") : pending ? copy(CHAPTER_ONE.find(item => item.id === pending)!.title) : t("给这一晚署名", "Put your name on this night")}</strong>
        <span>{t("聊聊 / 看纪念页", "Talk / keepsakes")} · {journal.completed.length}/6</span></span>
      <span aria-hidden="true">›</span>
    </button>
    {open && <HelpWindow title={t("夜班故事 · 给这一晚署名", "Night stories · A night to sign")} eyebrow={t("来访簿 · 第一章", "THE VISITORS' BOOK · CHAPTER ONE")} interactive
      closeLabel={t("暂放对话", "Set conversation aside")} onClose={() => setOpen(false)}
      footnote={t("随时暂放，下次接着聊。选择只影响对白与纪念页，不花钱、不改赔率。", "Pause anytime and resume later. Choices affect dialogue and keepsakes only—no cost or odds changes.")}>
      <div className="story-book" lang={english ? "en" : "zh-CN"}>
        {error && <p className="story-warning" role="alert">{warning}</p>}
        {scene && node ? <>
          <div className="story-scene-heading"><button type="button" onClick={() => setSelected(null)}>{t("‹ 篇章目录", "‹ Chapters")}</button><small>{replay ? t("重温", "REPLAY") : t("正在来访", "VISITING")} · {page + 1}/{scene.nodes.length}</small></div>
          <p className="story-location">{copy(scene.location)}</p>
          <div className="story-conversation">
            <Portrait key={actor} actor={actor} expression={expression} />
            <div className="story-voice"><small>{copy(STORY_ACTORS[actor].role).split(" · ")[0]}</small><h3>{copy(STORY_ACTORS[actor].name)}</h3>
              <div className="story-lines" aria-live="polite" aria-atomic="true">
                {"actor" in node ? <p key={`${scene.id}-${page}`}>{copy(typeof node.text === "function" ? node.text(journal.choices) : node.text)}</p>
                  : <><p>{t("客人，你想怎么回答？", "How would you answer?")}</p><div className="story-choices">
                    {node.options.map(option => <button key={option.value} type="button" disabled={error || ((replay || page < cursor) && journal.choices[node.choice] !== option.value)}
                      aria-pressed={journal.choices[node.choice] === option.value} onClick={() => proceed(option.value)}>{copy(option.text)}{journal.choices[node.choice] === option.value ? " ✓" : ""}</button>)}
                  </div>{(replay || page < cursor) && <small>{t("这是当时的选择；重温不会改写便笺。", "Your original choice; replaying leaves the note intact.")}</small>}</>}
              </div>
            </div>
          </div>
          <div className="story-controls"><button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("上一句", "Previous")}</button>
            {"actor" in node && <button type="button" className="story-next" disabled={error && !replay} onClick={() => proceed()}>
              {page + 1 < scene.nodes.length ? t("继续聊 ›", "Continue ›") : replay ? t("回到目录", "Back to chapters") : scene.id === "signature" ? t("请澪登记纪念页", "Ask Mio to file our keepsake") : t("收好这张便笺", "Keep this note")}</button>}
          </div>
        </> : <>
          <p className="story-intro">{t("一台停在午夜的钟，一场还没开场的试音会。澪把来访便笺放在这里，等客人有空时聊。", "A clock stuck at midnight. A listening night yet to begin. Mio keeps the invitations here for whenever you have a moment.")}</p>
          <ol className="story-chapters">{CHAPTER_ONE.map((item, index) => {
            const done = journal.completed.includes(item.id), available = item.id === pending;
            return <li key={item.id}><button type="button" disabled={error || !done && !available} onClick={() => visit(item.id)}>
              <span className="story-chapter-number">{String(index + 1).padStart(2, "0")}</span>
              <span><strong>{copy(item.title)}</strong><small>{done ? t("已收好 · 点此重温", "Filed · replay") : available ? t("可以聊了 · 随时暂放", "Ready · pause anytime") : index <= journal.stage ? t("先读完上一张便笺", "Read the previous note first") : copy(item.gate)}</small></span>
              <span aria-hidden="true">{done ? "✓" : available ? "›" : "·"}</span>
            </button></li>;
          })}</ol>
          {journal.completed.includes("signature") && <section className="story-keepsake"><small>MIO'S GUEST REGISTER</small><h3>{t("给这一晚署名", "Put your name on this night")}</h3>
            {keepsakeCopy(journal.choices).map((text, index) => <p key={index}>{copy(text)}</p>)}
            <p className="story-signatures">{t("客人 · 莉卡 · 铃音 · 赤音", "Our guest · Rika · Suzu · Akane")}</p>
            <small>{t("澪 已登记 · 只作纪念", "Filed by Mio · a keepsake only")}</small></section>}
          {journal.completed.includes("clock") && <p className="story-intro">{t("本章完。下一张便笺还在路上——后续剧情尚未开放，不必等在这里。", "Chapter complete. The next note is still on its way—later chapters aren't available yet.")}</p>}
          <p className="story-storage-note">{t("便笺跨新局保留，只存于当前浏览器。全部原始备份含剧情记录；单局复盘包不含，尚不支持跨设备导入剧情。", "Notes persist across new runs in this browser. Raw backups include them; run exports do not. Story import across devices is not available yet.")}</p>
        </>}
      </div>
    </HelpWindow>}
  </>;
}
