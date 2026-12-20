import type { Grid, LineWin, ReelIndex, ReelSet, ServiceId } from "@/core/types";

export type Core = ServiceId;
export type Action = "keep" | "chime" | ReelIndex;
export type Lamp = "diagonal-up" | "diagonal-down";
export const PARTS = [
  "infection", "twins", "rivet", "lacquer",
  "sugar", "watchmaker", "hymn", "pastry",
  "curtain", "echo", "warmth", "supper"
] as const;
export type Part = typeof PARTS[number];
export type Source = Core | Part | "lamp" | "base" | "recheck";

export interface Machine {
  core: Core;
  reels: ReelSet;
  parts: readonly Part[];
  fruit: number;
  scrap: number;
  omen: number;
  silver: number;
  sugar: number;
  warmth: boolean;
  hymn: boolean;
  pastry: boolean;
  rivet: ReelIndex | null;
  /** One lemon can take permanent root in each room. */
  rooted?: boolean;
  meal: "fruit" | "other";
  // Per-round triggers; reset at the end of each three-ticket round.
  used: readonly (Part | "repair")[];
}

export function newMachine(core:Core, reels:ReelSet): Machine {
  return {core, reels, parts:[], fruit:1, scrap:0, omen:0, silver:0, sugar:0,
    warmth:false, hymn:false, pastry:false, rivet:null, meal:"fruit", used:[]};
}

export interface Effect {
  source: Source;
  amount: number;
  cells?: readonly (readonly [number, number])[];
}

export interface Settlement {
  grid: Grid;
  lines: readonly LineWin[];
  effects: readonly Effect[];
  payout: number;
  machine: Machine;
}
