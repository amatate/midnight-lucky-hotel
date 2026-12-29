import { useEffect } from "react";
import { SAMPLE_RATE } from "@/presentation/audio-synthesis";
import type { KeyCard, Print } from "../campaign";
import type { Cut } from "../journal";
import { BAR_MS, INTRO_MS, durationMs, renderKeys } from "../keepsakes/melody";
import { usePlayer } from "../keepsakes/usePlayer";
import type { PressingTier } from "./pressing";

const sample = (ms:number) => Math.round(ms * SAMPLE_RATE / 1000);
const step = BAR_MS / 9;
const half = step / 2;
const key = (spin:Print):KeyCard => ({room:4, spin, total:spin.payout, topup:0});

// One short side, using the same notes, instruments, and accents as Celeste's
// full-length duet. Trim the sustain between attacks instead of speeding up
// the waveform (which would transpose both parts an octave up).
export function renderPressing(cut:Cut, tier:PressingTier) {
  const source = renderKeys([key(cut.recorded), key(cut.reply)], undefined, tier !== "plain");
  const side = new Float32Array(sample(durationMs(1)));
  const join = sample(16);
  side.set(source.subarray(0,sample(INTRO_MS)));
  // Leave one extra 125 ms pulse between question and answer.
  const onset = (i:number) => sample(INTRO_MS + (i + Number(i >= 9)) * half);
  for (let i=0; i<18; i++) {
    const from = sample(INTRO_MS + i * step);
    const to = onset(i);
    const end = i===17 ? side.length : onset(i+1);
    for (let j=-join; j<0; j++) {
      const mix = (j+join)/join;
      side[to+j] = (1-mix)*side[to+j]! + mix*source[from+j]!;
    }
    side.set(source.subarray(from,from+end-to),to);
  }

  // Silver already has renderKeys' lower answering voice. Gold signs off
  // with the two centre tiles in close succession, not a canned win jingle.
  if (tier === "gold") {
    for (const [note,beat] of [[4,20],[13,22]] as const) {
      const from = sample(INTRO_MS + note * step);
      const to = sample(INTRO_MS + beat * half);
      const length = sample(step), release = sample(55);
      for (let j=-join; j<length; j++) {
        const fade = Math.min(1,1+j/join,(length-j)/release);
        side[to+j]! += .52 * fade * source[from+j]!;
      }
    }
  }
  // A bronze strike can outlive the one-bar sleeve by 200 ms.
  for (let j=0; j<join; j++) side[side.length-1-j]! *= j/join;
  return side;
}

/** The existing player owns gesture unlock, visibility, the SFX bus and
 * teardown. Its single-bar cursor reaches the sixth note at 1470 ms,
 * exactly the start of the reply. Never play while mounting a paid card. */
export function usePressingMusic(cut:Cut|undefined, tier:PressingTier, active=true) {
  const enabled = active && !!cut;
  const { play, stop, position, quiet } = usePlayer(enabled, () => renderPressing(cut!,tier));
  const playing = !!position;
  useEffect(() => { stop(); }, [stop,tier,cut?.recorded.ordinal,cut?.reply.ordinal]);
  useEffect(() => {
    if (!playing) return;
    if (quiet) { stop(); return; }
    function leave(event:MouseEvent) {
      const button = event.target instanceof Element && event.target.closest("button,a,summary,[role=button]");
      if (button && !button.hasAttribute("data-pressing-toggle")) stop();
    }
    document.addEventListener("click", leave, true);
    window.addEventListener("blur", stop);
    return () => {
      document.removeEventListener("click", leave, true);
      window.removeEventListener("blur", stop);
    };
  }, [playing,quiet,stop]);

  function toggle() {
    if (playing) stop();
    else if (enabled && !quiet) play([key(cut.recorded)],false,undefined);
  }
  return { playing, answering:(position?.note ?? -1)>=5, quiet, toggle, stop };
}
