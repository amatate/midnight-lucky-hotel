/** @jsxImportSource react */
import type { LineWin } from "@/core/types";
import "./window-street.css";

type Line=LineWin["lineId"];
type Props={
  lit:readonly Line[];
  gold?:readonly Line[];
  preview?:readonly Line[];
  moon?:boolean;
  compact?:boolean;
};

// The five addresses follow the drum legend, not the order the lights came on.
const street:readonly [Line,string,string][]=[
  ["top",           "M-21 27v-5h5v-4h6v-4h20v4h6v4h5v5", "M-10 32H10"],
  ["middle",        "M-21 27v-6h8v-5h6v-5h4V6h6v5h4v5h6v5h8v6", "M-10 39H10"],
  ["bottom",        "M-21 27v-5h10V10h4V7h4V4h6v3h4v3h4v12h10v5", "M-10 46H10"],
  ["diagonal-down", "M-21 27v-7h4v-3h4v-3h5v-3h16v3h5v3h4v3h4v7", "M-10 32L10 46"],
  ["diagonal-up",   "M-21 27v-4h3v-7h6v5h4v-3H8v3h4v-5h6v7h3v4", "M-10 46L10 32"]
];

export function WindowStreet({lit,gold=[],preview=[],moon=false,compact=false}:Props){
  return <svg className="cp-street" viewBox="0 0 288 60" data-dawn={lit.length===5||undefined} data-compact={compact||undefined}
    aria-hidden="true" focusable="false">
    <g shapeRendering="crispEdges">
      <path fill="#a3cfc4" d="M9 9h2v1H9zM48 15h1v2h-1zM106 7h1v1h-1zM169 8h2v1h-2zM190 4h1v1h-1zM267 7h1v1h-1zM280 17h2v1h-2z"/>
      <path stroke="#ffe7ae" d="M58 6v5m-2-2h4M177 13v5m-2-2h4M250 7v5m-2-2h4"/>
      <path fill="#41616c" d="M0 32h8v5h29V28h9V19h6v7h10v9h40V22h6v-7h8v12h9v5h35v-6h8V21h11V26h9v9h38v-5h8v-7h7v7h35V24h8v6h4v30H0Z"/>
      <path fill="#243f4d" d="M0 24h5v6h6v7h34v-5h8v-8h3v-6h3v6h3v14h43v-8h9v-8h6v10h6v6h39V26h7v4h9v8h41v-5h6v-7h6v8h45v-5h9v31H0Z"/>
      <path stroke="#daa777" strokeWidth="2" strokeDasharray="2 4" d="M3 35v22M48 36v16M57 29v25M111 33v24M117 26v22M170 35v16M176 40v20M230 32v24M236 38v16M285 34v24"/>
    </g>
    {moon&&<path className="cp-street-moon" d="M232 3a9 9 0 1 0 7 13A9 9 0 0 1 232 3Z"/>}
    {street.map(([line,roof,route],index)=>{
      const state=gold.includes(line)?"gold":lit.includes(line)?"lit":preview.includes(line)?"preview":"dark";
      return <g key={line} transform={"translate("+(28+index*58)+" 0)"} data-line={line} data-state={state}>
        <g shapeRendering="crispEdges">
          <path d="M-21 25H21V60H-21Z" fill="var(--wall)"/>
          <path d={roof} stroke="var(--copper)" strokeWidth="1" fill="var(--wall)"/>
          <path d="M-22 25H22M-22 53H22M-16 55H16M-18 28V51M18 28V51" stroke="var(--copper)"/>
          <path d="M-21 28v23M21 28v23M-13 58H13" stroke="#41615e" strokeWidth="2"/>
          {index===1&&<path d="M0 2V21M-4 15v6m8-6v6" stroke="#d3b481"/>}
          {index===2?<g shapeRendering="geometricPrecision">
            <circle cy="15" r="6" fill="#ffdda2" stroke="#996643" strokeWidth="1.5"/>
            <path d="M0 10v5l2-3" stroke="#36291d" strokeWidth="1.5" fill="none"/>
          </g>:<path d="M-6 21H6M-3 19H3" stroke="var(--copper)"/>}
        </g>
        <rect className="cp-street-window" x="-14" y="28" width="28" height="22"/>
        <path d="M-5 29v20M5 29v20M-13 35.5H13M-13 42.5H13" stroke="var(--ink)" opacity=".24"/>
        <path className="cp-street-mark" d={route}/>
      </g>;
    })}
  </svg>;
}
