import { expect, it } from "vitest";
import { canRing, preview, projectTicket, type Command, type Stay } from "@/chime/campaign";
import { firstFit, previewFit } from "@/chime/feedback/first-fit";
import { dispatch, openStay, restore, type Session } from "@/chime/journal";
import type { Action, Part } from "@/chime/types";

const k = "keep";
const install = (part: Part | null): Command => ({ type: "install", part });
function play(s: Session, ...moves: (Command | Action)[]) {
  for (const move of moves) {
    const commands: Command[] = typeof move === "object" ? [move] : [ { type: "pull" }, { type: "collect", action: move } ];
    for (const c of commands) {
      const next = dispatch(s, c);
      if (next === s) throw Error("Invalid fixture command " + JSON.stringify(c));
      s = next;
    }
  }
  return s;
}
const rest = (seed: number) => play(openStay(seed, "kitchen"), k,k,k);
const finish = (s: Session, part: Part | null) => play(s, install(part), k,k,k);
const reload = (s: Session) => restore(JSON.stringify(s.book));

it("separates real triggers from later gains, lost lines, charge-only and silent rounds", () => {
  for (const [seed, part, without, actual, fired, changed] of [
    [4, "twins", 12, 32, [4], [6]],
    [37, "lacquer", 38, 12, [4], [6]],
    [34, "infection", 73, 82, [5,6], [5]],
    [2, "twins", 26, 26, [5], []],
    [7, "twins", 9, 9, [], []]
  ] as const) {
    const workshop = rest(seed);
    const fitted = reload(finish(workshop, part));
    const saved = JSON.stringify(fitted);
    const skipped = finish(workshop, null);
    expect(firstFit(fitted.stay)).toEqual({ part, without, actual, fired, changed });
    expect(skipped.stay.spins.slice(3).reduce((n,t) => n + t.payout, 0)).toBe(without);
    expect(JSON.stringify(fitted)).toBe(saved);
  }
});

it("refuses to infer a new fitting from a pass, tape edit, different room or unfinished checkout", () => {
  const s = rest(13);
  expect(firstFit(finish(s, null).stay)).toBeUndefined();
  expect(firstFit(play(s, { type: "tune", edit: { kind: "trim", reel: 0, index: 1 } }, k,k,k).stay)).toBeUndefined();
  expect(firstFit(play(s, install("twins"), k,k, { type: "leave" }).stay)).toBeUndefined();
  const panorama = play(openStay(2, "kitchen", 2), k,k,k);
  expect(firstFit(finish(panorama, "lacquer").stay)).toBeUndefined();

  const bill = finish(s, "twins");
  const paid = play(bill, { type: "pay", index: 0 });
  const left = play(paid, { type: "leave" });
  for (const session of [bill, paid, left]) {
    expect(firstFit(reload(session).stay)).toEqual({ part: "twins", without: 21, actual: 41, fired: [5], changed: [5] });
  }
});

it("keeps the guest's engine and menu, including a cart already owned after rebooking", () => {
  const refit = play(rest(1), { type: "core", core: "security" });
  expect(firstFit(finish(refit, "warmth").stay)).toEqual({
    part: "warmth", without: 12, actual: 16, fired: [4,6], changed: [6]
  });
  const cart = play(rest(48), { type: "install", part: "supper", meal: "other" }, k,k,k);
  expect(firstFit(cart.stay)).toEqual({ part: "supper", without: 15, actual: 21, fired: [6], changed: [6] });

  const retry = play(finish(rest(6), null), { type: "retry" }, { type: "install", part: "supper", meal: "fruit" }, k,k,k);
  const switched = play(retry, { type: "meal" });
  expect(firstFit(finish(switched, null).stay)).toBeUndefined();
  const fitted = reload(finish(switched, "twins"));
  expect(firstFit(fitted.stay)).toEqual({ part: "twins", without: 15, actual: 15, fired: [5], changed: [] });
});

it("uses the recorded middle nudge and the journal's c9 or c10 trigger rules", () => {
  const current = openStay(1015, "kitchen");
  const legacy = restore(JSON.stringify({ ...current.book, rules: undefined }));
  for (const s of [legacy, current]) {
    const bill = reload(play(s, k,k,k, install("twins"), 1,k,k));
    const hit = s.stay.rules === 9;
    expect(firstFit(bill.stay)).toEqual({
      part: "twins", without: 6, actual: hit ? 26 : 6, fired: hit ? [4] : [], changed: hit ? [4] : []
    });
  }
});

const projected = (s: Stay, action: Action = "keep") =>
  projectTicket(s, action, preview(s, action)).spins.at(-1)!;

it("previews #4–6 from the installation boundary, retaining delayed gains, losses and zero-value triggers", () => {
  for (const [seed, part, expectedDelta, firedAt, changedAt] of [
    [4, "twins", 20, [4], [6]],
    [37, "lacquer", -26, [4], [6]],
    [34, "infection", 9, [5, 6], [5]],
    [2, "twins", 0, [5], []],
    [7, "twins", 0, [], []]
  ] as const) {
    const start = rest(seed);
    let fitted = play(start, install(part));
    let skipped = play(start, install(null));
    let delta = 0;
    const fired: number[] = [], changed: number[] = [];
    for (const ordinal of [4, 5, 6]) {
      fitted = play(fitted, { type: "pull" });
      skipped = play(skipped, { type: "pull" });
      const slip = projected(fitted.stay);
      const untouched = structuredClone([fitted.stay, slip]);
      const proof = previewFit(fitted.stay, slip);
      expect(proof).toEqual({ part, without: preview(skipped.stay, "keep").payout,
        actual: slip.payout, fired: slip.effects.some(e => e.source === part) });
      expect([fitted.stay, slip]).toEqual(untouched);
      // The chosen visible ticket, not a future seed stream, determines the proof.
      expect(previewFit({ ...fitted.stay, seed: 999999 }, slip)).toEqual(proof);
      if (proof!.fired) fired.push(ordinal);
      if (proof!.actual !== proof!.without) changed.push(ordinal);
      delta += proof!.actual - proof!.without;
      fitted = play(fitted, { type: "collect", action: "keep" });
      skipped = play(skipped, { type: "collect", action: "keep" });
    }
    expect({ delta, fired, changed }).toEqual({ delta: expectedDelta, fired: firedAt, changed: changedAt });
  }
});

