import { useState, type ComponentProps } from "react";
import { GameScreen } from "@/app/GameScreen";
import { FrontDesk } from "@/app/components/FrontDesk";
import { activeRecord, initializeLibrary, type ArchiveLibrary } from "@/persistence/archives";
import "@/app/archives.css";

type Props = Pick<ComponentProps<typeof FrontDesk>, "onClassic" | "onChime" | "onPlay" | "defaultSeed"> & {
  playing: false | "new" | "resume";
  onHome: () => void;
};

function readHotel(): { library: ArchiveLibrary | null; error: string | null } {
  try { return { library: initializeLibrary(), error: null }; }
  catch (cause) { return { library: null, error: cause instanceof Error ? cause.message : "读取存档失败。" }; }
}

// Neither importing this module nor entering a standalone cabinet reads an
// archive. Read it on reception mount and again after the old cabinet saves.
export function HotelEntry({ playing, onHome, ...desk }: Props) {
  const [loaded, setLoaded] = useState(readHotel);
  const active = loaded.library && activeRecord(loaded.library);
  if (playing && active) {
    return <GameScreen seed={active.snapshot.initialSeed} entry={playing} onHome={() => {
      setLoaded(readHotel());
      onHome();
    }}/>;
  }
  return <FrontDesk {...desk} {...loaded} onLibrary={library => setLoaded({ library, error: null })} />;
}
