/** @jsxImportSource react */
import { useMemo, useRef, useState } from "react";
import { downloadText } from "@/app/download-text";
import { summarizeStay } from "./stay-summary";
import { BackupError, MAX_BACKUP_BYTES, inspectChime, planRecovery, type Field, type Issue, type Summary } from "./backup";
import "./backup.css";

const warnings: Record<Issue, [string,string]> = {
  empty: ["暂无可导出的故事模式记录。","There is no story-mode data to export yet."],
  size: ["文件超过 2 MB，未写入。","File over 2 MB. Nothing was written."],
  invalid: ["备份不完整、格式不符或版本较新。没有写入。","Incomplete, incompatible or newer backup. Nothing was written."],
  local: ["本机含损坏或版本较新的记录，已保留原档。","A local record is damaged or newer. Kept the original."],
  stale: ["本机记录已在别处改变。请重新选择文件，核对后再恢复。","Local progress changed elsewhere. Select the file again to review it."],
  storage: ["无法完成操作，请检查文件和浏览器剩余空间。","Could not finish. Check the file and available browser storage."],
  partial: ["上次恢复未完成。请保留副本，关闭其他游戏标签页，重新载入并核对进度。","Unfinished restore. Keep your copy, close other game tabs, reload and check your progress."]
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
  return summarizeStay(info,en);
}

type Recovery = ReturnType<typeof planRecovery>;
type Local = ReturnType<typeof inspectChime>;

function readLocal(): Local|null {
  try { return inspectChime(); }
  catch { return null; }
}

function LocalCopy({snapshot,english,acknowledge}:{
  snapshot:Local; english:boolean; acknowledge?:(saved:boolean)=>void;
}) {
  const [result,setResult]=useState<"requested"|"blocked"|"manual">();
  const t=(zh:string,en:string)=>english?en:zh;
  // Very large local records can be valid but exceed the portable file cap.
  // An export error must never prevent access to the original bytes.
  const checked=useMemo(()=>{
    if(!snapshot.unreadable.length){
      try { return snapshot.portable(); } catch { return null; }
    }
    return null;
  },[snapshot]);
  const raw=checked===null;
  const data=checked??snapshot.raw;
  const filename=raw?"midnight-chime-raw":"midnight-chime-before";
  const name=t("本机副本","Local copy");
  function download(){
    try {
      downloadText(filename+"-"+Date.now()+".json",data);
      setResult("requested");
    } catch { setResult("blocked"); }
  }
  return <div className="chime-copy">
    <p>{raw?t("原始副本保留全部原文，供排错用，不能直接导入。请先检查是否有更新版本。","Raw copies preserve the original text for support, not direct import. Check for a newer version first."):
      t("先保存当前记录。恢复后如需撤销替换，请重新导入这份副本。","Save this device’s data first. Import the copy to undo a replacement.")}</p>
    <div className="chime-backup-actions"><button type="button" onClick={download}>
      {raw?t("导出原始副本","Export raw copy"):t("保存替换前副本","Save current copy")}
    </button></div>
    {result==="requested"&&<p role="status">{t("已请求下载，请确认文件确实保存。","Download requested. Check that the file was saved.")}</p>}
    {result==="blocked"&&<p role="alert">{t("下载失败，请手动复制。","Download failed. Copy the text below.")}</p>}
    <details><summary>{t("手动复制副本","Copy manually")}</summary>
      <textarea aria-label={name} rows={3} readOnly value={data}
        onFocus={e=>{e.currentTarget.select();setResult("manual");}}/>
    </details>
    {acknowledge&&<label className="chime-pick"><input type="checkbox" disabled={!result||result==="blocked"}
      onChange={e=>acknowledge(e.currentTarget.checked)}/>{t("我已另存本机副本","I saved a separate copy")}</label>}
  </div>;
}

