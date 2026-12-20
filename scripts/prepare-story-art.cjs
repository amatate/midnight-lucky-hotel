// Format/size packaging only. Original generated cards remain untouched.
// Portrait selection happens via SVG viewBox in the UI, not by redrawing art.
const fs = require("node:fs/promises");
const sharp = require("sharp");
async function main() {
  await fs.mkdir("public/art/story", { recursive: true });
  for (const [source, id] of [["01-rika", "rika"], ["02-suzu", "suzu"], ["10-akane", "akane"]]) {
    await sharp(`docs/art/characters/2026-11-13-cast-v2/cards/${source}.png`)
      .resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 88 })
      .toFile(`public/art/story/${id}-v1.webp`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
