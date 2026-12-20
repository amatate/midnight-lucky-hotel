/** @jsxImportSource react */
import { useState } from "react";
import { MioPortrait } from "@/meta/MioPortrait";
import { STORY_ACTORS } from "@/story/chapter-one";
import iris from "./chime-iris.webp";
import shiori from "./chime-shiori.webp";
import celeste from "./chime-celeste.webp";
import type { PageId, Voice } from "./script";

// Keep the complete, opaque 1536 × 1024 cast-v2 concept sheets. ViewBoxes
// point to three authored expressions + one physical prop for each visitor.
const portraits = {
  ...STORY_ACTORS,
  shiori: { name: ["诗织","Shiori"], role: ["夜邮员","Night courier"], image: shiori, frames: ["556 80 306 388","859 80 306 388","1164 80 306 388"] },
  iris: { name: ["伊莉丝","Iris"], role: ["酒店主人","Proprietor"], image: iris, frames: ["550 78 310 388","868 78 310 388","1173 78 310 388"] },
  celeste: { name: ["瑟蕾丝","Celeste"], role: ["驻唱歌手","Resident singer"], image: celeste, frames: ["547 85 313 390","862 85 313 390","1176 85 313 390"] },
} as const;
const stillLife = {
  letter: [shiori, "586 503 473 332"],
  clock: [iris, "589 495 425 344"],
  sleeve: [celeste, "531 500 539 365"]
} as const;
export function speaker(actor: Voice, english: boolean) {
  if (actor === "guest") return english ? "You" : "客人";
  if (actor === "room") return english ? "Hotel notes" : "酒店手记";
  return portraits[actor].name[english ? 1 : 0];
}

export function role(actor: Voice, english: boolean) {
  return actor === "room" || actor === "guest" ? "" : portraits[actor].role[english ? 1 : 0].split(" · ")[0];
}

export function Portrait({ actor, expression, id, english }: {
  actor: Voice; expression: 0 | 1 | 2; id: PageId; english: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const profile = actor !== "guest" && actor !== "room" ? portraits[actor] : null;
  const prop = ["mail","desk","epilogue"].includes(id) ? "letter"
    : ["rest","margin","royal"].includes(id) ? "sleeve" : "clock";
  const [source, frame] = profile ? [profile.image, profile.frames[expression]] : stillLife[prop];
  const image = actor === "mio" ? <MioPortrait framing="bust" eager expression={(["welcome","thinking","smile"] as const)[expression]} />
    : failed ? <span>{speaker(actor, english).slice(0,1)}</span>
      : <svg viewBox={frame} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <image href={Object.hasOwn(STORY_ACTORS, actor) ? import.meta.env.BASE_URL + "art/story/" + source : source}
            width="1536" height="1024" onError={() => setFailed(true)} />
        </svg>;
  return <div className="cs-portrait" aria-hidden="true" data-actor={profile ? actor : "scene"}>{image}</div>;
}
