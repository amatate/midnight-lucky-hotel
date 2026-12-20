import { BETS, isClassicState } from "@/classic/engine";
import { isFeatureMachineState, type MachineId, type MachineState } from "@/classic/machines";
import { hasShape, isEnum, PARTS } from "@/persistence/codec-shared";

const cabinets = new Map<string, MachineId>([
  ["classic.v1", "original"], ["classic.diamond.v1", "diamond"],
  ["classic.wheel.v1", "wheel"], ["classic.vault.v1", "vault"]
]);
const stateKeys = ["version", "revision", "seed", "rng", "credits", "bet", "stops", "spins", "wagered", "paid", "history", "pending"];
const spinKeys = ["ordinal", "bet", "stops", "payout", "at"];
const featureKeys = [...stateKeys, "machine", "pool", "poolPaid", "jackpots"];
const featureSpinKeys = [...spinKeys, "basePayout", "bonusPayout", "multiplier", "feature", "wheelIndex", "poolBefore", "poolAfter"];

function validLedger(state: MachineState, id: MachineId): boolean {
  // Engine predicates check payouts, credits and the pool. Transfers also
  // reject unknown fields, including feature metadata under the original key.
  const base = id === "original";
  const fields = base ? spinKeys : featureSpinKeys;
  if (!hasShape(state, base ? stateKeys : featureKeys) ||
      (state.pending && !hasShape(state.pending, fields)) ||
      !state.history.every(row => hasShape(row, fields))) return false;
  const latest = state.history[0];
  if (!state.stops.every((stop, i) => stop === (latest?.stops[i] ?? 0))) return false;

  // A pending bet is already reserved in credits, but absent from both totals.
  // Beyond 80 entries only bounds for the missing prefix can be checked.
  const hidden = state.spins - state.history.length;
  const oldWagers = state.wagered - state.history.reduce((sum, row) => sum + row.bet, 0);
  const oldCents = Math.round(state.paid * 100) - state.history.reduce((sum, row) => sum + Math.round(row.payout * 100), 0);
  return oldWagers >= hidden * Math.min(...BETS) && oldWagers <= hidden * Math.max(...BETS)
    && (hidden ? oldCents >= 0 : oldCents === 0);
}

const volume = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

function accepts(suffix: string, raw: string): boolean {
  if (typeof raw !== "string" || raw.length > 200_000) return false;
  switch (suffix) {
    case "language": return raw === "zh" || raw === "en";
    case "classic.tutorial.v1": return raw === "seen";
    case "classic.coins-3d":
    case "chime.lightweight":
    case "reduce-flash":
    case "muted": return raw === "0" || raw === "1";
    case "audio.v1": {
      const v: unknown = JSON.parse(raw);
      return hasShape(v, ["music", "sfx", "muted"]) && volume(v.music) && volume(v.sfx) && typeof v.muted === "boolean";
    }
    case "discovered-parts-v1": {
      const ids: unknown = JSON.parse(raw);
      return Array.isArray(ids) && ids.length <= PARTS.size && ids.every(id => isEnum(id, PARTS)) && new Set(ids).size === ids.length;
    }
    default: {
      const id = cabinets.get(suffix);
      if (!id) return false;
      const state: unknown = JSON.parse(raw);
      return id === "original"
        ? isClassicState(state) && !("machine" in state) && validLedger(state, id)
        : isFeatureMachineState(state, id) && validLedger(state, id);
    }
  }
}

/** Strictly inspect the supplied bytes. Opening a machine would create a
 * missing record or settle a pending spin, neither of which is safe here. */
export function validateCabinets(suffix: string, raw: string): void {
  if (!accepts(suffix, raw)) throw new Error("Invalid cabinet or preference record");
}
