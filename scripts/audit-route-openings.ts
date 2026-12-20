// Bounded starter exposure check, not a player win-rate or full-run balance model.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { GameCommand } from "../src/core/commands.ts";
import type { RunState } from "../src/core/types.ts";
const root = fileURLToPath(new URL("../", import.meta.url));
registerHooks({ resolve(id, context, next) {
  if (!id.startsWith("@/")) return next(id, context);
  const path = resolve(root, "src", id.slice(2));
  return { url: pathToFileURL(existsSync(path) ? path : path + ".ts").href, shortCircuit: true };
} });
const { createRun, dispatchCommand } = await import("../src/core/run.ts");
const { ROUTE_KITS } = await import("../src/content/route-kits.ts");
const samples = 128;
const send = (state: RunState, command: GameCommand) => {
  const result = dispatchCommand(state, command);
  if (!result.ok) throw new Error(command.type + ": " + result.error.message);
  return result.state;
};
const rows = (["kitchen", "chapel", "security", "repair"] as const).map(service => {
  let anyTrigger = 0, cashReward = 0, earnedFree = 0, permanentWild = 0, totalBankroll = 0;
  let maxSpins = 0;
  for (let sample = 0; sample < samples; sample++) {
    let seed = (820127 + Math.imul(sample, 0x9e3779b9)) >>> 0;
    let state = createRun(seed);
    while (!state.serviceCandidates.includes(service)) state = createRun(seed = (seed + 1) >>> 0);
    state = send(state, { type: "SELECT_SERVICE", serviceId: service });
    let triggered = false, cashed = false, free = false, wild = false, spins = 0;
    while (state.phase === "READY_TO_SPIN") {
      if (++spins > 6) throw new Error("Starter exceeded three paid plus three bonus spins");
      for (const type of ["SPIN", "REELS_STOPPED", "ACCEPT_OUTCOME"] as const) state = send(state, { type });
      for (const event of state.pendingEvents) {
        if (event.type === "OVERLOAD") throw new Error("Starter unexpectedly reached settlement cap");
        if (event.type === "PART_TRIGGERED" && event.partId === ROUTE_KITS[service].part) triggered = true;
        if (event.type === "PAYOUT_ADDED" && event.source === "part" && event.partId === ROUTE_KITS[service].part && event.amount > 0) cashed = true;
        if (event.type === "RESOURCE_CHANGED" && event.resource === "freeSpins" && event.delta > 0) free = true;
        if (event.type === "SYMBOL_CHANGED" && event.to === "wild") wild = true;
      }
      state = send(state, { type: "PRESENTATION_COMPLETE" });
      if (!Number.isFinite(state.bankroll) || state.bankroll < 0) throw new Error("Invalid wallet");
    }
    anyTrigger += Number(triggered); cashReward += Number(cashed);
    earnedFree += Number(free); permanentWild += Number(wild);
    totalBankroll += state.bankroll; maxSpins = Math.max(maxSpins, spins);
  }
  return { service, samples, anyTrigger, cashReward, earnedFree, permanentWild,
    meanEndWallet: +(totalBankroll / samples).toFixed(2), maxSpins };
});
console.log(JSON.stringify({
  method: "128 fixed natural offered seeds per service. Only first round: 3 paid spins plus earned free spins, normal bet, no upgrades/food/prayer/kick/hold/respin. Charge-only triggers separate from cash. No hidden-outcome selection. This lower-interaction baseline does NOT estimate human win rates or later-room balance.",
  rows
}, null, 2));
