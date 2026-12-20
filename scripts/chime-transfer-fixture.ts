/**
 * node scripts/chime-transfer-fixture.ts [royal|concert]
 * A single importable device bundle on stdout. Never reads or writes a user's saves.
 */
import assert from "node:assert/strict";

if (!import.meta.main || typeof window !== "undefined") throw Error("Run directly in Node only");
const concert = process.argv[2] === "concert";
const royal = concert || process.argv[2] === "royal";
if (process.argv.length > (royal ? 3 : 2)) throw Error("Expected no arguments, royal, or concert");

function isolated() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, raw: string) => { data.set(key, raw); },
    removeItem: (key: string) => { data.delete(key); }
  };
}
const storage = isolated();
Object.defineProperty(globalThis, "localStorage", { value: storage });
const { run, statistics } = await import("./chime-audit.ts");
const { CHIME_SAVE, openStay, dispatch, restore } = await import("../src/chime/journal.ts");
const { cleared, roomAt } = await import("../src/chime/campaign.ts");
const { answers, callBelow, unison } = await import("../src/chime/keepsakes/echo.ts");
const { PREFIX } = await import("../src/transfer/keys.ts");
const { exportDevice, previewDevice } = await import("../src/transfer/bundle.ts");

const seed = royal ? 2 : 6234000, target = royal ? 6 : 1;
let session = openStay(seed, "kitchen");
run(seed, "kitchen", "task", 0, statistics(), {
  observe(before, command) {
    if (session.stay.room === target && session.stay.phase === "bill") return;
    const { stay } = session;
    assert.equal(stay.phase, before.phase);
    assert.equal(stay.room, before.room);
    if (command.type === "pay") {
      // Print the highest prize, as in the default bill UI (Standard #4 for Garden).
      const index = stay.spins.reduce((i, t, j) => t.payout > stay.spins[i]!.payout ? j : i, 0);
      command = { type: "pay", index };
    }
    const next = dispatch(session, command);
    assert.notEqual(next, session);
    session = next;
  }
});
const { stay, book } = session;
assert.equal(stay.room, target);
assert.equal(stay.phase, "bill");
assert.equal(stay.cards.length, target);
assert.equal(stay.spins.length, roomAt(stay).tickets);
assert(cleared(stay));
if (!royal) {
  const call = callBelow(stay)!;
  assert.equal(call.spin.ordinal, 4);
  assert(unison(call, stay.spins[1]!));
  assert(answers(call, stay.spins[3]!) && !unison(call, stay.spins[3]!));
}

// Two identical itineraries with different stamp choices. Only the prints
// change. Keep the old highest-ticket bill fixture available for UI testing.
if (concert) {
  for (const last of [true, false]) {
    session = openStay(seed, "kitchen", 0, last ? undefined : session.book);
    run(seed, "kitchen", "task", 0, statistics(), {
      observe(_before, command) {
        const next = dispatch(session, command.type === "pay"
          ? { type: "pay", index: last ? session.stay.spins.length - 1 : 0 } : command);
        assert.notEqual(next, session);
        session = next;
      }
    });
    assert.equal(session.stay.phase, "checkout");
    assert.equal(session.book.concert?.length, 7);
    assert.equal(session.book.cut?.reply.ordinal, 2);
  }
  assert.equal(session.book.duets?.length, 7);
}
storage.setItem(CHIME_SAVE, JSON.stringify(session.book));
storage.setItem(PREFIX + "chime.lightweight", "1");
storage.setItem(PREFIX + "reduce-flash", "1");
const text = exportDevice(storage);
const check = isolated();
previewDevice(text, false, check).apply(["stay", "light", "flash"]);
assert.deepEqual(restore(check.getItem(CHIME_SAVE)!), session);
assert.equal(exportDevice(check), text);
console.log(text);
