/** @jsxImportSource react */
import { ChimeDrums } from "../ChimeDrums";
import { flightOf } from "../feedback/PinFlight";
import { translateFor } from "../copy";
import { playName } from "../feedback/match";
import { gridAt, nudgeStops } from "../score";
import type { Core, Action } from "../types";
import type { Ticket } from "../campaign";

// A movable notch always starts from the untouched track. A previous
// trial may have changed the strip, even on a different slip.
export function NotchBoard({ticket,untouched,core,english,reduce,test,allDevices=false}:{
  ticket:Ticket;untouched:Ticket;core:Core;english:boolean;reduce:boolean;test:(move:Action)=>void;allDevices?:boolean;
}){
  const {before,stops}=untouched;
  const t=translateFor(english);
  return <>
    <div className="wl-board">
      <ChimeDrums flight={flightOf(ticket)} lightweight vine={ticket.lamp} grid={ticket.grid} strips={ticket.before.reels} spinning={false} reducedMotion={reduce}
        english={english} highlighted={ticket.lines} preview={typeof ticket.action==="number"?ticket.action:null}
        marked={ticket.effects.filter(e=>allDevices?!["base","recheck","lamp"].includes(e.source):e.source===core).flatMap(e=>e.cells??[])}
        spinId={ticket.ordinal} onColumn={test} onSwipe={test}/>
    </div>
    <div className="wl-nudges">{([0,1,2] as const).map(col=>{
      const sym=gridAt(before.reels,nudgeStops(before.reels,stops,col))[col][2];
      return <button type="button" key={col} aria-pressed={ticket.action===col} onClick={()=>test(col)}>
        <img alt="" src={import.meta.env.BASE_URL+"art/reels/"+sym+"-v2.webp"}/>
        ↑ {playName(col,t)}
      </button>;
    })}</div>
  </>;
}
