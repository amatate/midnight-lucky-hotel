import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { playLeverDetentTone, unlockAudio } from "@/presentation/audio";
import { vibrateLeverDetent } from "@/presentation/haptics";
import { onGestureInterruption } from "./gesture-interruption";

const TRAVEL_PX = 120;
const DETENT_PROGRESS = 0.72;
const TRIGGER_PROGRESS = 0.82;

type LeverMotion = "idle" | "dragging" | "impact" | "returning";
type Actuation = "pointer" | "button";

interface Gesture {
  readonly pointerId: number;
  readonly startY: number;
  readonly target: HTMLDivElement;
  detentFired: boolean;
}

interface LeverVisual {
  readonly progress: number;
  readonly motion: LeverMotion;
  readonly actuation: Actuation;
}

export interface PullLeverProps {
  readonly disabled?: boolean;
  readonly reducedMotion: boolean;
  readonly onPull: () => void;
  readonly costLabel?: string;
  readonly statusLabel?: string;
  readonly buttonLabel?: string;
  readonly english?: boolean;
}

function clampProgress(distance: number): number {
  return Math.min(1, Math.max(0, distance / TRAVEL_PX));
}

function displayedProgress(progress: number): number {
  return Math.round(progress * 1_000) / 1_000;
}

function primaryPress(event: ReactPointerEvent): boolean {
  return event.button === 0 && (!event.pointerType || event.isPrimary);
}

function releaseCapture(gesture: Gesture): void {
  try {
    gesture.target.releasePointerCapture?.(gesture.pointerId);
  } catch {
    // Capture can already be released by the browser during cancellation.
  }
}

function emitDetent(gesture: Gesture): void {
  if (gesture.detentFired) return;
  gesture.detentFired = true;
  playLeverDetentTone();
  vibrateLeverDetent();
}

