/** @jsxImportSource react */
import { useRef, useState } from "react";
import { downloadText } from "@/app/archive-copy";
import { BundleError, DEVICE_LIMIT, exportDevice, previewDevice, type DevicePlan, type Group } from "./bundle";
import { TransferError } from "./transaction";
import "@/chime/backup/backup.css";
import "./transfer.css";

const groups:Record<Group,[string,string]>={
  stay:["第十三声 · 入住与房卡","Chime · stay & keys"],story:["第十三声 · 剧情","Chime · story"],recipes:["试机配方","Lab recipes"],
  hotel:["原版酒店 · 全部局与收藏","Original stay · all runs & favorites"],guests:["住客手册","Guestbook"],earlyStory:["原版剧情","Original story"],
  workshop:["工坊蓝图","Blueprints"],parts:["部件发现","Discoveries"],
  classic:["经典机台","Original cabinet"],diamond:["双倍钻石","Double Diamond"],wheel:["午夜轮盘","Midnight Wheel"],vault:["金库 777","Vault 777"],
  sound:["音乐与音效","Audio"],language:["语言","Language"],flash:["减少闪光","Reduce flashes"],light:["第十三声 · 轻量转轮","Chime · lightweight reels"],coins:["立体金币","3D coins"],lesson:["经典教学","Classic tutorial"]
};
type Issue=BundleError["issue"]|TransferError["code"];
const errors:Record<Issue,[string,string]>={
  empty:["还没有可备份的记录。","No progress to export yet."],
  invalid:["请选择完整搬家文件。单独的《第十三声》备份请在下方导入。","Select a valid full transfer file. Use the Chime panel below for story-only backups."],
  local:["本机有损坏或较新版本的记录，原档已保留。","A local record is damaged or newer. Originals kept."],
  size:["文件超过 16 MB。","File exceeds 16 MB."],
  quota:["回滚空间不足。请少选几项，或使用下方的单独备份。","Not enough rollback space. Select fewer items or use an individual backup below."],
  stale:["本机存档有变化。请关闭其他游戏页面，重新选文件核对。","Local data changed. Close other game tabs and select the file again."],
  rollback:["恢复中断，需重新载入。请保留备份，不要清除网站数据。","Restore interrupted. Reload and keep the file. Do not clear site data."],
  storage:["操作失败。请检查文件或浏览器存储权限。","Check your file and browser storage permissions."]
};

