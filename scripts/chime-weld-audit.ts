/**
 * node scripts/chime-weld-audit.ts   — c10, seeds 1..2000, Repair, first attempts only.
 * "first" takes slot 1; "needle" and "alternative" compare the SAME Echo offers.
 * Keep the first three slips, then prioritize a payable final bill, mission progress,
 * payout, ties held. No retry, lamp flip or redraw. Other workshops use the same
 * specialist ranking minus Echo: a skipped needle never sneaks into the control.
 * Room counts are visits (conditional on earlier clears); weld counts are events.
 * addedLine = a line ID absent without this weld, enabledEcho = needle would not
 * have fired. secondWindow = same action without this weld still leaves <2 windows.
 */
import { installation } from "./chime-audit.ts";
import type { Stay } from "../src/chime/campaign.ts";
import type { Part } from "../src/chime/types.ts";

const { begin, step, offers, met, cleared, lineCount, roomAt, windows } = await import("../src/chime/campaign.ts");
const { firstFit } = await import("../src/chime/feedback/first-fit.ts");
const { withoutNewWeld } = await import("../src/chime/score.ts");
const support: Part[] = ["hymn","lacquer","curtain","supper","infection","warmth"];
const weld = () => ({ events:0, noGain:0, lost:0, addedLine:0, withEcho:0, enabledEcho:0,
  freshWindow:0, secondWindow:0, secondWithEcho:0 });
const visit = () => ({ entered:0, task:0, paid:0, firstPartFired:0, debut:0, echoSlips:0, wages:0,
  permanent:weld(), spot:weld() });
const byPart = () => ({ fitted:0, fired:0, ahead:0, behind:0 });
const group = () => ({ standard: {} as Partial<Record<Part, ReturnType<typeof byPart>>>,
  rooms:[visit(),visit(),visit()] });
const first = group(), needle = group(), alternative = group();
const paired = first.rooms.map(() => ({bothPaid:0,needleOnly:0,alternativeOnly:0,neitherPaid:0}));

function collect(s:Stay) {
  const draw = step(s,{type:"pull"});
  const take = (action:"keep"|0|1|2) => step(draw,{type:"collect",action});
  let best = take("keep");
  if (!s.gear || (!s.room && s.spins.length < 3)) return best;
  const rank = (a:Stay) => [
    Number(a.phase === "bill" && cleared(a)),
    a.room === 2 ? Math.min(2,lineCount(a)) : Number(met(a)),
    a.spins.at(-1)!.payout
  ] as const;
  for (const action of [0,1,2] as const) {
    const next = take(action), prev = rank(best);
    const difference = rank(next).map((n,i) => n - prev[i]!).find(n => n !== 0);
    if (difference && difference > 0) best = next;
  }
  return best;
}

function observe(s:Stay, after:Stay, row:ReturnType<typeof visit>) {
  const t = after.spins.at(-1)!;
  const echo = t.effects.some(e => e.source === "echo");
  if (echo) row.echoSlips++;
  const repair = t.effects.find(e => e.source === "repair");
  if (!repair) return;
  if (repair.amount) { row.wages++; return; }
  const w = after.machine.silver > t.before.silver ? row.permanent : row.spot;
  // Disable just this weld for one comparison. Never carry the result forward.
  const off = withoutNewWeld(t.before,t.stops,t.action,roomAt(s).bet,t.ordinal%3===0,t.lamp,t.gear,s.rules);
  const added = t.lines.filter(l => !off.lines.some(o => o.lineId === l.lineId));
  const enabled = echo && !off.effects.some(e => e.source === "echo");
  w.events++;
  if (t.payout === off.payout) w.noGain++;
  if (t.payout < off.payout) w.lost++;
  if (added.length) w.addedLine++;
  if (echo) w.withEcho++;
  if (enabled) w.enabledEcho++;
  if (s.room !== 2) return;
  const prior = windows(s.spins);
  if (added.some(l => !prior.includes(l.lineId))) w.freshWindow++;
  if (met(after) && windows([...s.spins,off]).length < 2) {
    w.secondWindow++;
    if (enabled) w.secondWithEcho++;
  }
}

function run(seed:number, part:Part, stats:ReturnType<typeof group>) {
  let s = begin(seed,"repair",0,10);
  let fired = false;
  for (const row of stats.rooms) {
    row.entered++;
    for (let i = 0; i < roomAt(s).tickets; i++) {
      if (s.phase === "rest") s = step(s,s.room ? installation(s,"task",support) : {type:"install",part});
      if (s.phase !== "ready") throw Error("Unexpected workshop state for " + seed);
      const after = collect(s);
      observe(s,after,row);
      s = after;
    }
    if (s.spins.some(t => t.effects.some(e => e.source === part))) {
      row.firstPartFired++;
      if (!fired) row.debut++;
      fired = true;
    }
    if (!s.room) {
      const fit = firstFit(s);
      if (fit?.part !== part) throw Error("Unverified Standard fitting for " + seed);
      const record = stats.standard[part] ??= byPart();
      record.fitted++;
      if (fit.fired.length) record.fired++;
      if (fit.actual > fit.without) record.ahead++;
      if (fit.actual < fit.without) record.behind++;
    }
    if (met(s)) row.task++;
    if (!cleared(s)) break;
    s = step(s,{type:"pay",index:0});
    if (s.phase !== "paid") throw Error("Unpaid room for " + seed);
    row.paid++;
    if (s.room < 2) s = step(s,{type:"next"});
  }
  return s.cards.length;
}

for (let seed=1; seed<=2000; seed++) {
  const menu = offers(collect(collect(collect(begin(seed,"repair",0,10)))));
  run(seed,menu[0]!,first);
  if (!menu.includes("echo")) continue;
  const a = run(seed,"echo",needle);
  const b = run(seed,menu.find(p => p !== "echo")!,alternative);
  paired.forEach((row,i) => {
    const outcome = a > i ? (b > i ? "bothPaid" : "needleOnly") : (b > i ? "alternativeOnly" : "neitherPaid");
    row[outcome]++;
  });
}
console.log(JSON.stringify({first,needle,alternative,paired}));
