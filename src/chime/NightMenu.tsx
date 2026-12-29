import { useId, useState, type ReactNode } from "react";
import { AudioSettings } from "@/app/components/AudioSettings";
import { LanguageSelector } from "@/app/components/LanguageSelector";
import { KeepsakeArt } from "@/app/components/UiArtwork";
import type { T } from "./copy";
import type { useDrumBudget } from "./feedback/motion-budget";
import "./night-menu.css";

type Destination = "ledger" | "cards" | "duo" | "story" | "machine" | "guide" | "new";
type Settings = {
  t: T;
  reduce: boolean;
  setReduce: (value: boolean) => void;
  budget: ReturnType<typeof useDrumBudget>;
};
type Menu = Settings & {
  roomName: string;
  bag: number;
  seed: number;
  signatures: number;
  finale: string | null;
  labels: Record<Destination, readonly [string, string]>;
  open: (page: Destination | "clock" | "lesson" | "exhibition" | "twins" | "finale") => void;
  home: () => void;
  labButton: ReactNode;
};

function NightSettings({ t, reduce, setReduce, budget }: Settings) {
  function changeMotion(checked: boolean) {
    setReduce(checked);
    try { localStorage.setItem("midnight-lucky-hotel.reduce-flash", checked ? "1" : "0"); }
    catch { /* session only */ }
  }
  return <>
    <LanguageSelector />
    <label className="inline-check">
      <input type="checkbox" checked={reduce} onChange={e => changeMotion(e.target.checked)} />
      {t("减弱动态", "Reduce motion")}
    </label>
    <label className="inline-check">
      <input type="checkbox" checked={budget.lightweight} onChange={e => budget.select(e.target.checked)} />
      {t("轻量转轮", "Lightweight reels")}
    </label>
    <small className="c-motion-caption">{budget.automatic
      ? t("刚才掉帧，已暂用轻量模式。取消勾选可重试 3D。", "Slow frames detected. Uncheck to retry 3D.")
      : reduce ? t("减弱动态已开启，转轮将直接停稳。", "Reduced motion is on. Reels settle immediately.")
      : t("保留转动和回弹，关闭 3D 与飞币。", "Keeps the spin and bounce without 3D or flying coins.")}</small>
    <details className="c-audio-options"><summary>{t("音乐与音效", "Music & sound")}</summary><AudioSettings /></details>
  </>;
}

export function NightMenu({ roomName, bag, seed, signatures, finale, labels, open, home, labButton, ...settings }: Menu) {
  const { t } = settings;
  const [showSettings, setShowSettings] = useState(false);
  const settingsId = useId();
  return <div className="night-menu">
    <div className="nm-room">
      <strong>{roomName}</strong><span>{t("旅费", "Bag")} {bag}</span><small>{t("种子", "Seed")} {seed}</small>
    </div>
    <div className="c-menu-grid nm-navigation">
      <button type="button" onClick={home}><span aria-hidden="true">‹ </span>{t("回前台", "Back to reception")}</button>
      <button type="button" aria-controls={settingsId} aria-expanded={showSettings} onClick={() => setShowSettings(!showSettings)}>
        {t("设置", "Settings")} <span aria-hidden="true">{showSettings ? "−" : "+"}</span>
      </button>
    </div>
    <div className="nm-preferences" id={settingsId} hidden={!showSettings}>
      {showSettings && <NightSettings {...settings} />}
    </div>

    <section>
      <h3>{t("本房 · 搭档与收藏", "Room · Partners & keepsakes")}</h3>
      <div className="c-menu-grid nm-directory">
        {(["ledger", "cards", "duo", "story", "machine", "guide"] as const).map(id =>
          <button type="button" key={id} onClick={() => open(id)}>
            {id === "ledger" && <KeepsakeArt id="read-ledger" />}
            {id === "cards" && <KeepsakeArt id="eight-parts" />}
            <span>{id === "duo" && "♪ "}{t(...labels[id])}{id === "duo" && " · " + signatures + "/4"} ›</span>
          </button>
        )}
        {finale && <button type="button" className="nm-wide" onClick={() => open("finale")}>{finale} ›</button>}
      </div>
    </section>
    <section>
      <h3>{t("练习场", "Practice")}</h3>
      <div className="c-menu-grid nm-practice">
        {labButton}
        <button type="button" onClick={() => open("clock")}>{t("机芯练习 · 一齿之差", "Core puzzle · One notch apart")} ›</button>
        <button type="button" onClick={() => open("lesson")}>{t("工房谜题 · 消失的 30 分", "Workshop puzzle · The missing 30")} ›</button>
        <button type="button" onClick={() => open("exhibition")}>{t("赤音练习赛 · 少拿十分也能赢", "Akane · Win with ten less")} ›</button>
        <button type="button" onClick={() => open("twins")}>{t("双星谜题 · 最后一张券", "Twin Star puzzle · Last ticket")} ›</button>
      </div>
    </section>
    <div className="nm-restart">
      <small>{t("重开后换新机台，清空今晚的签名", "Resets the machine and tonight’s signatures")}</small>
      <button type="button" onClick={() => open("new")}>{t(...labels.new)} ›</button>
    </div>
  </div>;
}
