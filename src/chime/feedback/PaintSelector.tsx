/** @jsxImportSource react */
import type { T } from "../copy";
import type { Machine } from "../types";
export type Paint=NonNullable<Machine["paint"]>;
export const paintName=(mode:Paint,t:T)=>mode==="dab"?t("点漆","Dab"):t("厚涂","Coat");

export function PaintSelector({mode,t,choose}:{mode:Paint;t:T;choose:(p:Paint)=>void}){
  return <div className="cf-paint" role="group" aria-label={t("黄铜漆涂法","Brass paint technique")}>
    {(["dab","coat"] as const).map(id=><button key={id} type="button" aria-pressed={id===mode}
      onClick={()=>{if(id!==mode)choose(id)}}>
      <b>{paintName(id,t)}</b>
      <small>{id==="dab"?t("拨齿补铃 · 仅本盘","Nudge · one spin"):t("水果变铃 · 永久","Fruit → bell · permanent")}</small>
    </button>)}
  </div>;
}