it("uses the chosen reel, the spent-notch prefix and the recorded c9/c10 rules without recommending a move", () => {
  const current = openStay(1015, "kitchen");
  for (const initial of [current, restore(JSON.stringify({ ...current.book, rules: undefined }))]) {
    const start = play(initial, k, k, k);
    for (const action of [0, 1, 2] as const) {
      let fitted = play(start, install("twins"));
      let skipped = play(start, install(null));
      for (const move of [action, "keep", "keep"] as const) {
        fitted = play(fitted, { type: "pull" });
        skipped = play(skipped, { type: "pull" });
        const slip = projected(fitted.stay, move);
        expect(previewFit(fitted.stay, slip)).toEqual({ part: "twins",
          without: preview(skipped.stay, move).payout, actual: slip.payout,
          fired: slip.effects.some(e => e.source === "twins") });
        fitted = play(fitted, { type: "collect", action: move });
        skipped = play(skipped, { type: "collect", action: move });
      }
    }
  }
});

it("supports a real legal bell strike and does not silently turn it into a hold", () => {
  const start = play(openStay(36, "chapel"), k, k, k);
  let fitted = play(start, install("warmth"));
  let skipped = play(start, install(null));
  let rings = 0;
  for (const ordinal of [4, 5, 6]) {
    fitted = play(fitted, { type: "pull" });
    skipped = play(skipped, { type: "pull" });
    const action = canRing(fitted.stay) ? "chime" : "keep";
    if (action === "chime") {
      expect(canRing(skipped.stay)).toBe(true);
      rings++;
      const slip = projected(fitted.stay, action);
      expect(previewFit(fitted.stay, slip)).toEqual({ part: "warmth",
        without: preview(skipped.stay, action).payout, actual: slip.payout,
        fired: slip.effects.some(e => e.source === "warmth") });
      expect(slip.ordinal).toBe(ordinal);
    }
    fitted = play(fitted, { type: "collect", action });
    skipped = play(skipped, { type: "collect", action });
  }
  expect(rings).toBe(1);
});

it("refuses mismatched previews, altered prefixes and actions without a notch or bell charge", () => {
  const fourth = play(rest(4), install("twins"), { type: "pull" }).stay;
  const slip = projected(fourth, 1);
  expect(previewFit(fourth, slip)).toBeDefined();
  for (const changed of [
    { ...slip, ordinal: 5 }, { ...slip, payout: slip.payout + 1 },
    { ...slip, stops: [99, 0, 0] as const }, { ...slip, gear: false },
    { ...slip, grid: slip.grid.map(column => [...column].reverse()) as unknown as typeof slip.grid },
    { ...slip, before: { ...slip.before, fruit: 2 } }
  ]) expect(previewFit(fourth, changed)).toBeUndefined();
  expect(previewFit(fourth, projected(fourth, "chime"))).toBeUndefined();
  const spent = play(rest(1015), install("twins"), 1, { type: "pull" }).stay;
  expect(previewFit(spent, projected(spent, 0))).toBeUndefined();
  const fifth = play(rest(4), install("twins"), k, { type: "pull" }).stay;
  const wrongCharge = { ...fifth, machine: { ...fifth.machine, fruit: (fifth.machine.fruit + 1) % 3 } };
  expect(previewFit(wrongCharge, projected(wrongCharge))).toBeUndefined();
  const alteredPrefix = { ...fifth, spins: fifth.spins.map((ticket, i) => i !== 3 ? ticket : {
    ...ticket, effects: ticket.effects.filter(effect => effect.source !== "twins")
  }) };
  expect(previewFit(alteredPrefix, projected(alteredPrefix))).toBeUndefined();
});

it("only attributes an appended Standard fitting, not a pass, edit, replacement or completed bill", () => {
  const start = rest(4);
  for (const noPart of [play(start, install(null), { type: "pull" }).stay,
    play(start, { type: "tune", edit: { kind: "trim", reel: 0, index: 1 } }, { type: "pull" }).stay]) {
    expect(previewFit(noPart, projected(noPart))).toBeUndefined();
  }
  const fourth = play(start, install("twins"), { type: "pull" }).stay;
  const slip = projected(fourth);
  for (const changed of [{ ...fourth, room: 1 }, { ...fourth, phase: "ready" as const },
    { ...fourth, spins: fourth.spins.slice(0, 2) },
    { ...fourth, spins: fourth.spins.map((ticket, i) => i !== 2 ? ticket : {
      ...ticket, before: { ...ticket.before, parts: ["supper" as const] }
    }) }]) expect(previewFit(changed, slip)).toBeUndefined();
  expect(previewFit(finish(start, "twins").stay, slip)).toBeUndefined();
});
