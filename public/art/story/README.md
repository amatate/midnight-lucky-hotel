# Chapter One portrait sheets

Reused project-generated character art, packaged as WebP; original opaque cards
are kept outside this distribution. Local source filenames:

- `rika-v1.webp`: `01-rika.png` — Rika, 19, imp mechanic.
- `suzu-v1.webp`: `02-suzu.png` — Suzu, 21, orchard witch.
- `akane-v1.webp`: `10-akane.png` — Akane, 22, touring player.

`scripts/prepare-story-art.cjs` uses Sharp for size/format conversion only.
Each sheet is 1200×800. The UI displays expression regions using a 1536×1024 SVG
coordinate system, scaled to a cream-backed portrait frame. These are not
transparent sprites. Three expressions per character; no new image generation
or background-removal claim. Asset use follows this project's existing policy;
this note does not grant a separate license.
