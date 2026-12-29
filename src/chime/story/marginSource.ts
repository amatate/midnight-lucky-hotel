import { pair, type KeyCard, type Print, type Stay } from "../campaign";
import type { Tag } from "./script";

// Checkout preserves the room and its banked slips, whether or not it was paid.
// The reader keeps an already-written marginTag; this is evidence for a first read.
export function marginSource(s:Stay,song:readonly KeyCard[]):{spin:Print|undefined;tag:Tag}{
  const pressed=s.cards.find(card=>card.room===1)?.spin;
  const spin=pressed??(s.room===1
    ?s.spins.find(pair)??s.spins.find(ticket=>ticket.payout>0)
    :song.find(card=>card.room===1)?.spin);
  const tag=spin?.effects.some(e=>e.source==="security"&&e.amount>0)?"scrap":
    spin?.effects.some(e=>(e.source==="kitchen"||e.source==="twins")&&e.amount>0)?"vat":
    spin?.action==="keep"&&spin.payout>0?"natural":"other";
  return {spin,tag};
}
