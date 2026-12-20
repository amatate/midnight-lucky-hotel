/**
 * node scripts/chime-echo-audit.ts [seedsPerCore=256] [firstSeed=6234000] [strategy=task] [entry=0]
 * One seed prints the two real print sequences, with the audit's unchanged play commands.
 * No player reads, no previous stays, no intervention on spins, gear use or room fees.
 */
import assert from "node:assert/strict";
import { run, statistics, type Policy } from "./chime-audit.ts";
import type { Entry, KeyCard, Print, Stay } from "../src/chime/campaign.ts";
import type { Session } from "../src/chime/journal.ts";
import type { Core } from "../src/chime/types.ts";

const { CORES, ROOMS } = await import("../src/chime/campaign.ts");
const { dispatch, openStay, playlist } = await import("../src/chime/journal.ts");
const { answers, callBelow, pairs, unison } = await import("../src/chime/keepsakes/echo.ts");

const samples = Number(process.argv[2] ?? 256);
const start = Number(process.argv[3] ?? 6234000);
const policy = (process.argv[4] ?? "task") as Policy;
const entry = Number(process.argv[5] ?? 0) as Entry;
if (!Number.isSafeInteger(samples) || samples < 1 || samples > 1024 ||
    !Number.isSafeInteger(start) || start < 0 || start + samples > 2 ** 32 ||
    !["passive","greedy","task","route","mixed"].includes(policy) || ![0,2,4].includes(entry)) {
  throw new Error("Expected: 1–1024 seeds per core, uint32 first seed, passive|greedy|task|route|mixed, entry 0|2|4");
}

const held = (t: Print) => t.action === "keep";
function best(s: Stay, answer?: KeyCard) {
  let index = -1;
  s.spins.forEach((t, i) => {
    if (answer && !answers(answer, t)) return;
    // The bill UI uses the first ticket in a tie.
    if (index < 0 || t.payout > s.spins[index]!.payout) index = i;
  });
  return index;
}

function counts() {
  return { seen: 0, available: 0, kept: 0, absentHeld: 0, absentSpent: 0 };
}
const edges = ROOMS.map((room, i) => ({
  room: i, name: room.en, entered: 0, paid: 0, natural: counts(), echo: counts(),
  gain: 0, loss: 0, lower: 0, tied: 0, centerAvailable: 0, centerKept: 0
}));
const nights = () => ({ starts: 0, complete: 0, naturalAny: 0, echoAny: 0,
  naturalThree: 0, echoThree: 0, naturalAll: 0, echoAll: 0, fewer: 0, centerOpportunity: 0, centerHeard: 0 });
const overall = nights();
const coreNights = CORES.map(nights);
const blank = { paid: 0, previousZero: 0, answerable: 0, excludedZeros: 0 };
const examples: Record<string, unknown> = {};
const describe = (p: Print) => [p.ordinal, p.action, p.payout];

