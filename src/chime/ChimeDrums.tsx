import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { HotelDrums } from "@/app/components/HotelDrums";
import { onGestureInterruption } from "@/app/components/gesture-interruption";
import { SymbolFace } from "@/app/components/SymbolFace";
import { PinArc, type PinFlight } from "./feedback/PinFlight";
import { symbolLabels } from "@/app/labels";
import { BASE_REELS } from "@/content/base-machine";
import type { Grid, LineWin, ReelIndex, ReelSet, ReelStrip, ReelWindow, SymbolId } from "@/core/types";
import { drumDistance, drumSymbol, type DrumPath } from "@/presentation/hotel-drum-motion";
import type { HotelDrumFrame } from "@/presentation/hotel-drum-scene";
import "./drums.css";

const REELS = [0, 1, 2] as const;
export const CHIME_STOPS = [1000, 1190, 1380] as const;


interface ChimeDrumsProps {
  grid: Grid;
  strips?: ReelSet;
  spinning: boolean;
  reducedMotion: boolean;
  lightweight?: boolean | undefined;
  highlighted: readonly LineWin[];
  freshLines?: readonly LineWin["lineId"][]|undefined;
  vine?: "diagonal-up"|"diagonal-down"|null;
  welds?: readonly import("./feedback/weld").Seam[]|undefined;
  marked?: readonly (readonly [number, number])[];
  flight?: PinFlight | undefined;
  request?: import("./campaign").RequestNote | undefined;
  requesting?: boolean;
  preview: ReelIndex | null;
  onColumn?: ((index: ReelIndex) => void) | undefined;
  onSwipe?: ((index: ReelIndex) => void) | undefined;
  english: boolean;
  spinId: number;
}

// The WebGL path uses the original hotel's physical drums for full spins.
// For one notch use a four-face shuttle: the disappearing face and the three
// supplied by the engine. No sampling or prediction of a fourth stop.
type Slide = { up: boolean; extra: SymbolId };
function useNotch(faces: ReelWindow, selected: boolean, spinId: number, locked: boolean) {
  const last = useRef({ faces, selected, spinId, locked });
  const [slide, setSlide] = useState<Slide | null>(null);
  useLayoutEffect(() => {
    const old = last.current;
    last.current = { faces, selected, spinId, locked };
    if (locked || old.locked || old.spinId !== spinId) {
      setSlide(null);
    } else if (selected !== old.selected) {
      // Commit clears preview without rolling backwards; cancel really moves.
      if (selected) setSlide({ up: true, extra: old.faces[0] });
      else if (faces.some((s, i) => s !== old.faces[i])) setSlide({ up: false, extra: old.faces[2] });
    }
  }, [faces, selected, spinId, locked]);
  useLayoutEffect(() => {
    if (!slide) return;
    const timer = setTimeout(() => setSlide(null), 200);
    return () => clearTimeout(timer);
  }, [slide]);
  return slide;
}

// The glass shows three symbols and at most one incoming edge. Reuse a face
// only after it leaves that four-cell window (even on an all-cherry strip).
// No image swaps or React updates are needed as the reel advances.
function paperPool(path: DrumPath) {
  const pool: SymbolId[] = [], slots: number[] = [];
  for (let i = -1; i <= path.travel + 2; i++) {
    const symbol = drumSymbol(path, i);
    const occupied = slots.slice(-3);
    const free = pool.findIndex((s, j) => s === symbol && !occupied.includes(j));
    slots.push(free < 0 ? pool.length : free);
    if (free < 0) pool.push(symbol);
  }
  return { pool, slots };
}

