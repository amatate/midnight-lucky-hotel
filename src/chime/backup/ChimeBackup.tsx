/** @jsxImportSource react */
import { useRef, useState } from "react";
import { downloadText } from "@/app/archive-copy";
import { ROOMS } from "../campaign";
import { BackupError, MAX_BACKUP_BYTES, makeBackup, previewBackup, type Issue, type RestorePreview, type Summary } from "./backup";
import "./backup.css";

const warnings: Record<Issue, [string,string]> = {
  empty: ["暂无可导出的故事模式记录。","There is no story-mode data to export yet."],
  size: ["文件超过 2 MB，未写入。","File over 2 MB. Nothing was written."],
  invalid: ["备份不完整、格式不符或版本较新。没有写入。","Incomplete, incompatible or newer backup. Nothing was written."],
  local: ["本机含损坏或版本较新的记录，已保留原档。","A local record is damaged or newer. Kept the original."],
  stale: ["本机记录已在别处改变。请重新选择文件，核对后再恢复。","Local progress changed elsewhere. Select the file again to review it."],
  storage: ["无法完成操作，请检查文件和浏览器剩余空间。","Could not finish. Check the file and available browser storage."],
  partial: ["未能完整还原。请保留备份，重新载入并核对三项进度。","Could not fully roll back. Keep the backup, reload and check all three records."]
};

function summary(info: Summary | null, en: boolean) {
  if (!info) return en ? "None" : "无记录";
  const count=(n:number, label:string)=>n+" "+label+(n===1?"":"s");
  if (info.type === "lab") {
    const names = info.names.length ? " · "+info.names.join(en?", ":"、")+(info.recipes>2?"…":"") : "";
    return (en ? count(info.recipes,"recipe") : `${info.recipes} 张配方`) + names;
  }
  if (info.type === "story") {
    const next = info.next ? (en?" · Next: ":" · 下一场：")+info.next[en?1:0] : "";
    return (en ? count(info.completed,"scene")+" · "+count(info.choices,"choice") :
      `读完 ${info.completed} 场 · 选择 ${info.choices} 次`) + next;
  }
  const room=ROOMS[info.room]!;
  return en ? `${room.en} · ${count(info.turn,"spin")} · ${count(info.cards,"key")} · Seed ${info.seed} · #${info.revision}` :
    `${room.zh} · ${info.turn} 转 · ${info.cards} 张卡 · 种子 ${info.seed} · #${info.revision}`;
}

export function ChimeBackup({english,onRestored}: { english:boolean; onRestored:()=>void }) {
  const [preview,setPreview]=useState<RestorePreview|null>(null);
  const [notice,setNotice]=useState<Issue|"saved"|"export"|"reading"|null>(null);
  const input = useRef<HTMLInputElement>(null);
  const t=(zh:string,en:string)=>english?en:zh;
  const report=(e:unknown)=>setNotice(e instanceof BackupError?e.issue:"storage");
  const changes = preview?.rows.filter(row=>row.changed) ?? [];
  const labels = { stay:t("入住与房卡","Stay & keys"), story:t("剧情","Story"), lab:t("试机配方","Recipes") };
  function backup() {
    try {
      downloadText("midnight-chime-"+new Date().toISOString().slice(0,10)+".json",makeBackup());
      setNotice("export");
    } catch (error) { report(error); }
  }
  async function inspect(file:File) {
    setPreview(null);
    setNotice("reading");
    try {
      if (file.size>MAX_BACKUP_BYTES) throw new BackupError("size");
      setPreview(previewBackup(await file.text()));
      setNotice(null);
    } catch(error) { report(error); }
  }
  function confirm() {
    if (!preview || !changes.length) return;
    setPreview(null);
    try { preview.apply(); }
    catch(error) { report(error); return; }
    setNotice("saved");
    onRestored();
  }
  return <section className="chime-backup" aria-label={t("第十三声备份","Chime backup")}>
    <h3>{t("第十三声 · 跨设备备份","The Thirteenth Chime · Transfer")}</h3>
    <p>{t("只备份入住、房卡、剧情和试机配方。原版酒店、经典机台和设置不受影响。","Includes this story's stay, keys, dialogue and recipes. Original hotel, classic machines and settings stay untouched.")}</p>
    <div className="chime-backup-actions">
      <button type="button" onClick={backup} disabled={notice==="reading"}>{t("导出 JSON","Export JSON")}</button>
      <button type="button" onClick={()=>input.current?.click()} disabled={notice==="reading"}>{t("选择备份","Select backup")}</button>
      <input hidden ref={input} type="file" accept=".json,application/json" aria-label={t("选择第十三声备份","Choose Chime backup")}
        onChange={e=>{
          const file=e.currentTarget.files?.[0];
          e.currentTarget.value="";
          if(file)void inspect(file);
        }}/>
    </div>
    {notice && (notice==="saved"?<p role="status">{t("已恢复，请从前台继续。","Restored. Continue from reception.")}</p>:
      notice==="reading"?<p role="status">{t("正在核对备份…","Checking backup…")}</p>:
      notice==="export"?<p role="status">{t("已请求下载，请检查下载列表。","Download requested. Check your downloads.")}</p>:
      <p role="alert">{warnings[notice][english?1:0]}</p>)}
    {preview && <div className="chime-backup-review">
      <h4>{changes.length?t("核对恢复内容","Review restore"):t("没有需要恢复的差异","Nothing to restore")}</h4>
      {preview.rows.map(row=><div className="chime-backup-row" key={row.field}>
        <b>{labels[row.field]} · {!row.changed?t("保留","Keep"):row.current?t("替换","Replace"):t("新增","Add")}</b>
        <span>{t("本机：","Local: ")}{summary(row.current,english)}</span>
        {row.changed && <span>{t("备份：","File: ")}{summary(row.incoming,english)}</span>}
      </div>)}
      {changes.length>0 && <p>{t("确认后直接替换上列不同项，不合并。建议先导出本机记录。","Replaces the changed sections above, without merging. Export this device's data first.")}</p>}
      <div className="chime-backup-actions">
        <button type="button" onClick={()=>{setNotice(null);setPreview(null)}}>{changes.length?t("取消","Cancel"):t("关闭","Close")}</button>
        {changes.length>0 && <button type="button" onClick={confirm}>{t("确认恢复","Confirm restore")} · {changes.length}</button>}
      </div>
    </div>}
  </section>;
}
