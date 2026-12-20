import { pending, recoverTransfer, type Store } from "./transaction";

// Storage-denied browsers can still play in memory. A known interrupted
// journal, on the other hand, must be recovered before any writer can mount.
export function prepareStorage(open:()=>Store=()=>localStorage):"clean"|"recovered"|"locked" {
  let storage:Store;
  try {
    storage=open();
    if(storage.getItem(pending)===null)return "clean";
  } catch { return "clean"; }
  try { recoverTransfer(storage); return "recovered"; }
  catch { return "locked"; }
}
