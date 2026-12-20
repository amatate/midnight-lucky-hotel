import type { Effect, LineWin, PartId, PartInstance, ResolveContext, ResolveSignal } from "@/core/types";
import { readAuthorizedChapelPart } from "@/core/settlement";
import { evaluateBaseWins } from "@/core/paylines";
import { BASE_PAYTABLE } from "@/content/base-machine";

const CHAPEL_PART_IDS = new Set<PartId>(["votive-candle", "omen-collector", "triple-blessing", "midnight-bell", "martyr-coin"]);

function votiveCandle(part: PartInstance, context: ResolveContext, signal: ResolveSignal): readonly Effect[] {
  const charge = context.state.counters.votiveCharge ?? 0;
  if (part.id !== "votive-candle" || signal.type !== "GRID_ACCEPTED" || charge <= 0
    || !readAuthorizedChapelPart(context)?.claimTrigger("votive-candle")) return [];
  return [
    { type: "INCREMENT_COUNTER", counter: "votiveCharge", amount: -charge },
    { type: "ADD_PAYOUT", source: "part", amount: charge * (part.level === 1 ? 2 : 4) * context.currentBet }
  ];
}

function repeatedPayout(amount: number, count: number): readonly Effect[] {
  return Array.from({ length: count }, (): Effect => ({ type: "ADD_PAYOUT", amount, source: "part" }));
}

function omenCollector(part: PartInstance, context: ResolveContext, signal: ResolveSignal): readonly Effect[] {
  if (part.id === "omen-collector" && signal.type === "GRID_ACCEPTED"
    && context.state.pendingSpin && !context.state.pendingSpin.isFree
    && !evaluateBaseWins(context.grid, BASE_PAYTABLE).some(win => win.symbol === "seven")
    && readAuthorizedChapelPart(context)?.claimTrigger("omen-collector-charge")) {
    return [{ type: "CHANGE_OMEN", amount: 1 }];
  }
  if (
    part.id !== "omen-collector" ||
    signal.type !== "LINE_AWARDED" ||
    signal.win.symbol !== "seven" ||
    context.state.omen <= 0 ||
    !readAuthorizedChapelPart(context)?.claimTrigger("omen-collector")
  ) {
    return [];
  }
  const omen = context.state.omen;
  return [
    {
      type: "ADD_PAYOUT",
      amount: omen * part.level * context.currentBet,
      source: "part"
    },
    { type: "CHANGE_OMEN", amount: -omen },
    ...(omen >= 3 && context.state.pendingSpin && !context.state.pendingSpin.isFree
      ? [{ type: "GRANT_FREE_SPIN" as const, count: 1 }] : [])
  ];
}

function tripleBlessing(part: PartInstance, context: ResolveContext, signal: ResolveSignal): readonly Effect[] {
  if (
    part.id !== "triple-blessing" ||
    signal.type !== "LINE_AWARDED" ||
    signal.win.symbol !== "seven" ||
    !readAuthorizedChapelPart(context)?.claimTrigger("triple-blessing")
  ) {
    return [];
  }
  const linePayout = signal.win.multiplier * context.currentBet;
  const hasBlockCost = context.state.blockReelAdditions?.some((strip) => strip.length > 0) ?? false;
  const longest = ([0, 1, 2] as const).toSorted((a, b) => context.state.reels[b].length - context.state.reels[a].length)[0]!;
  return [
    ...repeatedPayout(linePayout, part.level),
    ...(hasBlockCost ? [] : [{ type: "ADD_BLOCK_BLANK" as const, reel: longest, count: 1 }])
  ];
}

function midnightBell(part: PartInstance, context: ResolveContext, signal: ResolveSignal): readonly Effect[] {
  if (
    part.id !== "midnight-bell" ||
    signal.type !== "LINE_AWARDED" ||
    signal.win.symbol !== "bell" ||
    !readAuthorizedChapelPart(context)?.claimTrigger("midnight-bell")
  ) {
    return [];
  }
  const transforms = signal.win.cells
    .filter(([reel, row]) => context.grid[reel][row] === "bell")
    .slice(0, part.level)
    .map(([reel, row]): Effect => ({ type: "TRANSFORM_CELL", reel, row, symbol: "wild" }));
  return transforms.length === 0 ? [] : [...transforms, { type: "REEVALUATE_LINES" }];
}

function martyrCoin(part: PartInstance, context: ResolveContext, signal: ResolveSignal): readonly Effect[] {
  if (
    part.id !== "martyr-coin" ||
    signal.type !== "LINE_AWARDED" ||
    signal.win.symbol !== "seven" ||
    !context.state.shiftFlags.martyrEnabled
  ) {
    return [];
  }
  const key = `martyr-coin:${lineWinKey(signal.win)}`;
  if (!readAuthorizedChapelPart(context)?.claimTrigger(key)) return [];
  return repeatedPayout(signal.win.multiplier * context.currentBet, part.level);
}

function lineWinKey(win: LineWin): string {
  return `${win.lineId}:${win.symbol}:${win.cells.map(([reel, row]) => `${reel},${row}`).join("|")}`;
}

function reactOnePart(part: PartInstance, context: ResolveContext, signal: ResolveSignal): readonly Effect[] {
  return [
    ...votiveCandle(part, context, signal),
    ...omenCollector(part, context, signal),
    ...tripleBlessing(part, context, signal),
    ...midnightBell(part, context, signal),
    ...martyrCoin(part, context, signal)
  ];
}

/** Returns chapel effects for the exact settlement-owned chapel-part registration in context. */
export function reactChapelParts(context: ResolveContext, signal: ResolveSignal): readonly Effect[] {
  const registration = readAuthorizedChapelPart(context);
  if (registration === undefined) return [];
  const equipped = context.state.partSlots[registration.slot];
  if (
    equipped?.id !== registration.part.id ||
    equipped.level !== registration.part.level ||
    !isChapelPartId(equipped.id)
  ) {
    return [];
  }
  return reactOnePart(equipped, context, signal);
}

export function isChapelPartId(partId: PartId): boolean {
  return CHAPEL_PART_IDS.has(partId);
}
