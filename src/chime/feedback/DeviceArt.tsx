/** @jsxImportSource react */
import { useId } from "react";
import type { Core, Part } from "../types";
import engines from "./chime-cores.webp";
import fittings from "./chime-fittings-v1.webp";

// Explicit engraving order. Never use the deal order or a legacy hotel part id.
const coreCell: Record<Core, number> = { kitchen:0, security:1, repair:2, chapel:3 };
const partCell: Record<Part, number> = {
  infection:0, twins:1, rivet:2, lacquer:3,
  sugar:4, watchmaker:5, hymn:6, pastry:7,
  curtain:8, echo:9, warmth:10, supper:11
};

function DeviceArt({id}:{id:Core|Part}) {
  const clip=useId();
  const core=Object.hasOwn(coreCell,id);
  const index=core?coreCell[id as Core]:partCell[id as Part];
  const columns=core?2:4;
  const x=index%columns, y=Math.floor(index/columns);
  // On the cabinet the slot is wider than the drawing. Clip in atlas space,
  // otherwise the neighboring cell can leak into the letterbox on either side.
  return <span className="installed-part-art" data-art-ready="true" data-chime-device={id} aria-hidden="true">
    <svg viewBox={x+" "+y+" 1 1"} focusable="false">
      <defs><clipPath id={clip}><rect x={x} y={y} width={1} height={1}/></clipPath></defs>
      <image href={core?engines:fittings} width={columns} height={core?2:3} clipPath={"url(#"+clip+")"}/>
    </svg>
  </span>;
}

export const art=(id:Core|Part)=><DeviceArt id={id}/>;