function RollingTape({ faces, from, strip, reel, startedAt }: {
  faces: ReelWindow; from: ReelWindow; strip: ReelStrip; reel: ReelIndex; startedAt: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const travel = 24 + reel * 4, duration = CHIME_STOPS[reel];
  const { pool, slots } = useMemo(() => paperPool({ from, to: faces, strip, travel }), [from, faces, strip, travel]);
  useLayoutEffect(() => {
    const tape = track.current!;
    const cells = Array.from(tape.children) as HTMLElement[];
    let raf = 0, last = -1;
    function draw() {
      // A WebGL context can disappear after one or two stops. Continue the
      // SAME trip from the spin clock, not from the moment we mounted.
      const elapsed = performance.now() - startedAt;
      const distance = drumDistance(elapsed, duration, travel);
      const center = Math.floor(distance);
      if (center !== last) {
        for (const cell of cells) cell.removeAttribute("data-row");
        for (let i = 0; i < 4; i++) cells[slots[center + i]!]!.dataset.row = String(2 - i);
        last = center;
      }
      tape.style.transform = `translateY(${(distance - center) * 100 / 3}%)`;
      if (elapsed < duration && !document.hidden) raf = requestAnimationFrame(draw);
      else if (elapsed >= duration) tape.dataset.seated = "true";
    }
    function visibility() {
      cancelAnimationFrame(raf);
      if (!document.hidden) draw();
    }
    draw();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [duration, slots, startedAt, travel]);
  return <div ref={track} className="chime-tape" data-motion="spin" aria-hidden="true">
    {pool.map((symbol, i) => <span className="chime-paper" key={i}><SymbolFace symbol={symbol} decorative /></span>)}
  </div>;
}

function PaperTape({ faces, slide }: { faces: ReelWindow; slide: Slide | null }) {
  const tape = slide ? (slide.up ? [slide.extra, ...faces] : [...faces, slide.extra]) : faces;
  const motion = slide ? slide.up ? "up" : "back" : "rest";
  return <div key={motion} className="chime-tape" data-motion={motion} aria-hidden="true">
    {tape.map((symbol, i) => <span className="chime-paper" key={i}><SymbolFace symbol={symbol} decorative /></span>)}
  </div>;
}

function ReelTouch({ reel, label, selected, onColumn, onSwipe }: {
  reel: ReelIndex; label: string; selected: boolean;
} & Pick<ChimeDrumsProps, "onColumn" | "onSwipe">) {
  const press = useRef<{ x: number; y: number; id: number } | null>(null);
  const tap = useRef(false);
  const enabled = !!onColumn;
  useLayoutEffect(() => {
    const abort = () => { press.current = null; tap.current = false; };
    if (!enabled) { abort(); return; }
    return onGestureInterruption(abort);
  }, [enabled]);
  const cancel = (id: number) => {
    // Normal capture loss follows pointerup and must not swallow a valid tap.
    if (press.current?.id === id) press.current = null;
  };
  if (!onColumn) return <span role="img" aria-label={label} />;
  return <button type="button" className="chime-reel-touch" aria-label={label} aria-pressed={selected}
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0 || document.hidden) return;
      tap.current = false;
      press.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      try { e.currentTarget.setPointerCapture?.(e.pointerId); }
      catch { /* A press that leaves the reel without capture cancels below. */ }
    }}
    onPointerCancel={e => cancel(e.pointerId)}
    onLostPointerCapture={e => cancel(e.pointerId)}
    onPointerLeave={e => {
      if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) cancel(e.pointerId);
    }}
    onPointerUp={e => {
      const start = press.current;
      if (!start || start.id !== e.pointerId) return;
      press.current = null;
      const rise = start.y - e.clientY, drift = Math.abs(e.clientX - start.x);
      if (Math.max(Math.abs(rise), drift) < 12) { tap.current = true; return; }
      const threshold = Math.max(36, Math.min(64, e.currentTarget.clientHeight * 0.22));
      if (rise >= threshold && drift < rise * 0.75) (onSwipe ?? onColumn)(reel);
    }}
    onClick={e => {
      const accepted = tap.current || e.detail === 0;
      tap.current = false;
      if (accepted && !document.hidden) onColumn(reel);
    }}
  />;
}

