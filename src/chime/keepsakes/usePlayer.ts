import { useCallback, useEffect, useRef, useState } from "react";
import { playMechanicalBed, unlockAudio } from "@/presentation/audio";
import { useAudioSettings } from "@/presentation/audio-settings";
import type { KeyCard } from "../campaign";
import type { Choices } from "../story/script";
import { cursorAt, durationMs, renderKeys } from "./melody";

interface Position {
  card: KeyCard;
  all: boolean;
  note: number;
  silent: boolean;
  echo:boolean;
}

export function usePlayer(active: boolean, render:typeof renderKeys=renderKeys) {
  const [position, setPosition] = useState<Position | null>(null);
  const { muted, sfx } = useAudioSettings();
  const quiet = muted || sfx === 0;
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const stop = useCallback(() => {
    cleanup.current?.();
    cleanup.current = undefined;
    setPosition(null);
  }, []);

  useEffect(() => {
    if (!active) { stop(); return; }
    const hide = () => { if (document.hidden) stop(); };
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", hide);
      cleanup.current?.();
      cleanup.current = undefined;
    };
  }, [active, stop]);

  function play(keys: readonly KeyCard[], all: boolean, sound: Choices["sound"], echo=false) {
    if (!active || !keys.length || document.hidden) return;
    cleanup.current?.();
    const silent = quiet || !unlockAudio();
    const show = (bar: number, note: number) =>
      setPosition({ card: keys[bar]!, note, all, silent, echo });
    show(0, -1);
    let silence: (() => void) | undefined;
    // Resume the shared AudioContext on the gesture. Give Safari a turn to
    // finish resuming. Recompute the cursor on each boundary, never on RAF.
    let timer = window.setTimeout(() => {
      if (document.hidden) { stop(); return; }
      if (!silent) silence = playMechanicalBed(render(keys, sound, echo));
      const start = performance.now();
      function tick() {
        const ms = performance.now() - start;
        if (ms >= durationMs(keys.length)) { stop(); return; }
        const { bar, note, next } = cursorAt(ms, keys.length);
        show(bar, note);
        timer = window.setTimeout(tick, Math.ceil(next - ms));
      }
      tick();
    }, 32);
    cleanup.current = () => {
      window.clearTimeout(timer);
      silence?.();
    };
  }
  return { play, stop, position, quiet: quiet || Boolean(position?.silent) };
}
