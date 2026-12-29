#!/usr/bin/env node
// Run after the Pages build: node scripts/check-chime-beta.mjs
// Root builds: DEPLOY_BASE_PATH=/ node scripts/check-chime-beta.mjs
// Static audit: never import application code or execute the generated worker.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const base = process.env.DEPLOY_BASE_PATH ?? "/midnight-lucky-hotel/";
const origin = "https://offline.invalid";
const errors = new Set();
const requireThat = (ok, message) => { if (!ok) errors.add(message); };
const coinFX = /^assets\/coin-scene-[\w-]+\.js$/;
const read = file => readFileSync(join(dist, file), "utf8");
const size = file => {
  const stat = statSync(join(dist, file), { throwIfNoEntry: false });
  if (stat?.isFile() && stat.size > 0) return stat.size;
  errors.add("Missing or empty file: " + file);
  return 0;
};

// Resolve references as deployed, not relative to the developer's current directory.
function resolveFile(ref, owner) {
  const url = new URL(ref, origin + base + owner);
  if (url.origin !== origin || !url.pathname.startsWith(base) || url.search || url.hash) {
    errors.add(owner + ": URL outside deployment or not a stable resource: " + ref);
    return null;
  }
  return url.pathname.slice(base.length);
}

function audit() {
  if (!/^\/(?:[\w.-]+\/)*$/.test(base) || new URL(base, origin).pathname !== base) {
    throw Error("DEPLOY_BASE_PATH must be an absolute directory path with a trailing slash");
  }
  const html = read("index.html");
  const manifest = JSON.parse(read("manifest.webmanifest"));
  const sw = read("sw.js");
  console.log("Deployment:", base, "  scope:", manifest.scope, "  start_url:", manifest.start_url);
  requireThat(manifest.scope === base && manifest.start_url === base, "Manifest scope/start_url must equal " + base);
  requireThat(manifest.display === "standalone", "Missing standalone PWA display");
  requireThat(html.includes('id="root"') && /<script [^>]*type="module"/.test(html), "Missing HTML app root or module");
  requireThat(html.includes('href="' + base + 'manifest.webmanifest"'), "Incorrect HTML manifest link");
  requireThat(sw.includes('createHandlerBoundToURL("index.html")'), "No index.html navigation fallback");
  const helper = sw.match(/define\(\[\s*"\.\/(workbox-[\w-]+)"\s*\]/)?.[1];
  if (helper) size(helper + ".js");
  else errors.add("Missing Workbox helper import");

  // generateSW writes an array of literals, with unquoted url/revision keys.
  // Fail closed if it changes format, instead of counting unrelated runtime routes.
  const literal = sw.match(/\.precacheAndRoute\(\s*(\[.*?\])\s*[,)]/s)?.[1];
  if (!literal) throw Error("Cannot locate Workbox precacheAndRoute list in sw.js");
  const entries = JSON.parse(literal.replace(/([{,]\s*)(url|revision)\s*:/g, '$1"$2":'));
  const cached = new Set();
  let bytes = 0;
  for (const {url,revision} of entries) {
    const file = resolveFile(url, "sw.js");
    if (!file) continue;
    requireThat(!cached.has(file), "Duplicate precache URL: " + file);
    cached.add(file);
    const length = size(file);
    bytes += length;
    if (revision !== null && length) {
      // Match the Workbox build's content revision for non-fingerprinted files.
      const digest = createHash("md5").update(readFileSync(join(dist, file))).digest("hex");
      requireThat(revision === digest, "Precache revision differs from dist: " + file);
    }
  }
  console.log("Precache:", cached.size, "files,", (bytes / 1024).toFixed(1), "KiB; helper:", helper);

  const required = new Set(["index.html","manifest.webmanifest","audio/after-hours-v1.wav",
    "art/hotel-lobby-v1.png","art/cabinet-frame-v1.png","art/hotel-rooms-v1.png",
    "art/installed-parts-v1.png","art/hotel-icons-v1.webp",
    "fonts/SmileySans-Oblique.woff2","fonts/BarlowCondensed-SemiBold.woff2"]);
  for (const dimension of [192,512]) {
    const icon = manifest.icons?.find(i => i.sizes === dimension + "x" + dimension);
    requireThat(icon, "Missing app icon: " + dimension);
    if (icon) required.add(resolveFile(icon.src, "manifest.webmanifest"));
  }
  // These names are assembled dynamically and can't all be read from CSS.
  for (const id of ["cherry","lemon","bell","seven","wild","blank","food","crack"]) required.add("art/reels/" + id + "-v2.webp");
  for (const id of ["welcome","smile","thinking","delighted","concerned","proud"]) required.add("art/concierge/mio-" + id + "-v2.webp");
  for (const id of ["rika","suzu","akane"]) required.add("art/story/" + id + "-v1.webp");
  for (let i = 1; i <= 6; i++) required.add("art/crowns/room-" + i + "-v1.webp");

  // Follow Vite's emitted imports, dynamic chunk map and CSS URLs. An old JS
  // file left in dist must not provide a passing beta marker by itself.
  const linked = new Set();
  const versions = new Map();
  let registered = false;
  function link(url, owner) {
    const file = resolveFile(url, owner);
    if (!file || linked.has(file)) return;
    linked.add(file);
    if (coinFX.test(file)) { size(file); return; } // Optional online coin physics.
    required.add(file);
  }
  for (const [,ref] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) link(ref, "index.html");
  for (const file of linked) {
    if (coinFX.test(file) || !/\.(?:js|css)$/.test(file) || !size(file)) continue;
    const code = read(file);
    if (file.endsWith(".css")) {
      for (const [,url] of code.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) {
        if (!/^(?:data:|#)/.test(url)) link(url, file);
      }
      continue;
    }
    for (const [id] of code.matchAll(/\bbeta-0\.95-[0-9a-f]{10}\b/g)) versions.set(id,file);
    for (const [,worker,scope] of code.matchAll(/["'\x60](\/[\w./-]*sw\.js)["'\x60]\s*,\s*\{\s*scope\s*:\s*["'\x60]([^"'\x60]+)["'\x60]/g)) {
      if (worker === base + "sw.js" && scope === base) registered = true;
    }
    for (const [,url] of code.matchAll(/["'\x60]((?:\.\/|assets\/|\/)[\w./-]+\.(?:js|css|webp|png|wav|woff2))["'\x60]/g)) {
      if (!url.endsWith("/sw.js")) link(url, url.startsWith("assets/") ? "index.html" : file);
    }
  }
  requireThat(registered, "No matching JS service worker URL and scope for " + base);
  requireThat(versions.size === 1, "Expected one beta-0.95-<10 hex digits> ID in reachable JS");
  for (const [version,file] of versions) console.log("Build:", version, "in", file);
  const assets = readdirSync(join(dist,"assets")).map(name => "assets/" + name);
  for (const file of assets) {
    if (/\.(?:js|css|webp)$/.test(file) && !coinFX.test(file)) required.add(file);
  }
  for (const stem of ["ChimeScreen","ChimeStory","MachineLab","midnight-balcony-v1","chime-cores","chime-fittings-v1","chime-celeste","chime-iris","chime-shiori"]) {
    const ext = /^[A-Z]/.test(stem) ? ".js" : ".webp";
    const file = [...linked].find(f => f.startsWith("assets/" + stem + "-") && f.endsWith(ext));
    requireThat(file, "No reachable asset: " + stem + "-*" + ext);
    if (file) console.log(cached.has(file) ? "  cached" : "  MISSING", file);
  }
  for (const file of required) {
    if (!file) continue;
    size(file);
    requireThat(cached.has(file), "Missing from precache: " + file);
  }
  console.log("Offline requirements:", required.size, "files. Optional coin-scene runtime cache excluded.");
}

try { audit(); }
catch (error) { errors.add(error.message); }
for (const issue of errors) console.error("FAIL:", issue);
if (errors.size) process.exitCode = 1;
else console.log("PASS: static Chime beta package checks (not a browser offline test).");
