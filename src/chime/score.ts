import { BASE_PAYTABLE } from "@/content/base-machine";
import { pinSocket } from "./rivet";
import { evaluateBaseWins, PAYLINES } from "@/core/paylines";
import type { Grid, LineWin, ReelIndex, ReelSet, ReelWindow, StopSet, SymbolId } from "@/core/types";
import type { Action, Effect, Lamp, Machine, Part, Settlement, Source } from "./types";

type Cell = LineWin["cells"][number];
export type Rules = 9 | 10;
export const CURRENT_RULES = 10;
const columns = [0, 1, 2] as const;
const positions: readonly Cell[] = columns.flatMap(y => columns.map(x => [x, y] as const));
const fruit = (s: SymbolId) => s === "cherry" || s === "lemon";
const physicalIndex = (reels: ReelSet, stops: StopSet, [x, y]: Cell) =>
  (stops[x] + y) % reels[x].length;

export function gridAt(reels: ReelSet, stops: StopSet): Grid {
  function window(x: ReelIndex): ReelWindow {
    const strip = reels[x], at = stops[x];
    return [strip[at]!, strip[(at + 1) % strip.length]!, strip[(at + 2) % strip.length]!];
  }
  return [window(0), window(1), window(2)];
}

export function nudgeStops(reels: ReelSet, stops: StopSet, column: ReelIndex): StopSet {
  const nudged: [...StopSet] = [...stops];
  nudged[column] = (nudged[column] + 1) % reels[column].length;
  return nudged;
}

// Base odds use tenths of a ticket. Keep all ledger arithmetic in whole chips.
function linePayout(lines: readonly LineWin[], bet: number): number {
  const tenths = lines.reduce((sum, win) => sum + Math.round(win.multiplier * 10), 0);
  return Math.round(tenths * bet / 10);
}

/** Shared by previews, commits and workshop comparisons. No draws, timers or mutations
 * of input state. The caller validates nudge/clock availability before settling. */
export function score(
  machine: Machine, stops: StopSet, action: Action, bet: number, last: boolean,
  lamp: Lamp | null, gearAvailable = true, rules: Rules = CURRENT_RULES
): Settlement {
  return settle(machine, stops, action, bet, last, lamp, gearAvailable, rules, true);
}

/** Work order only. Keep the nudge, other devices and payout rules exactly
 * as on the slip, but leave the new weld's bell in place for comparison. */
export function withoutNewWeld(
  machine: Machine, stops: StopSet, action: Action, bet: number, last: boolean,
  lamp: Lamp | null, gearAvailable: boolean, rules: Rules
): Settlement {
  return settle(machine, stops, action, bet, last, lamp, gearAvailable, rules, false);
}

