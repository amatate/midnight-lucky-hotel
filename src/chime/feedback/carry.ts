import { begin, gardenSignals, step, type KeyCard, type Ticket } from "../campaign";
import type { Book, Session } from "../journal";
import type { Part } from "../types";
import { firstFit } from "./first-fit";

export type Carry = {
  part: Part;
  first?: Ticket;
  /** This ticket shows a marked line and no other device event. Not a replay without the part. */
  counted: boolean;
};

// The paid card in stay.cards has one identity for this stay, even across a
// Garden retry. A new stay or a restored journal creates a fresh card. Never
// cache by seed, printed contents or the player's selected album recording.
const silent = new WeakMap<KeyCard, Part | null>();

function standardPart(book: Book): Part | null {
  let s = begin(book.seed, book.core, book.start, book.rules ?? 9);
  for (const command of book.commands) {
    if (command.type === "next") {
      if (s.phase !== "paid") return null;
      const fit = firstFit(s);
      return fit && !fit.fired.length ? fit.part : null;
    }
    const next = step(s, command);
    if (next === s) return null;
    s = next;
  }
  return null;
}

export function carry({ book, stay }: Session): Carry | undefined {
  if (stay.room !== 1 || stay.phase === "checkout" || book.start !== 0) return;
  const standard = stay.cards[0];
  if (standard?.room !== 0) return;
  if (!silent.has(standard)) silent.set(standard, standardPart(book));
  const part = silent.get(standard);
  // One paid key may lead to two branches: keep it or take the free return.
  // Buying the original part again later must not bring its old story back.
  if (!part || !stay.entry.machine.parts.includes(part) || !stay.machine.parts.includes(part)) return;

  // Only settled tickets in the live attempt count. A charge worth zero is
  // still a trigger; a pending preview or a discarded attempt never is.
  const first = stay.spins.find(t => t.effects.some(e => e.source === part));
  if (!first) return { part, counted: false };
  const others = gardenSignals(first.effects.filter(e => e.source !== part));
  return { part, first, counted: others.line && !others.device };
}