function Column({ reel, from, gpu, startedAt, grid, strips = BASE_REELS, spinning, reducedMotion, highlighted, marked, welds, vine, flight, request, requesting, preview, onColumn, onSwipe, english, spinId }:
  ChimeDrumsProps & { reel: ReelIndex; from: ReelWindow; gpu: boolean; startedAt: number }) {
  const faces = grid[reel];
  const selected = !spinning && preview === reel;
  const notch = useNotch(faces, selected, spinId, spinning || reducedMotion);
  const slide = spinning || reducedMotion ? null : notch;
  const name = english ? `Reel ${reel + 1}` : `第${reel + 1}轮`;
  const label = name + ": " + faces.map(s => symbolLabels(english)[s]).join(english ? ", " : "、");
  const paper = !gpu || slide !== null;
  return <div className="chime-drum" data-preview={selected || undefined} data-paper={paper || undefined}>
    {paper && (spinning && !reducedMotion
      ? <RollingTape key={spinId} faces={faces} from={from} strip={strips[reel]} reel={reel} startedAt={startedAt}/>
      : <PaperTape faces={spinning ? from : faces} slide={slide}/>)}
    {!spinning && <>
      <div className="chime-drum-lamps" data-request={requesting&&request?.reel===reel?"ask":undefined} aria-hidden="true">
        {REELS.map(row => <span key={row} data-cell={`${reel}-${row}`}
          data-vine={vine && row===(vine==="diagonal-up"?2-reel:reel)?(vine==="diagonal-up"?"↗":"↘"):undefined}
          data-weld={welds?.find(w=>w.cell[0]===reel&&w.cell[1]===row)?.kind}
          data-pin={flight&&flight.to[0]===reel&&flight.to[1]===row||undefined}
          data-request={!requesting&&request?.reel===reel&&faces[row]===request.symbol?"matched":undefined}
          data-win={highlighted.some(line => line.cells[reel][1] === row) || undefined}
          data-part={marked?.some(([x,y]) => reel === x && row === y) || undefined}><i/></span>)}
      </div>
      <ReelTouch reel={reel} label={label} selected={selected} onColumn={onColumn} onSwipe={onSwipe} />
    </>}
  </div>;
}

export function ChimeDrums(props: ChimeDrumsProps) {
  const { grid, spinId, strips = BASE_REELS, spinning, reducedMotion, lightweight, english, highlighted } = props;
  const [settled, setSettled] = useState(grid);
  const [ready, setReady] = useState(false);
  const [armed, setArmed] = useState(false);
  const allow3D = !lightweight && !reducedMotion;
  const gpu = allow3D && ready && armed;
  // An async load can finish on any frame. Promote only at rest; demote
  // immediately on failure and forget readiness when the canvas unmounts.
  useLayoutEffect(() => {
    if (!allow3D) setReady(false);
    if (!spinning || !ready || !allow3D) setArmed(allow3D && ready);
  }, [allow3D, ready, spinning]);
  useLayoutEffect(() => { if (!spinning) setSettled(grid); }, [grid, spinning]);
  const startedAt = useMemo(() => performance.now(), [spinId, spinning]);
  const frame = useMemo<HotelDrumFrame>(() => ({
    grid, startGrid: settled, target: grid, strips, paused: false, startedAt,
    plan: spinning && gpu ? {
      kind: "base", spinningReels: REELS, cycleKey: `chime-${spinId}`,
      revealAtMs: { 0: CHIME_STOPS[0], 1: CHIME_STOPS[1], 2: CHIME_STOPS[2] }, completeAtMs: CHIME_STOPS[2]
    } : null
  }), [grid, settled, strips, startedAt, spinning, gpu, spinId]);
  const vineLit=!spinning&&props.vine&&highlighted.some(line=>line.lineId===props.vine);
  return <div className="chime-drums" data-vine-target={props.vine||undefined} data-vine-lit={vineLit||undefined} data-renderer={gpu ? "3d" : "2d"} data-quiet={reducedMotion || undefined}
    data-lightweight={lightweight || undefined}
    role="group" aria-busy={spinning} aria-label={english ? "Reels" : "转轮"}>
    {allow3D && <HotelDrums frame={frame} reducedMotion={false} onReady={setReady} />}
    {REELS.map(reel => <Column key={reel} {...props} reel={reel} from={settled[reel]} gpu={gpu} startedAt={startedAt} />)}
    {!spinning&&props.flight&&<PinArc flight={props.flight}/>}
    {!spinning && highlighted.length > 0 && <svg className="chime-winlines" aria-hidden="true" viewBox="0 0 300 300" preserveAspectRatio="none">
      {highlighted.map(line => <polyline key={line.lineId} data-line={line.lineId} data-new-line={props.freshLines?.includes(line.lineId)||undefined} data-vine-line={line.lineId===props.vine||undefined} pathLength="100"
        points={line.cells.map(([reel, row]) => `${reel * 100 + 50},${row * 100 + 50}`).join(" ")} />)}
    </svg>}
  </div>;
}