export function PullLever({ english = false, disabled = false, reducedMotion, onPull, costLabel, statusLabel, buttonLabel }: PullLeverProps): React.JSX.Element {
  const costId = useId();
  const statusId = useId();
  const gestureRef = useRef<Gesture | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const busyRef = useRef(false);
  const buttonArmed = useRef(false);
  const [visual, setVisual] = useState<LeverVisual>({ progress: 0, motion: "idle", actuation: "pointer" });

  const clearTimers = (): void => {
    for (const timer of timersRef.current) clearTimeout(timer);
    timersRef.current = [];
  };

  const beginReturn = (actuation: Actuation): void => {
    const returnDuration = reducedMotion ? 110 : actuation === "button" ? 140 : 210;
    setVisual({ progress: 0, motion: "returning", actuation });
    timersRef.current.push(setTimeout(() => {
      busyRef.current = false;
      setVisual({ progress: 0, motion: "idle", actuation });
    }, returnDuration));
  };

  const triggerPull = (actuation: Actuation): void => {
    if (disabled || busyRef.current || gestureRef.current || document.hidden) return;
    busyRef.current = true;
    clearTimers();
    unlockAudio();
    setVisual({ progress: 1, motion: "impact", actuation });
    onPull();

    const impactDuration = reducedMotion ? 50 : actuation === "button" ? 45 : 70;
    timersRef.current.push(setTimeout(() => beginReturn(actuation), impactDuration));
  };

  const updateProgress = (event: ReactPointerEvent<HTMLDivElement>): number | null => {
    const gesture = gestureRef.current;
    if (gesture === null || gesture.pointerId !== event.pointerId) return null;
    const exactProgress = clampProgress(event.clientY - gesture.startY);
    if (exactProgress >= DETENT_PROGRESS) emitDetent(gesture);
    setVisual({ progress: displayedProgress(exactProgress), motion: "dragging", actuation: "pointer" });
    return exactProgress;
  };

  const endGesture = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean): void => {
    const gesture = gestureRef.current;
    if (gesture === null || gesture.pointerId !== event.pointerId) return;
    const progress = cancelled ? 0 : clampProgress(event.clientY - gesture.startY);
    if (!cancelled && progress >= DETENT_PROGRESS) emitDetent(gesture);
    gestureRef.current = null;
    releaseCapture(gesture);
    if (!cancelled && progress >= TRIGGER_PROGRESS) triggerPull("pointer");
    else beginReturn("pointer");
  };

  useLayoutEffect(() => {
    buttonArmed.current = false;
    if (!disabled || busyRef.current || gestureRef.current === null) return;
    const gesture = gestureRef.current;
    gestureRef.current = null;
    releaseCapture(gesture);
    clearTimers();
    beginReturn("pointer");
  }, [disabled]);

  useEffect(() => {
    const stop = onGestureInterruption(() => {
      buttonArmed.current = false;
      const gesture = gestureRef.current;
      if (!gesture) return;
      gestureRef.current = null;
      releaseCapture(gesture);
      setVisual({ progress: 0, motion: "idle", actuation: "pointer" });
    });
    return () => {
      stop();
      clearTimers();
      const gesture = gestureRef.current;
      gestureRef.current = null;
      if (gesture) releaseCapture(gesture);
    };
  }, []);

  const progressText = String(visual.progress);
  const style = { "--pull-progress": progressText } as CSSProperties;
  const inputDisabled = disabled || busyRef.current;

  return (
    <section className={`pull-control${reducedMotion ? " reduce-motion" : ""}`} aria-label={english ? "Lever controls" : "拉杆控制"} data-lever-state={visual.motion} style={style}>
      <div
        className="lever-track"
        data-testid="pull-gesture"
        data-pull-progress={progressText}
        data-lever-state={visual.motion}
        data-actuation={visual.actuation}
        data-reduced-motion={reducedMotion}
        aria-label={english ? "Pull down" : "向下拉动区域"}
        aria-disabled={inputDisabled}
        style={style}
        onPointerDown={(event) => {
          if (inputDisabled || gestureRef.current !== null || !primaryPress(event) || document.hidden) return;
          buttonArmed.current = false;
          clearTimers();
          unlockAudio();
          const gesture: Gesture = {
            pointerId: event.pointerId,
            startY: event.clientY,
            target: event.currentTarget,
            detentFired: false
          };
          gestureRef.current = gesture;
          try {
            event.currentTarget.setPointerCapture?.(event.pointerId);
          } catch {
            // Pointer capture is optional; pointer identity still guards the gesture.
          }
          setVisual({ progress: 0, motion: "dragging", actuation: "pointer" });
        }}
        onPointerMove={updateProgress}
        onPointerUp={(event) => endGesture(event, false)}
        onPointerCancel={(event) => endGesture(event, true)}
        onLostPointerCapture={(event) => endGesture(event, true)}
        onPointerLeave={(event) => {
          if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) endGesture(event, true);
        }}
      >
        <span aria-hidden="true" className="lever-slot" />
        <span aria-hidden="true" className="lever-detent" />
        <span aria-hidden="true" className="lever-shaft" />
        <span aria-hidden="true" className="lever-knob" />
        <small>{english ? "Pull ↓" : "向下拉"}</small>
      </div>
      <button
        className="pull-button"
        type="button"
        aria-label={buttonLabel ?? "拉动老虎机"}
        aria-describedby={[costLabel ? costId : null, disabled && statusLabel ? statusId : null].filter(Boolean).join(" ") || undefined}
        data-thumb-control="true"
        disabled={inputDisabled || visual.motion === "dragging"}
        onPointerDown={(event) => { buttonArmed.current = !inputDisabled && primaryPress(event); }}
        onPointerCancel={() => { buttonArmed.current = false; }}
        onClick={(event) => {
          // A pointer released after a phase change must not become the next wager.
          const freshPress = event.detail === 0 || buttonArmed.current;
          buttonArmed.current = false;
          if (freshPress && event.detail < 2) triggerPull("button");
        }}
      >
        <strong id={statusId}>{disabled && statusLabel ? statusLabel : buttonLabel ?? "拉动一转"}</strong>
        {costLabel && <small id={costId}>{costLabel}</small>}
        <span className="pull-button-indicator" aria-hidden="true"><i /></span>
      </button>
    </section>
  );
}
