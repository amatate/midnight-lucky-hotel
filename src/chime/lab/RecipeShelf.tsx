/** @jsxImportSource react */
import { useState } from "react";
import { title,type T } from "../copy";
import { art } from "../feedback/DeviceArt";
import { CAPACITY, TEXT_LIMIT, makeRecipe, parseRecipe, readShelf, writeShelf, type Recipe } from "./recipes";
import type { Setup } from "./trial";

function loadShelf() {
  try {return readShelf();}
  catch {return null;}
}

export function RecipeShelf({setup,t,apply}:{setup:Setup;t:T;apply:(setup:Setup)=>void}) {
  const [shelf,setShelf]=useState(loadShelf);
  const [name,setName]=useState(title(t,setup.machine.core)+" · "+setup.seed);
  const [text,setText]=useState("");
  const [pending,setPending]=useState<Recipe|null>(null);
  const [remove,setRemove]=useState<Recipe|null>(null);
  const [notice,setNotice]=useState("");
  const invalid=t("无法读取配方。请检查格式、版本和机件。","Check the recipe format, version and parts.");
  function update(list:Recipe[]) {
    if (!shelf) return;
    try {
      setShelf(writeShelf(shelf.raw,list));
      setRemove(null);
      setNotice(t("配方册已更新。","Recipe book updated."));
    } catch {
      setNotice(t("另一个窗口已更改配方，或空间不足。没有覆盖。","Storage full or another tab made changes. Nothing overwritten."));
    }
  }
  function pack(save:boolean) {
    try {
      const recipe=makeRecipe(name,setup);
      if (save && shelf) {
        if (shelf.recipes.some(r=>r.name===recipe.name)) {
          setNotice(t("同名配方已存在，请换个名字。","That name is taken. Pick another."));
          return;
        }
        update([recipe,...shelf.recipes]);
      } else show(recipe);
    }catch{setNotice(t("请填入有效的配方名。","Enter a valid recipe name."));}
  }
  function show(r:Recipe) {
    setText(JSON.stringify(r));
    setPending(null);
    setNotice(t("已生成配方文本，可复制分享。","Recipe text ready to copy."));
  }
  function check() {
    try {
      setPending(parseRecipe(text));
      setNotice("");
    }catch{setPending(null);setNotice(invalid);}
  }
  async function copy() {
    try{
      await navigator.clipboard.writeText(text);
      setNotice(t("已复制。","Copied."));
    }catch{
      setNotice(t("请在文本框中手动复制。","Select the text and copy manually."));
    }
  }
  const free=shelf && shelf.recipes.length<CAPACITY;
  function label(r:Recipe){
    return <div className="lab-label">{art(r.run.machine.core)}
      <span><b>{r.name}</b><small>{[r.run.machine.core,...r.run.machine.parts].map(p=>title(t,p)).join(" · ")}</small></span>
    </div>;
  }
  return <>
    <p>{t("记录当前轮带、蓄力、槽位与下一转的种子。装入配方会重开试机，不影响入住。",
      "Stores strips, meters, slots and the next seed. Loading restarts practice, not your stay.")}</p>
    <label>{t("机器名","Name")}<input value={name} maxLength={28} onChange={e=>setName(e.target.value)} /></label>
    <div className="lab-row">
      <button className="c-gold" disabled={!free||!name.trim()} onClick={()=>pack(true)}>
        {shelf&&!free?t("配方册已满","Book full"):t("存到本机","Save locally")}
      </button>
      <button disabled={!name.trim()} onClick={()=>pack(false)}>{t("导出文本","Export text")}</button>
    </div>
    <label>{t("粘贴或复制配方","Paste or copy a recipe")}
      <textarea rows={3} spellCheck={false} value={text} autoCapitalize="none" onFocus={e=>e.currentTarget.select()}
        onChange={e=>{setPending(null);setText(e.target.value);setNotice("");}}/>
    </label>
    <div className="lab-row">
      <button disabled={!text} onClick={copy}>{t("复制","Copy")}</button>
      <button disabled={!text||text.length>TEXT_LIMIT} onClick={check}>{t("检查导入","Check import")}</button>
    </div>
    {text.length>TEXT_LIMIT&&<p role="alert">{invalid}</p>}
    {pending&&<div className="lab-saved">{label(pending)}
      <small>{t("轮带长度 ","Strip lengths ")}{pending.run.machine.reels.map(strip=>strip.length).join(" / ")}
        {" · "}{t("种子 ","Seed ")}{pending.run.seed}</small>
      <button className="c-gold" onClick={()=>apply(pending.run)}>{t("试用 · 不自动保存","Try without saving")}</button>
    </div>}
    {notice&&<p role="status">{notice}</p>}
    {shelf?<h3>{t("本机配方","On this device")}　{shelf.recipes.length}/{CAPACITY}</h3>
      :<p role="alert">{t("配方册不可读。已保留原数据，可继续试机、导出。","Recipe book unavailable. Data kept; practice and export still work.")}</p>}
    <button onClick={()=>{setShelf(loadShelf());setNotice("");setRemove(null);}}>{t("重新读取","Reload book")}</button>
    {shelf?.recipes.map(r=><div className="lab-saved" key={r.name}>
      {label(r)}
      <div className="lab-row">
        <button onClick={()=>apply(r.run)}>{t("装入","Load")}</button>
        <button onClick={()=>show(r)}>{t("导出","Export")}</button>
        <button onClick={()=>setRemove(remove===r?null:r)}>{remove===r?t("取消","Cancel"):t("移除","Remove")}</button>
      </div>
      {remove===r&&<button onClick={()=>update(shelf.recipes.filter(item=>item!==r))}>
        {t("确认移除本机配方：","Confirm removal: ")}{r.name}
      </button>}
    </div>)}
  </>;
}
