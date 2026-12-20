/**
 * Local-only playable snapshot, not a Git release. Run from the worktree with
 * dependencies already installed. Never read browser state, dot-envs or QA saves.
 */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, symlinkSync, writeFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";

const deploy="/midnight-lucky-hotel/";
const exec=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",maxBuffer:8_000_000});
const git=(...args)=>exec("git",args).trimEnd();
const hash=file=>createHash("sha256").update(readFileSync(file)).digest("hex");
assert.equal(git("rev-parse","--show-prefix"),"");
assert(existsSync("node_modules/.bin/vite"));
const files=git("ls-files","-z","--cached","--others","--exclude-standard").split("\0")
  .filter(path=>/^(?:src|public|scripts|tests|e2e|artifacts|\.github)\//.test(path) ||
    /^(?:README(?:\.zh-CN)?\.md|\.gitignore|package(?:-lock)?\.json|index\.html|(?:vite|playwright(?:\.[\w-]+)?)\.config\.ts|tsconfig\.json)$/.test(path))
  .filter(path=>!/(?:^|\/)(?:\.DS_Store|\.env(?:\..*)?)$/.test(path)&&existsSync(path)).sort();
for(const key of ["src/chime/ChimeScreen.tsx","src/app/HotelEntry.tsx","src/transfer/bundle.ts","package-lock.json","index.html"])
  assert(files.includes(key),key);
mkdirSync("output/qa",{recursive:true});
const out=mkdtempSync("output/qa/rc-");
const src=join(out,"source");
const summary={head:git("rev-parse","HEAD"),node:process.version,npm:exec("npm",["--version"]).trim(),
  deploy,sourceFiles:files.length,lock:hash("package-lock.json"),archives:{}};
const sourceHashes=new Map();
for(const f of files){
  assert(!f.split("/").includes("..") && lstatSync(f).isFile(),f);
  const dest=join(src,f);
  mkdirSync(dirname(dest),{recursive:true});
  copyFileSync(f,dest);
  sourceHashes.set(f,hash(f));
}
writeFileSync(join(out,"source.sha256"),files.map(f=>sourceHashes.get(f)+"  "+f+"\n").join(""));
// The local dependency link is outside both archives. Never ship node_modules.
symlinkSync(resolve("node_modules"),join(out,"node_modules"),"dir");
function pack(folder,name){
  const file=join(out,name+".tgz");
  execFileSync("tar",["-czf",resolve(file),"-C",folder,"."],{env:{...process.env,COPYFILE_DISABLE:"1"}});
  execFileSync("gzip",["-t",file]);
  summary.archives[name]={sha256:hash(file),bytes:lstatSync(file).size};
}
pack(src,"source");
execFileSync("npm",["run","build"],{cwd:src,env:{...process.env,DEPLOY_BASE_PATH:deploy,npm_config_offline:"true"},stdio:"inherit"});
const dist=join(src,"dist");
const all=readdirSync(dist,{recursive:true}).filter(f=>lstatSync(join(dist,f)).isFile()).sort();
for (const k of ["index.html","manifest.webmanifest","sw.js"]) assert(all.includes(k),k);
const precache=[...readFileSync(join(dist,"sw.js"),"utf8").matchAll(/\burl:"([^"]+)"/g)].map(m=>m[1]);
assert(precache.includes("index.html") && precache.length===new Set(precache).size);
for(const url of precache)assert(all.includes(url),url);
for(const [f,h] of sourceHashes){
  assert.equal(hash(join(src,f)),h,f);
  assert.equal(hash(f),h,"Live file changed during build: "+f);
}
writeFileSync(join(out,"pages.sha256"),all.map(f=>hash(join(dist,f))+"  "+f+"\n").join(""));
pack(dist,"pages");
Object.assign(summary,{precache:precache.length,pagesFiles:all.length});
writeFileSync(join(out,"snapshot.json"),JSON.stringify(summary,null,2)+"\n");
console.log(JSON.stringify({out,...summary}));
