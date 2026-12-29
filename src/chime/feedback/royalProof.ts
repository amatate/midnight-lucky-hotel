import { met, type Stay, type Task, type Ticket } from "../campaign";

/** Read the original banked slips under today's chosen seals and contract.
 * A visible preview is not yet evidence, and a later win cannot replace it. */
export function royalProof(s:Stay,task:Task):Ticket|undefined {
  if(s.room!==6||!s.royal.includes(task))return;
  return s.spins.find((_,i)=>met({...s,pending:null,spins:s.spins.slice(0,i+1)},task));
}