function settle(
  machine: Machine, stops: StopSet, action: Action, bet: number, last: boolean,
  lamp: Lamp | null, gearAvailable: boolean, rules: Rules, weld: boolean
): Settlement {
  const nudged = typeof action === "number" ? action : null;
  const at = nudged === null ? stops : nudgeStops(machine.reels, stops, nudged);
  const physical = gridAt(machine.reels, at);
  const base = evaluateBaseWins(physical, BASE_PAYTABLE);
  const next: Machine = { ...machine, rivet: null, pastry: false, hymn: false };
  const effects: Effect[] = [];
  let grid: Grid = physical;
  // Changes deferred until the next draw still occupy the underlying strip position.
  const occupied = new Set<number>();
  const once = (id: Part | "repair") => { next.used = [...next.used, id]; };
  const ready = (id: Part | "repair") => !next.used.includes(id);

  function record(source: Source, amount = 0, cells?: readonly Cell[]) {
    const entry = effects.find(e => e.source === source);
    if (entry) {
      entry.amount += amount;
      if (cells) entry.cells = [...(entry.cells ?? []), ...cells];
    } else {
      effects.push(cells ? { source, amount, cells } : { source, amount });
    }
  }

  function change(source: Source, cell: Cell, symbol: SymbolId, duration: "spin" | "stay" | "future") {
    const [x, y] = cell;
    if (occupied.has(x * 3 + y) || physical[x][y] === symbol) return false;
    occupied.add(x * 3 + y);
    if (duration !== "future") {
      const updated: [...Grid] = [...grid], column: [...ReelWindow] = [...grid[x]];
      column[y] = symbol;
      updated[x] = column;
      grid = updated;
    }
    if (duration !== "spin") {
      const updated: [...ReelSet] = [...next.reels], strip = [...next.reels[x]];
      strip[physicalIndex(next.reels, at, cell)] = symbol;
      updated[x] = strip;
      next.reels = updated;
    }
    record(source, 0, [cell]);
    return true;
  }

  const onBoard = ([x, y]: Cell) => physical[x][y];
  const blankCells = positions.filter(c => onBoard(c) === "blank");
  const fruitLine = base.find(w => fruit(w.symbol));
  const cherryLine = base.find(w => w.symbol === "cherry");
  const bellLine = base.find(w => w.symbol === "bell");
  const newlyVisible: Cell | null = nudged === null ? null : [nudged, 2];
  let opened = false, recycled = false;
  const pinning=rules===10 && machine.rivetMode==="pin" && machine.core==="security" &&
    machine.parts.includes("rivet") && nudged!==null;

  function addFruit(source: "kitchen" | "twins", line: LineWin) {
    next.fruit++;
    if (next.fruit === 3) {
      next.fruit = 0;
      opened = true;
      record(source, 2 * bet, line.cells);
    } else record(source, 0, line.cells);
  }

  if (base.length) record("base", linePayout(base, bet), base.flatMap(w => w.cells));
  switch (machine.core) {
    case "kitchen":
      if (fruitLine) addFruit("kitchen", fruitLine);
      break;
    case "security": {
      // The loosened rivet replaces one scrap with two, never two plus the original.
      const rivet = machine.parts.includes("rivet")
        ? blankCells.find(([x]) => x === machine.rivet) : undefined;
      const scraps = blankCells.length + Number(nudged !== null) + Number(!!rivet);
      if (scraps > 0) {
        recycled = machine.scrap + scraps >= 2;
        next.scrap = Math.min(1, machine.scrap + scraps - (recycled ? 2 : 0));
        record("security", recycled ? 6 * bet / 10 : 0, blankCells);
        if (rivet) change("rivet", rivet, "crack", "spin");
      }
      break;
    }
    case "repair": {
      const bell = bellLine?.cells.find(c => onBoard(c) === "bell");
      if (bell) {
        if (machine.silver >= 2) record("repair", 8 * bet / 10, [bell]);
        else if (weld && change("repair", bell, "wild", "stay")) next.silver++;
      } else if (weld && newlyVisible && onBoard(newlyVisible) === "bell" && ready("repair")) {
        change("repair", newlyVisible, "wild", "spin");
        once("repair");
      }
      break;
    }
    case "chapel": {
      if (action === "chime") {
        next.omen = 0;
        record("chapel", 45 * bet / 10, positions.filter(c => onBoard(c) === "seven"));
      } else {
        // A natural diagonal can ring the step early. The last ticket cannot pay it twice.
        const saved = gearAvailable && action === "keep" &&
          (last || (rules >= 10 && base.some(w => w.lineId.startsWith("diagonal-"))));
        next.omen = Math.min(2, machine.omen + Number(!base.length) + Number(saved));
        if (next.omen > machine.omen) record("chapel");
      }
      break;
    }
  }

  // Only original physical wins start chains. Earlier accessories may open a jar for a
  // later one, but an effect never retroactively triggers a slot already evaluated.
  for (const part of machine.parts) {
    switch (part) {
      case "infection": {
        const lemons = base.filter(w => w.symbol === "lemon");
        if (!lemons.length) break;
        const neighbor = (lines: readonly LineWin[]) => positions.find(([x, y]) => {
          const symbol = physical[x][y];
          return !occupied.has(x * 3 + y) && (symbol === "cherry" || symbol === "bell" || symbol === "seven")
            && lines.some(w => w.cells.some(([a, b]) => x === a && Math.abs(y - b) === 1));
        });
        // One permanent root per room and one temporary bloom per round have
        // independent allowances. A Wild-assisted hit can't burn the natural root.
        const natural = action === "keep" && !machine.rooted
          ? lemons.filter(w => w.cells.every(cell => onBoard(cell) === "lemon")) : [];
        const root = natural.length && neighbor(natural);
        if (root && change(part, root, "lemon", "stay")) next.rooted = true;
        else if (ready(part)) {
          const bloom = neighbor(lemons);
          if (bloom && change(part, bloom, "lemon", "spin")) once(part);
        }
        break;
      }
      case "twins":
        if (machine.core === "kitchen" && (rules === 9 || action === "keep") && cherryLine && ready(part)) {
          addFruit(part, cherryLine);
          once(part);
        }
        break;
      case "rivet":
        if (!pinning && machine.core === "security" && nudged !== null && !base.length) {
          next.rivet = nudged;
          record(part);
        }
        break;
      case "lacquer": {
        if(machine.paint==="dab")break; // Touch up after the other symbol edits.
        const middle = fruitLine?.cells[1];
        if (middle && fruit(onBoard(middle)) && ready(part) && change(part, middle, "bell", "future")) once(part);
        break;
      }
      case "sugar":
        if (recycled) {
          next.sugar = (machine.sugar + 1) % 3;
          opened = next.sugar === 0;
          record(part, opened ? 2 * bet : 0);
        }
        break;
      case "watchmaker":
        if (recycled) {
          const blank = blankCells.find(([x, y]) => !occupied.has(x * 3 + y));
          if (blank) change(part, blank, "bell", "spin");
        }
        break;
      case "hymn": {
        const seven = machine.hymn && positions.find(c => onBoard(c) === "seven");
        if (seven) change(part, seven, "wild", "spin");
        if (bellLine) { next.hymn = true; record(part); }
        break;
      }
      case "pastry":
        if (machine.pastry && newlyVisible && fruit(onBoard(newlyVisible))) {
          change(part, newlyVisible, "wild", "spin");
        }
        if (opened) { next.pastry = true; record(part); }
        break;
      case "warmth":
        if (machine.warmth && base.length) {
          next.warmth = false;
          record(part, 4 * bet / 10);
        } else if (!machine.warmth && action === "keep" && !base.length) {
          next.warmth = true;
          record(part);
        }
        break;
      case "supper": {
        const line = base.find(w => fruit(w.symbol) === (machine.meal === "fruit"));
        if (line && ready(part)) { record(part, 6 * bet / 10, line.cells); once(part); }
        break;
      }
      case "curtain":
      case "echo":
        break; // These two listen to final line facts below, never to their own rewards.
    }
  }

  // Dab is a finishing touch. Check the final board, so a later lemon
  // spread can't erase a promised bell line. Never take a claimed cell or
  // advertise an upgrade of an already-paid line as a new win.
  if(machine.paint==="dab"&&machine.parts.includes("lacquer")&&ready("lacquer")&&
    newlyVisible&&fruit(onBoard(newlyVisible))&&
    PAYLINES.some(line=>line.cells[newlyVisible[0]]![1]===2&&
      !base.some(win=>win.lineId===line.lineId)&&
      line.cells.every(([x,y])=>x===newlyVisible[0]||grid[x][y]==="bell"||grid[x][y]==="wild"))&&
    change("lacquer",newlyVisible,"bell","spin"))once("lacquer");

  // Re-pin is a finishing touch, not another salvage or a new base win.
  // A previous loose mark still resolves first. Never occupy a blank that
  // Watchmaker has already patched or defer a mark in this mode.
  if(pinning && nudged!==null && blankCells.length){
    const top=machine.reels[nudged][stops[nudged]]!;
    const socket=pinSocket(grid,top,blankCells);
    if(socket)change("rivet",socket,top,"spin");
  }
  const lines = [...base];
  let newLine = false;
  if (physical !== grid) {
    const changes: LineWin[] = [];
    for (const win of evaluateBaseWins(grid, BASE_PAYTABLE)) {
      const index = lines.findIndex(line => line.lineId === win.lineId);
      if (index < 0) {
        newLine = true;
        changes.push(win);
        lines.push(win);
      } else if (lines[index]!.multiplier < win.multiplier) {
        changes.push(win);
        lines[index] = win;
      }
    }
    const extra = linePayout(lines, bet) - linePayout(base, bet);
    if (extra > 0) record("recheck", extra, changes.flatMap(w => w.cells));
  }
  for (const part of machine.parts) {
    if (part === "curtain" && lines.length >= 2) record(part, 6 * bet / 10);
    if (part === "echo" && newLine && ready(part)) { record(part, bet); once(part); }
  }
  const diagonal = lamp && lines.find(line => line.lineId === lamp);
  if (diagonal) record("lamp", 0, diagonal.cells);
  if (last) next.used = [];
  return { grid, lines, effects, payout: effects.reduce((sum, e) => sum + e.amount, 0), machine: next };
}