function backToDesk(languageChanged:boolean) {
  // A share link can override language. Preserve it unless replacing language.
  const lang=new URLSearchParams(location.search).get("lang");
  location.replace(location.pathname+(!languageChanged&&(lang==="zh"||lang==="en")?"?lang="+lang:""));
}
export function DeviceTransfer({english,onApplied}:{english:boolean;onApplied?:()=>void}){
  const input=useRef<HTMLInputElement>(null);
  const [plan,setPlan]=useState<DevicePlan|null>(null);
  const [picked,setPicked]=useState<Group[]>([]);
  const [review,setReview]=useState(false);
  const [status,setStatus]=useState<Issue|"reading"|"requested"|null>(null);
  const t=(zh:string,en:string)=>english?en:zh;
  const label=(id:Group)=>groups[id][english?1:0];
  const reset=()=>{setReview(false);setPicked([]);setPlan(null);setStatus(null)};
  const report=(error:unknown)=>{
    const issue=error instanceof TransferError?error.code:error instanceof BundleError?error.issue:"storage";
    setStatus(issue);
    if(issue==="rollback")location.reload();
  };
  function backup(){
    try {
      downloadText("midnight-hotel-"+new Date().toISOString().slice(0,10)+".json",exportDevice());
      setStatus("requested");
    } catch(error){report(error)}
  }
  async function inspect(file:File){
    reset();setStatus("reading");
    try{
      if(file.size>DEVICE_LIMIT)throw new BundleError("size");
      const preview=previewDevice(await file.text(),english);
      setPlan(preview);
      setPicked(preview.rows.filter(row=>row.status==="add").map(row=>row.id));
      setStatus(null);
    }catch(error){report(error)}
  }
  function confirm(){
    if(!plan||!picked.length||!review)return;
    try{plan.apply(picked)}
    catch(error){reset();report(error);return}
    reset();
    if(onApplied)onApplied();else backToDesk(picked.includes("language"));
  }

const replacing=plan?.rows.filter(r=>picked.includes(r.id)&&r.status==="replace")??[];
  const actionable=plan?.rows.some(r=>r.status==="replace"||r.status==="add");
  return <section className="chime-backup device-transfer" aria-label={t("整店搬家","Full transfer")}>
    <h3>{t("整店搬家","Move to a new device")}</h3>
    <p>{t("一份文件，带走《第十三声》、原版酒店、四台经典机和设置。只在你的设备上处理。","One local file for Chime, the original stay, four classic machines and settings. No upload.")}</p>
    <div className="chime-backup-actions">
      <button type="button" onClick={backup} disabled={status==="reading"}>{t("导出整店","Export all")}</button>
      <button type="button" onClick={()=>input.current?.click()} disabled={status==="reading"}>{t("预览搬家文件","Preview file")}</button>
      <input ref={input} hidden type="file" accept=".json,application/json" aria-label={t("选择搬家文件","Choose transfer file")}
        onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";if(f)void inspect(f)}}/>
    </div>
    {status&&(status==="requested"?<p role="status">{t("已请求下载，请检查下载列表。","Download requested. Check your downloads.")}</p>:
      status==="reading"?<p role="status">{t("正在核对…","Checking…")}</p>:<p role="alert">{errors[status][english?1:0]}</p>)}
    {plan&&<div className="chime-backup-review">
      <h4>{review?t("核对所选项目","Check selection"):actionable?t("只恢复勾选项","Choose what to restore"):t("没有可恢复的差异","No changes to restore")}</h4>
      {!review&&<p>{t("已有进度默认不替换。文件没带的内容会保留。","Existing progress stays unless selected. Missing data stays untouched.")}</p>}
      {plan.rows.map(({id,status,current,file})=>{
        const selected=picked.includes(id);
        if(review&&!selected)return null;
        const editable=(status==="replace"||status==="add");
        return <label key={id} className="device-row" data-selected={selected}>
          {!review&&editable&&<input type="checkbox" checked={selected} onChange={()=>setPicked(old=>selected?old.filter(x=>x!==id):[...old,id])}/>}
          <b>{label(id)} · {selected?(status==="add"?t("新增","Add"):t("替换","Replace")):t("保留","Keep")}</b>
          {editable&&<span>{t("本机：","Local: ")}{current} · {t("文件：","File: ")}{file}</span>}
          {status==="shadowed"&&<span>{t("旧快照不会替换本机主档。","Legacy checkpoints cannot replace the local main save.")}</span>}
        </label>;
      })}

{review&&<>
        {replacing.length>0&&<p className="device-warning">{t("将替换以下进度，不能合并：","Replaces without merging: ")}{replacing.map(r=>label(r.id)).join(english?", ":"、")}</p>}
        <p>{t("请先备份本机，关闭其他游戏标签页。恢复后会回到前台。","Export a local copy and close other game tabs. Restoring returns to reception.")}</p>
      </>}
      <div className="chime-backup-actions">
        <button type="button" onClick={review?()=>setReview(false):reset}>{review?t("返回修改","Edit"):t("关闭预览","Close preview")}</button>
        {actionable&&<button type="button" disabled={!picked.length} onClick={review?confirm:()=>setReview(true)}>
          {review?t("确认恢复并刷新","Restore & reload"):t("核对所选","Review")} · {picked.length}
        </button>}
      </div>
    </div>}
  </section>;
}