export function ChimeBackup({english,onRestored}: { english:boolean; onRestored:()=>void }) {
  const [preview,setPreview]=useState<Recovery|null>(null);
  const [local,setLocal]=useState(readLocal);
  const [picked,setPicked]=useState<Field[]>([]);
  const [kept,setKept]=useState(false);
  const [notice,setNotice]=useState<Issue|"saved"|"export"|"reading"|null>(null);
  const input = useRef<HTMLInputElement>(null);
  const t=(zh:string,en:string)=>english?en:zh;
  const report=(e:unknown)=>setNotice(e instanceof BackupError?e.issue:"storage");
  const changes = preview?.rows.filter(row=>row.changed) ?? [];
  const replacing = changes.some(r=>picked.includes(r.field)&&(r.current!==null||r.unreadable));
  const snapshot = preview?.local??local;
  const labels = { stay:t("入住与房卡","Stay & keys"), story:t("剧情","Story"), lab:t("试机配方","Recipes") };
  function backup() {
    try {
      const fresh=preview?.local??inspectChime();
      setLocal(fresh);
      downloadText("midnight-chime-"+new Date().toISOString().slice(0,10)+".json",fresh.portable());
      setNotice("export");
    } catch (error) { report(error); }
  }
  async function inspect(file:File) {
    setPreview(null);
    setPicked([]);
    setKept(false);
    setNotice("reading");
    try {
      if (file.size>MAX_BACKUP_BYTES) throw new BackupError("size");
      const plan=planRecovery(await file.text());
      setPreview(plan);
      setLocal(plan.local);
      // A fresh device can take the whole file. On a device with any prior
      // history, even a missing sibling must be selected intentionally.
      if (plan.rows.every(r=>!r.current&&!r.unreadable)) {
        setPicked(plan.rows.filter(r=>r.changed).map(r=>r.field));
      }
      setNotice(null);
    } catch(error) { report(error); }
  }
  function confirm() {
    if (!preview || !picked.length || (replacing&&!kept)) return;
    setPreview(null);
    try { preview.apply(picked,kept); }
    catch(error) { setLocal(readLocal());report(error);return; }
    setLocal(readLocal());
    setNotice("saved");
    onRestored();
  }
  return <section className="chime-backup" aria-label={t("第十三声备份","Chime backup")}>
    <h3>{t("第十三声 · 跨设备备份","The Thirteenth Chime · Transfer")}</h3>
    <p>{t("只备份入住、房卡、剧情和试机配方。原版酒店、经典机台和设置不受影响。","Includes this story's stay, keys, dialogue and recipes. Original hotel, classic machines and settings stay untouched.")}</p>
    {!!snapshot?.unreadable.length&&<p role="alert">{t("未能读取：","Couldn’t read: ")}
      {snapshot.unreadable.map(f=>labels[f]).join(english?", ":"、")}
      {t("。可导出其余记录，或选择完好的备份单独修复。",". Export the readable data or choose a good backup to repair individual sections.")}</p>}
    {!!snapshot?.unreadable.length&&!preview&&<LocalCopy snapshot={snapshot} english={english}/>}
    <div className="chime-backup-actions">
      <button type="button" onClick={backup} disabled={notice==="reading"||!!snapshot?.unreadable.length&&Object.values(snapshot.summaries).every(r=>!r)}>
        {snapshot?.unreadable.length?t("导出可读部分","Export readable data"):t("导出 JSON","Export JSON")}
      </button>
      <button type="button" onClick={()=>input.current?.click()} disabled={notice==="reading"}>{t("选择备份","Select backup")}</button>
      <input hidden ref={input} type="file" accept=".json,application/json" aria-label={t("选择第十三声备份","Choose Chime backup")}
        onChange={e=>{
          const file=e.currentTarget.files?.[0];
          e.currentTarget.value="";
          if(file)void inspect(file);
        }}/>
    </div>
    {notice && (notice==="saved"?<p role="status">{snapshot?.unreadable.includes("stay")?
      t("已恢复所选部分。入住记录仍未能读取。","Selected sections restored. The stay is still unreadable."):
      t("已恢复，请从前台继续。","Restored. Continue from reception.")}</p>:
      notice==="reading"?<p role="status">{t("正在核对备份…","Checking backup…")}</p>:
      notice==="export"?<p role="status">{t("已请求下载，请检查下载列表。","Download requested. Check your downloads.")}</p>:
      <p role="alert">{warnings[notice][english?1:0]}</p>)}
    {preview && <div className="chime-backup-review">
      <h4>{changes.length?t("只恢复勾选项","Restore selected sections"):t("没有需要恢复的差异","Nothing to restore")}</h4>
      {preview.rows.map(row=><div className="chime-backup-row" key={row.field}>
        <label className="chime-pick">
          {row.changed&&<input type="checkbox" checked={picked.includes(row.field)}
            aria-label={labels[row.field]} onChange={e=>{
              const checked=e.currentTarget.checked;
              setPicked(old=>checked?[...old,row.field]:old.filter(f=>f!==row.field));
              setKept(false);
            }}/>}
          <b>{labels[row.field]} · {!picked.includes(row.field)?t("保留","Keep"):row.current||row.unreadable?t("替换","Replace"):t("新增","Add")}</b>
        </label>
        <span>{t("本机：","Local: ")}{row.unreadable?t("暂时无法读取","Unreadable"):summary(row.current,english)}</span>
        {row.changed && <span>{t("备份：","File: ")}{summary(row.incoming,english)}</span>}
      </div>)}
      {changes.length>0&&<p>{t("已有记录默认保留。关闭其他游戏页面后再确认，勾选的项目会替换，不合并。","Existing progress is kept by default. Close other game tabs. Selected items replace rather than merge.")}</p>}
      {replacing&&<LocalCopy key={picked.join(",")} snapshot={preview.local} english={english} acknowledge={setKept}/>}
      <div className="chime-backup-actions">
        <button type="button" onClick={()=>{setNotice(null);setPreview(null)}}>{changes.length?t("取消","Cancel"):t("关闭","Close")}</button>
        {changes.length>0 && <button type="button" disabled={!picked.length||(replacing&&!kept)} onClick={confirm}>{t("确认恢复","Confirm restore")} · {picked.length}</button>}
      </div>
    </div>}
  </section>;
}
