/** @jsxImportSource react */
import { useState } from "react";
import { ChimeBackup } from "./ChimeBackup";

interface Props {
  english:boolean;
  onRetry:()=>boolean;
  onBack:()=>void;
  onTemporary:()=>void;
}

// Don't present a writable, empty machine as the player's unreadable stay.
// Retrying means reading from disk, never saving a temporary substitute.
export function ReadFailure({english,onRetry,onBack,onTemporary}:Props){
  const t=(zh:string,en:string)=>english?en:zh;
  const [retried,retry]=useState(0);
  function reopen(){if(!onRetry())retry(i=>i+1);}
  return <section className="chime-read-failure" lang={english?"en":"zh-CN"}>
    <h2>{t("暂时读不到入住记录","Couldn’t open this stay")}</h2>
    <p role="alert">{retried?t("还是读不到入住记录。先别清除网站数据。","Still unavailable. Don’t clear site data."):
      t("还没开新局，也没覆盖旧档。请检查存储权限，或更新游戏后再试。","No new stay started. Your save is untouched. Check storage access or update the game.")}</p>
    <div className="chime-backup-actions">
      <button type="button" onClick={reopen}>{t("重新读档","Retry loading")}</button>
      <button type="button" onClick={onBack}>{t("返回前台","Back to reception")}</button>
    </div>
    <ChimeBackup key={retried} english={english} onRestored={onRetry}/>
    <div className="chime-backup-actions"><button type="button" onClick={onTemporary}>
      {t("先玩临时局 · 不保存入住记录","Play a temporary stay · No autosave")}
    </button></div>
  </section>;
}
