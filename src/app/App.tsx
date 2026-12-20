import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { installAudio } from "@/presentation/audio";
import { UpdateNotice } from "@/app/components/UpdateNotice";
import { useLanguage } from "@/i18n/language";
import type { MachineId } from "@/classic/machines";
import { ChimeBoundary } from "@/chime/ChimeBoundary";

function route() {
  const mode = new URLSearchParams(globalThis.location?.search ?? "").get("mode");
  return mode === "classic" || mode === "chime" ? mode : "hotel";
}

// Reception is the default entry. Load it before the first render only when
// requested; shared cabinet links must not load the original engine or UI.
const loadHotel = () => import("./HotelEntry");
type Hotel = Awaited<ReturnType<typeof loadHotel>>;
const initialHotel = route() === "hotel" ? await loadHotel().catch(() => "failed" as const) : null;

// Same unsigned seed domain as the archive decoder, without loading its full
// replay dependency graph to validate one URL parameter.
const validSeed = (seed: number) => Number.isInteger(seed) && seed >= 0 && seed <= 0xffff_ffff;

type Cabinet = { onHome: () => void; english: boolean };
function ChimeEntry({ seed, onHome, onPreviewExit, english }: Cabinet & { seed: number | null; onPreviewExit: () => void }) {
  // React.lazy remembers rejected imports. A fresh visit after reconnecting
  // should ask the browser for the module again, not reuse React's rejection.
  const [ChimeScreen] = useState(() => lazy(() => import("@/chime/ChimeScreen")));
  return <ChimeBoundary english={english} onBack={onHome}>
    <ChimeScreen seed={seed} onHome={onHome} onPreviewExit={onPreviewExit} />
  </ChimeBoundary>;
}
function ClassicEntry({ onHome, english }: Cabinet) {
  const [ClassicScreen] = useState(() => lazy(() => import("@/classic/ClassicScreen")));
  return <ChimeBoundary english={english} onBack={onHome}>
    <Suspense fallback={<section className="chime-boundary">
      <p role="status">{english ? "Warming up the classic machine…" : "正在启动经典机台…"}</p>
      <button type="button" onClick={onHome}>{english ? "Back to reception" : "返回前台"}</button>
    </section>}>
      <ClassicScreen onHome={onHome} />
    </Suspense>
  </ChimeBoundary>;
}

function useReception(requested: boolean) {
  const [hotel, setHotel] = useState<Hotel | "failed" | null>(initialHotel);
  useEffect(() => {
    if (!requested || hotel !== null) return;
    let active = true;
    void loadHotel().then(module => { if (active) setHotel(module); }, () => { if (active) setHotel("failed"); });
    return () => { active = false; };
  }, [requested, hotel]);
  return { HotelEntry: hotel && hotel !== "failed" ? hotel.HotelEntry : null,
    failed: hotel === "failed", retry: () => setHotel(null) };
}

function ReceptionNotice({ english, failed, retry }: { english: boolean; failed: boolean; retry: () => void }) {
  if (!failed) return <p role="status" className="chime-boundary">{english ? "Opening reception…" : "正在接通前台…"}</p>;
  return <section className="chime-boundary" role="alert">
    <h2>{english ? "Couldn’t open reception" : "前台暂时打不开"}</h2>
    <p>{english ? "Check your connection and try again." : "请检查网络后再试。"}</p>
    <button type="button" onClick={retry}>{english ? "Try again" : "重试"}</button>
  </section>;
}

export function parseSeed(search: string): number | null {
  const raw = new URLSearchParams(search).get("seed");
  if (raw === null || raw.trim() === "") return null;
  const seed = Number(raw);
  return validSeed(seed) ? seed : null;
}

export function App({ seed }: { readonly seed?: number } = {}): React.JSX.Element {
  useEffect(installAudio, []);
  const language = useLanguage();
  const resolvedSeed = seed !== undefined && validSeed(seed)
    ? seed
    : parseSeed(globalThis.location?.search ?? "");
  const [playing, setPlaying] = useState<false | "new" | "resume">(false);
  const [mode, setMode] = useState(route);
  // A glance at the display is not a new stay. Keep the unused invitation
  // in this mounted desk, never in the original hotel seed box or a save.
  const [invitation, setInvitation] = useState<number | null>(null);
  const { HotelEntry, failed, retry } = useReception(mode === "hotel");
  const classic = mode === "classic", chime = mode === "chime";
  useLayoutEffect(() => {
    // Reception can be long. Do not carry its scroll into a small-screen cabinet.
    if (window.scrollX || window.scrollY) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [playing, mode]);
  const home = () => {
    setPlaying(false);
    setMode("hotel");
    const url = new URL(location.href); url.searchParams.delete("mode"); url.searchParams.delete("machine"); url.searchParams.delete("demo"); url.searchParams.delete("welcome");
    if (playing || chime) {
      url.searchParams.delete("seed");
      setInvitation(null);
    }
    history.replaceState(history.state, "", url);
  };
  const openClassic = (options: { machine?: MachineId; welcome?: "lesson" | "ledger" } = {}) => {
    setMode("classic");
    const url = new URL(location.href); url.searchParams.set("mode", "classic");
    if (options.machine && options.machine !== "original") url.searchParams.set("machine", options.machine); else url.searchParams.delete("machine");
    if (options.welcome) url.searchParams.set("welcome", options.welcome); else url.searchParams.delete("welcome");
    history.replaceState(history.state, "", url);
  };
  const openChime = () => {
    const url = new URL(location.href); url.searchParams.set("mode","chime");
    if (invitation !== null && resolvedSeed === null) url.searchParams.set("seed", String(invitation));
    history.replaceState(history.state,"",url); setMode("chime");
  };
  if (chime) return <main lang={language === "en" ? "en" : "zh-CN"} className="chime-shell">
    <UpdateNotice playing />
    <ChimeEntry english={language === "en"} seed={resolvedSeed ?? invitation} onHome={home}
      onPreviewExit={() => { home(); setInvitation(resolvedSeed ?? invitation); }}/>
  </main>;
  return (
    <main lang={language === "en" ? "en" : "zh-CN"} className={classic ? "app-shell classic-shell" : playing ? "app-shell" : "app-shell frontdesk-shell"}>
      <UpdateNotice playing={!!playing || classic} />
      {classic ? <ClassicEntry english={language === "en"} onHome={home} />
        : !HotelEntry ? <ReceptionNotice english={language === "en"} failed={failed} retry={retry} />
        : <HotelEntry defaultSeed={resolvedSeed} playing={playing} onHome={home}
          onPlay={setPlaying} onClassic={openClassic} onChime={openChime} />}
    </main>
  );
}
