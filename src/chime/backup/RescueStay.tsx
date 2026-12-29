/** @jsxImportSource react */
import { useMemo, useState } from "react";
import { downloadText } from "@/app/download-text";
import { roomAt } from "../campaign";
import type { Session } from "../journal";
import { makeRescueBackup, type CompanionStatus } from "./backup";
import "./backup.css";

interface Props {
  session: Session;
  english: boolean;
  temporary?: boolean;
  onRetry: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

const labels:Record<CompanionStatus,readonly [string,string]> = {
  included: ["已包含","Included"],
  empty: ["暂无记录","No record"],
  denied: ["无法读取，已跳过","Skipped · no access"],
  invalid: ["损坏或版本较新，已跳过","Skipped · damaged or newer"]
};

export function RescueStay({session,english,temporary,onRetry,onDiscard,onCancel}:Props) {
  const [confirm,setConfirm] = useState(false);
  const [download,setDownload] = useState<"requested"|"failed"|null>(null);
  const t=(zh:string,en:string)=>english?en:zh;
  const {stay,book}=session;
  const room=roomAt(stay);
  // Keep the listed sections and the downloaded data identical, even when
  // another tab edits its local records while the player reads this dialog.
  const rescue = useMemo(()=>{
    try { return makeRescueBackup(session); }
    catch { return null; }
  },[session]);

  function exportFile(){
    if(!rescue)return;
    try {
      downloadText("chime-rescue-"+stay.seed+"-"+book.revision+".json",rescue.text);
      setDownload("requested");
    } catch { setDownload("failed"); }
  }
  return <section className="chime-rescue">
    <p role="alert">{temporary?t("这是临时局，不会覆盖旧档。请导出后再离开。","Temporary stay. It won’t replace the original. Export before leaving."):
      t("这局还没存好。离开或重新入住，会丢掉未保存的进度。","This stay hasn’t been saved. Leaving or checking in again will lose unsaved progress.")}</p>
    <strong>{t(room.zh,room.en)} · {t("房卡 ","Keys ")}{book.collection.length} · {t("种子 ","Seed ")}{stay.seed}</strong>
    {rescue ? <>
      <p>{t("先把当前这局和房卡存成文件。导出不会改动其他窗口的进度。","Save this stay and its keys to a file. Exporting won’t change progress in other tabs.")}</p>
      <ul>
        <li>{t("本机剧情","Local story")} · {t(...labels[rescue.story])}</li>
        <li>{t("试机配方","Recipes")} · {t(...labels[rescue.lab])}</li>
      </ul>
      <button type="button" className="c-gold" onClick={exportFile}>{t("导出这局 JSON","Export this stay as JSON")}</button>
      {download==="requested"&&<p role="status">{t("已请求下载，请确认文件已保存再离开。","Download requested. Check that the file was saved before leaving.")}</p>}
      {download==="failed"&&<p role="alert">{t("未能下载。请展开下方备份，复制完整内容。","Download failed. Open the backup below and copy all the text.")}</p>}
      <details>
        <summary>{t("无法下载？手动复制 JSON","Can’t download? Copy the JSON")}</summary>
        <textarea aria-label={t("这局的备份","Stay backup")} readOnly rows={3} spellCheck={false}
          onFocus={e=>e.currentTarget.select()} value={rescue.text}/>
      </details>
      <small>{t("恢复时，在前台的「历史与存档」中选择这个 .json 文件。","To restore, select the .json file in History & saves at reception.")}</small>
      {[rescue.story,rescue.lab].some(s=>s==="invalid"||s==="denied")&&
        <small>{t("如果本机无法恢复，请换一个浏览器导入，先别清除本机数据。","If restore is blocked here, try another browser. Keep this browser’s data intact.")}</small>}
    </> : <p role="alert">{t("这局未通过备份校验，请先返回游戏或重试保存。","This stay failed backup checks. Return to the game or retry saving.")}</p>}
    <div className="chime-backup-actions">
      <button type="button" onClick={onCancel}>{t("返回本局","Stay here")}</button>
      {!temporary&&<button type="button" onClick={()=>{setConfirm(false);onRetry();}}>{t("重试保存","Retry save")}</button>}
    </div>
    {confirm?<div className="chime-rescue-confirm">
      <p role="alert">{t("确定放弃吗？未导出的进度无法找回。","Discard this stay? Progress you haven’t exported cannot be recovered.")}</p>
      <button type="button" onClick={()=>setConfirm(false)}>{t("不放弃","Keep this stay")}</button>
      <button type="button" className="chime-rescue-loss" onClick={onDiscard}>{t("确认放弃未保存进度","Confirm discard")}</button>
    </div>:<button type="button" className="chime-rescue-loss" onClick={()=>setConfirm(true)}>{t("放弃未保存进度…","Discard unsaved progress…")}</button>}
  </section>;
}
