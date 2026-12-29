/** @jsxImportSource react */
import type { T } from "../copy";
import type { Machine } from "../types";

export type RivetMode=NonNullable<Machine["rivetMode"]>;
export const rivetName=(mode:RivetMode,t:T)=>mode==="pin"?t("回钉","Re-pin"):t("松钉","Loose");

export function RivetSelector({mode,t,choose}:{mode:RivetMode;t:T;choose:(mode:RivetMode)=>void}){
  return <div className="cf-paint" role="group" aria-label={t("铆钉模式","Rivet mode")}>
    {(["pin","loose"] as const).map(id=><button key={id} type="button" aria-pressed={id===mode}
      onClick={()=>{if(id!==mode)choose(id);}}>
      <b>{rivetName(id,t)}</b>{" "}
      <small>{id==="pin"?t("拨出顶格补空白","Patch a blank with the top tile"):t("下盘同列多拆料","Extra scrap there next spin")}</small>
    </button>)}
  </div>;
}