function travel(seed: number, core: Core, coreSummary: ReturnType<typeof nights>) {
  const branch = () => ({
    session: openStay(seed, core, entry), seen: new Set<number>(), links: 0, streak: 0, longest: 0
  });
  const tracks = { natural: branch(), echo: branch() };
  const trace: unknown[] = [];
  let centerOpportunity = false, centerHeard = false;
  const end = run(seed, core, policy, entry, statistics(), {
    observe(before, command, after) {
      const room = before.room, edge = edges[room]!;
      const answering = room > entry;
      const bill = before.phase === "bill";
      const pay = command.type === "pay";
      if (bill && answering && before.retry !== room) edge.entered++;
      if (pay && answering) {
        edge.paid++;
        // Separate control: the underlying audit always prints ticket one. This
        // produces genuine zero-score cards absent from both highest-first policies.
        blank.paid++;
        const prev = callBelow(before)!;
        blank.excludedZeros += before.spins.filter(t => t.payout === 0 && held(t) !== held(prev.spin)).length;
        if (prev.spin.payout === 0) {
          blank.previousZero++;
          const answer = best(before, prev);
          if (answer >= 0) {
            blank.answerable++;
            examples.zero ??= { seed, core, room, previous: describe(prev.spin), answer: describe(before.spins[answer]!) };
          }
        }
      }
      const top = pay ? best(before) : -1;
      const hits = { natural: false, echo: false };
      for (const mode of ["natural", "echo"] as const) {
        const track = tracks[mode];
        const { stay } = track.session;
        const prev = callBelow(stay);
        let index = top;
        assert.equal(stay.room, room);
        assert.equal(stay.phase, before.phase);
        if (bill && !answering) assert.equal(prev, undefined);
        if (bill && answering) {
          assert(prev && prev.room === room - 1);
          const matching = best(stay, prev);
          if (matching >= 0 && !track.seen.has(room)) {
            track.seen.add(room);
            edge[mode].seen++;
          }
          if (pay) {
            if (matching >= 0) edge[mode].available++;
            else if (held(prev.spin)) edge[mode].absentSpent++;
            else edge[mode].absentHeld++;
            if (mode === "echo" && matching >= 0) index = matching;
          }
        }
        const updated = dispatch(track.session, pay ? { type: "pay", index } : command);
        assert.notEqual(updated, track.session);
        track.session = updated;
        if (!pay) continue;
        const card = updated.stay.cards.at(-1)!;
        assert.equal(card.spin.ordinal, index + 1);
        assert.equal(updated.stay.bag, after.bag);
        assert.equal(card.total, after.cards.at(-1)!.total);
        if (!prev) continue;
        const linked = pairs(prev, card);
        assert.equal(linked, card.spin.payout > 0 && held(prev.spin) !== held(card.spin));
        // Local counterfactual only. Never replace the chosen take, even when
        // a lower award would also match the previous card's central symbol.
        if (mode === "echo") {
          const symbol = prev.spin.grid[1][1];
          const center = stay.spins.find(t => unison(prev, t));
          assert.equal(unison(prev, card.spin), linked && card.spin.grid[1][1] === symbol);
          if (center) {
            centerOpportunity = true;
            edge.centerAvailable++;
            if (unison(prev, card.spin)) {
              centerHeard = true;
              edge.centerKept++;
            } else {
              examples.center ??= { seed, core, room, symbol, previous: describe(prev.spin),
                chosen: describe(card.spin), alternative: describe(center) };
            }
          }
        }
        if (linked) edge[mode].kept++;
        hits[mode] = linked;
        track.links += Number(linked);
        track.streak = linked ? track.streak + 1 : 0;
        track.longest = Math.max(track.streak, track.longest);
        if (index !== top) {
          const high = stay.spins[top]!;
          if (card.spin.payout < high.payout) edge.lower++;
          else edge.tied++;
        }
      }
      if (pay) {
        const chosen = (s: Session) => describe(s.stay.cards.at(-1)!.spin);
        const row = { room, natural: chosen(tracks.natural.session), echo: chosen(tracks.echo.session), hits };
        trace.push(row);
        if (!hits.natural && hits.echo) {
          edge.gain++;
          examples.gain ??= { seed, core, trace: [...trace] };
        }
        if (hits.natural && !hits.echo) {
          edge.loss++;
          examples.loss ??= { seed, core, trace: [...trace], tickets: before.spins.map(describe) };
        }
      }
    }
  });
  const complete = end.cards.length === ROOMS.length - entry;
  const { natural, echo } = tracks;
  for (const track of [natural, echo]) {
    const { stay, book } = track.session;
    assert.equal(stay.rules, 10);
    assert.deepEqual(playlist(book), stay.cards);
    assert.deepEqual({ ...stay, cards: [] }, { ...end, cards: [] });
  }
  for (const tally of [coreSummary, overall]) {
    tally.starts++;
    tally.complete += Number(complete);
    tally.naturalAny += Number(natural.links > 0);
    tally.echoAny += Number(echo.links > 0);
    tally.naturalThree += Number(natural.longest >= 3);
    tally.echoThree += Number(echo.longest >= 3);
    tally.naturalAll += Number(complete && natural.links === end.cards.length - 1);
    tally.echoAll += Number(complete && echo.links === end.cards.length - 1);
    tally.fewer += Number(echo.links < natural.links);
    tally.centerOpportunity += Number(centerOpportunity);
    tally.centerHeard += Number(centerHeard);
  }
  if (samples === 1) console.log(JSON.stringify({ seed, core, trace, commands: tracks.echo.session.book.commands }));
}

for (let i = 0; i < samples; i++) {
  CORES.forEach((core, j) => travel(start + i, core, coreNights[j]!));
}
const active = edges.slice(entry + 1);
for (const edge of active) {
  const { natural, echo, entered, paid, gain, loss } = edge;
  assert(paid <= entered);
  assert.equal(echo.kept, echo.available);
  assert(edge.centerKept <= edge.centerAvailable && edge.centerAvailable <= echo.kept);
  assert.equal(echo.kept - natural.kept, gain - loss);
  for (const count of [natural, echo]) {
    assert(count.seen <= entered && count.available <= count.seen && count.kept <= count.available);
    assert.equal(count.available + count.absentSpent + count.absentHeld, paid);
  }
}
console.log(JSON.stringify({ samples, start, policy, entry, overall, cores: Object.fromEntries(CORES.map((c,i) => [c, coreNights[i]])) }));
for (const edge of active) console.log(JSON.stringify(edge));
console.log(JSON.stringify({ firstTicketControl: blank, examples }));
