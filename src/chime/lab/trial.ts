import { drawReels } from "@/core/reels";
import type { Ticket } from "../campaign";
import type { StopSet } from "@/core/types";
import { gridAt, score } from "../score";
import type { Action, Machine, Settlement } from "../types";

export const TICKET = 10;
export const HISTORY = 12;
export interface Setup {
  machine: Machine;
  seed: number;
  gear: boolean;
  index: number;
}
export type TrialTicket = Ticket;

export interface Trial extends Setup {
  start: Setup;
  pending: StopSet | null;
  spins: number;
  gross: number;
  hits: number;
  best: number;
  nudges: number;
  recent: readonly TrialTicket[];
}

export function cloneSetup(machine: Machine, seed: number): Setup {
  // No shared arrays, entropy stream or clocks between an experiment and the hotel.
  return { machine: structuredClone(machine), seed, gear:true, index:0 };
}

export function startTrial(setup: Setup): Trial {
  const start = structuredClone(setup);
  return { ...start, start, pending:null, spins:0, gross:0, hits:0, best:0, nudges:0, recent:[] };
}

export function checkpoint(s:Trial):Setup {
  if (s.pending) throw new Error("Settle the current trial first");
  return {machine:structuredClone(s.machine), seed:s.seed, gear:s.gear, index:s.index};
}

export function roll(s: Trial): Trial {
  if (s.pending) return s;
  const draw = drawReels(s.machine.reels, {value:s.seed});
  return {...s,pending:draw.stops,seed:draw.rng.value};
}

export function canChime(s:Trial):boolean {
  return !!s.pending && s.gear && s.machine.core==="chapel" && s.machine.omen===2 &&
    gridAt(s.machine.reels,s.pending).some(col=>col.includes("seven"));
}

export function inspect(s:Trial, action:Action): Settlement | null {
  if (!s.pending) return null;
  if (action!=="keep" && (!s.gear || (action==="chime" ? !canChime(s) : ![0,1,2].includes(action)))) return null;
  return score(s.machine,s.pending,action,TICKET,s.index===2,null,s.gear);
}

export function settle(s:Trial,action:Action):Trial {
  const outcome=inspect(s,action);
  if (!outcome || !s.pending) return s;
  const {machine,...values}=outcome, spins=s.spins+1;
  const index=(s.index+1)%3;
  return {...s, machine, spins, index, pending:null,
    gear:index===0 || (s.gear && action==="keep"),
    gross:s.gross+values.payout, hits:s.hits+Number(values.payout>0),
    best:Math.max(s.best,values.payout), nudges:s.nudges+Number(action!=="keep"),
    recent:[{...values,ordinal:spins,action,before:s.machine,gear:s.gear,lamp:null,stops:s.pending},...s.recent].slice(0,HISTORY)};
}

/** Demonstration uses only visible candidate scores. Equal values keep the tooth. */
export function demonstrate(s:Trial):Action {
  let action:Action="keep", best=inspect(s,"keep")?.payout??0;
  if (s.gear && s.pending) {
    for (const candidate of [0,1,2,"chime"] as const) {
      const amount=inspect(s,candidate)?.payout??0;
      if (amount>best) {action=candidate;best=amount;}
    }
  }
  return action;
}
