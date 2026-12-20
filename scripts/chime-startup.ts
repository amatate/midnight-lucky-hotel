// node scripts/chime-startup.ts
// Minified JS required to enter a route. Not a network timing or PWA cache
// measurement: optional renderers, dialogs, workers and assets are excluded.
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const temp = mkdtempDisposableSync(join(tmpdir(), "chime-startup-"));
try {
  const result = await build({
    logLevel: "error",
    build: { outDir: temp.path, emptyOutDir: false, reportCompressedSize: false }
  });
  if (!("output" in result)) throw new Error("Expected a single client build.");
  const chunks = result.output.filter(asset => asset.type === "chunk");
  const byName = new Map(chunks.map(chunk => [chunk.fileName, chunk]));
  function root(file: string) {
    const chunk = chunks.find(chunk => chunk.facadeModuleId?.endsWith("/" + file));
    if (!chunk) throw new Error("Missing entry: " + file);
    return chunk.fileName;
  }
  const entry = root("index.html");
  function measure(name: string, ...entries: string[]) {
    const seen = new Set<string>();
    function visit(file: string) {
      if (seen.has(file)) return;
      const chunk = byName.get(file);
      if (!chunk) throw new Error("Unknown static JS dependency: " + file);
      seen.add(file);
      chunk.imports.forEach(visit);
    }
    entries.forEach(visit);
    // An awaited module importing the entry above it would stall startup.
    if (name === "reception" && seen.has(entry)) throw new Error("Cyclic reception import");
    visit(entry);
    const required = [...seen].map(file => byName.get(file)!);
    const modules = required.flatMap(chunk => chunk.moduleIds);
    const legacy = ["app/GameScreen.tsx", "app/components/FrontDesk.tsx", "persistence/archives.ts", "core/run.ts", "app/archive-copy.ts"]
      .filter(file => modules.some(id => id.endsWith("/src/" + file)));
    const bytes = required.reduce((n, chunk) => n + Buffer.byteLength(chunk.code), 0);
    const gzip = required.reduce((n, chunk) => n + gzipSync(chunk.code).length, 0);
    console.log(JSON.stringify({ name, chunks: seen.size, bytes, gzip, legacy }));
    if (name !== "reception" && legacy.length) process.exitCode = 1;
  }
  measure("shell");
  measure("mode=chime", root("src/chime/ChimeScreen.tsx"));
  measure("mode=classic", root("src/classic/ClassicScreen.tsx"));
  measure("reception", root("src/app/HotelEntry.tsx"));
} finally {
  temp.remove();
}
