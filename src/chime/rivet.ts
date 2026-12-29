import { BASE_PAYTABLE } from "@/content/base-machine";
import { evaluateBaseWins } from "@/core/paylines";
import type { Grid, LineWin, ReelWindow, SymbolId } from "@/core/types";
import type { Print } from "./campaign";

type Cell=LineWin["cells"][number];

// After all other edits, borrow the physical top tile the guest just
// pushed out. A blank cannot already sit on a paid line. First matching
// socket in reading order wins, not the highest-paying one.
export function pinSocket(grid:Grid,top:SymbolId,blanks:readonly Cell[]):Cell|undefined{
  if(top==="blank"||top==="crack"||top==="food")return;
  for(const cell of blanks){
    const [x,y]=cell;
    if(grid[x][y]!=="blank")continue;
    const board:[...Grid]=[...grid];
    const reel:[...ReelWindow]=[...grid[x]];
    reel[y]=top;
    board[x]=reel;
    if(evaluateBaseWins(board,BASE_PAYTABLE).some(line=>line.cells[x]![1]===y))return cell;
  }
}

// A stored mark can crack a different blank on the same spin. Even lean
// key prints preserve these two distinct outcomes in their final grid.
export function rivetSpots({effects,grid}:Pick<Print,"effects"|"grid">){
  const cells=effects.find(e=>e.source==="rivet")?.cells??[];
  const split=cells.find(([x,y])=>grid[x]?.[y]==="crack");
  const pin=cells.find(([x,y])=>!["crack","blank","food"].includes(grid[x]?.[y]??"blank"));
  return {pin,split};
}
