import { BASE_REELS } from "@/content/base-machine";
import type { ReelIndex, ReelSet, SymbolId } from "@/core/types";
import type { Machine } from "./types";

export type Tune =
  | { kind: "trim"; reel: ReelIndex; index: number }
  | { kind: "copy"; reel: ReelIndex; index: number }
  | { kind: "swap"; reel: ReelIndex; index: number; other: number }
  | { kind: "reset"; reel: ReelIndex };

export const MIN_STOPS = 10;
export const MAX_STOPS = 16;

export const copyable = (s: SymbolId) => s === "cherry" || s === "lemon" || s === "bell" || s === "seven";

function position(value: unknown, length: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < length;
}

// The journal checks the shape; the machine below additionally checks that
// every position exists on the current, possibly already edited, reel.
export function isTune(raw: unknown): raw is Tune {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const edit = raw as Record<string,unknown>;
  if (!position(edit.reel, 3)) return false;
  const fields = Object.keys(edit);
  if (!fields.includes("kind") || !fields.includes("reel")) return false;
  if (edit.kind === "reset") return fields.length === 2;
  if (!fields.includes("index") || !position(edit.index, MAX_STOPS)) return false;
  if (edit.kind === "copy" || edit.kind === "trim") return fields.length === 3;
  return edit.kind === "swap" && fields.length === 4 && fields.includes("other")
    && position(edit.other, MAX_STOPS) && edit.other !== edit.index;
}

/** Preview and commit share one edit. Returning null must not cost a reward.
 * Only the tape changes. In particular, trimming a wild or resetting a reel
 * cannot refund silver and thereby allow more than two permanent welds. */
export function tune(machine: Machine, edit: Tune): Machine | null {
  if (!isTune(edit)) return null;
  const { reel } = edit;
  const strip = machine.reels[reel];
  if (!Array.isArray(strip) || strip.length < MIN_STOPS || strip.length > MAX_STOPS) return null;
  const reels: [...ReelSet] = [...machine.reels];
  if (edit.kind === "reset") {
    const base = BASE_REELS[reel];
    if (strip.length === base.length && base.every((s,i) => s === strip[i])) return null;
    reels[reel] = base;
  } else {
    const { index } = edit;
    if (index >= strip.length) return null;
    const copy: SymbolId[] = [...strip];
    const symbol = copy[index]!;
    if (edit.kind === "trim") {
      if (copy.length <= MIN_STOPS) return null;
      copy.splice(index, 1);
    } else if (edit.kind === "copy") {
      if (copy.length >= MAX_STOPS || !copyable(symbol)) return null;
      copy.splice(index + 1, 0, symbol);
    } else {
      if (edit.other >= copy.length || copy[edit.other] === symbol) return null;
      copy[index] = copy[edit.other]!;
      copy[edit.other] = symbol;
    }
    reels[reel] = copy;
  }
  return { ...machine, reels };
}
