/**
 * node scripts/chime-royal-audit.ts                 # both batches, per-core and pooled
 * node scripts/chime-royal-audit.ts 256 1           # explicit count and starting seed
 * node scripts/chime-royal-audit.ts 256 123457
 *
 * Paired c10 task-policy runs from Standard. One stay per core × seed. The
 * four cores reuse seeds: not independent players or estimated player odds.
 * Default Royal pair: Garden + Panorama. No rerolls, no manual tuning.
 * failed / retry / saved classify FIRST bills. feeOnly.raw is before the bag;
 * .net is after the legal top-up. Quantiles use floor(p * (sample size - 1)).
 *
 * Except for bagNotches, alternatives cost the still-unused rebooking. Spend it ONLY when
 * a payment is possible on visible tickets; otherwise keep the usual retry.
 * notch: one extra action on the open ninth board after spending the notch.
 * topUps: retire rebooking to extend the bag's current cap by one, two
 *   or three ticket values. Still need the real balance and both stamps.
 *   No extension after a fitting redraw. "all" removes only the cap.
 * bagNotches: each Royal attempt can instead pay the listed price for the
 *   final nudge out of a real bag before computing the top-up. A fitting
 *   redraw excludes this option. The "exclusive" variant uses the normal
 *   top-up budget, so even a full bag cannot cover any shortfall afterwards.
 * same: reassign the sole last-round notch on the three banked receipts.
 * switch: same, but a different core may take over at the last workshop
 *   if the guest can retain the same fitting. No substitution or free part.
 * The latter two use Mio's existing Carbon practice, not a new RNG stream.
 * Only bagNotches 100 exclusive uses the production purchase. The rest are
 * counterfactuals. All are coverage ceilings, not expected player outcomes.
 */
import assert from "node:assert/strict";
import { run, statistics } from "./chime-audit.ts";
import type { Command, Stay } from "../src/chime/campaign.ts";
import type { Action, Core } from "../src/chime/types.ts";
const { CORES, ROOMS, canRing, cleared, deficit, allowance, met, step, total, royalNotchOptions } =
  await import("../src/chime/campaign.ts");
const { openStay }=await import("../src/chime/journal.ts");
const { carbon, gap, moves }=await import("../src/chime/lesson/carbon.ts");
const n=Number(process.argv[2]??256), starts=process.argv[3]?[Number(process.argv[3])]:[1,123457];
if(!Number.isSafeInteger(n)||n<1||process.argv.length>4||starts.some(x=>
    !Number.isSafeInteger(x)||x<0||x+n>2**32)||(starts.length>1&&n>123456))
  throw Error("Expected a positive sample count and uint32 starting seed without overlapping batches");
const royal=ROOMS[6];
assert.deepEqual([royal.bet,royal.fee,royal.tickets],[100,1750,9]);

// The only experimental change to a live draw is to make one notch available.
// Never overwrite retry: doing that would select the rebooking stream.
function extra(draw:Stay,cost=0,exclusive=false){
  assert(draw.phase==="choose"&&draw.spins.length===8&&draw.pending);
  if(draw.gear||draw.bag<cost||(cost&&draw.exchanged))return;
  const paying={...draw,gear:true,bag:draw.bag-cost,exchanged:exclusive||draw.exchanged};
  const moves:Action[]=[0,1,2];
  if(canRing(paying))moves.push("chime");
  for(const action of moves){
    const bill=step(paying,{type:"collect",action,again:false});
    assert(bill.phase==="bill"&&bill.spins.at(-1)!.action===action);
    if(cleared(bill))return bill;
  }
}

function inspect(seed:number,core:Core){
  const commands:Command[]=[];
  const charges=[{cost:100,exclusive:true},...[100,200,300].map(cost=>({cost,exclusive:false}))];
  const bought=charges.map(()=>0);
  let result:ReturnType<typeof examine>|undefined;
  // Evaluate and freeze the choice *at* first failure, before the normal
  // policy has tried rebooking. The real retry continues unmodified.
  const end=run(seed,core,"task",0,statistics(),{observe:(before,command,after)=>{
    if(after.room===6&&after.phase==="bill"&&!cleared(after)){
      charges.forEach(({cost,exclusive},i)=>{
        if(bought[i])return;
        let trial=extra(before,cost,exclusive);
        if(exclusive){
          const option=royalNotchOptions(before).keys().next().value;
          assert.equal(option,trial?.spins.at(-1)?.action);
          if(option!==undefined){
            const real=step(before,{type:"collect",action:option,royalNotch:true});
            assert.deepEqual(real.spins,trial!.spins);
            assert(real.royalNotch&&cleared(real)&&real.bag===before.bag-cost);
            trial=real;
          }
        }
        if(!trial)return;
        const settled=step(trial,{type:"pay",index:0});
        assert(settled.cards.length===7&&settled.bag===before.bag-cost+total(trial)-royal.fee&&settled.bag>=0);
        bought[i]=after.retry===6?2:1;
      });
    }
    if(result)return;
    commands.push(command);
    if(after.room===6&&after.phase==="bill")result=examine(seed,core,commands,before,after);
  }});
  if(!result)return;
  const paid=end.cards.length===7;
  const retried=end.retry===6;
  assert.equal(retried,result.failed&&result.available);
  assert.equal(paid,!result.failed||retried&&cleared(end));
  return {...result,paid,retried,saved:retried&&paid,finalTask:met(end),finalGap:gap(end),
    purchases:charges.map((price,i)=>({...price,attempt:bought[i]}))};
}

function examine(seed:number,core:Core,commands:Command[],draw:Stay,s:Stay){
  assert(s.rules===10&&s.retry!==6&&s.spins.length===9);
  assert.deepEqual(s.royal,[1,2]);
  const base={seed,core,available:s.retry===null,failed:!cleared(s),task:met(s),
    gross:total(s),raw:deficit(s),net:gap(s),bag:s.bag,cap:allowance(s),remainingGear:draw.gear};
  if(!base.failed)return {...base,notch:null,same:null,switch:null};
  const extraBill=extra(draw);
  const book={...openStay(seed,core).book,commands};
  const paper=carbon({stay:s,book});
  assert(paper);
  assert.deepEqual(paper.original.stay,s);
  const wins=paper.choices.filter(c=>!c.skipped&&cleared(c.stay));
  const same=wins.find(c=>c.core===core);
  const switched=same??wins[0];
  for(const bill of [extraBill,same?.stay,switched?.stay]){
    if(!bill)continue;
    assert.deepEqual(bill.spins.map(t=>t.stops),s.spins.map(t=>t.stops));
    assert.deepEqual(bill.machine.parts,s.machine.parts);
    assert.equal(bill.bag,s.bag);
    assert.equal(step(bill,{type:"pay",index:0}).cards.length,7);
  }
  const describe=(trial:typeof same)=>trial?
    {core:trial.core,moves:moves(trial),gross:total(trial.stay)}:null;
  return {...base,notch:extraBill?{action:extraBill.spins.at(-1)!.action,gross:total(extraBill)}:null,
    same:describe(same),switch:describe(switched)};
}

type Row=NonNullable<ReturnType<typeof inspect>>;
function distribution(xs:number[]){
  xs.sort((a,b)=>a-b);
  const q=(p:number)=>xs[Math.floor((xs.length-1)*p)]??null;
  const limits=[100,200,300,500,Infinity];
  return {n:xs.length,p10:q(.1),median:q(.5),p90:q(.9),
    bins:limits.map((v,i)=>xs.filter(x=>x>(limits[i-1]??0)&&x<=v).length)};
}
function report(batch:number[],all:Row[],core:Core|"all"){
  const rows=core==="all"?all:all.filter(x=>x.core===core);
  const starts=n*batch.length*(core==="all"?CORES.length:1);
  const failures=rows.filter(x=>x.failed);
  const fee=failures.filter(x=>x.task);
  const retry=failures.filter(x=>x.retried);
  const paid=rows.filter(x=>x.paid).length;
  const lost=failures.filter(x=>!x.paid);
  const bagNotches=rows[0]?.purchases.map(({cost,exclusive},i)=>{
    const saved=lost.filter(r=>r.purchases[i]!.attempt);
    return {cost,exclusive,usable:failures.filter(r=>r.purchases[i]!.attempt).length,
      gain:saved.length,paid:paid+saved.length,onlyOnRebook:saved.filter(r=>r.purchases[i]!.attempt===2).length,
      spentBeforeRoyal:saved.filter(r=>!r.available).length};
  })??[];
  const topUps=[1,2,3,Infinity].map(extra=>{
    const usable=retry.filter(r=>r.task&&r.raw<=r.bag&&r.cap>0&&r.net<=extra*royal.bet);
    const rescued=usable.filter(r=>!r.saved);
    return {extra:Number.isFinite(extra)?extra:"all",usable:usable.length,
      gain:rescued.length,paid:paid+rescued.length,alsoRescuedByNotch:rescued.filter(r=>r.notch).length};
  });
  const byCause=(set:Row[])=>({n:set.length,feeOnly:set.filter(x=>x.task).length,
    taskOnly:set.filter(x=>!x.task&&!x.net).length,both:set.filter(x=>!x.task&&x.net).length});
  function choice(id:"notch"|"same"|"switch"){
    const usable=retry.filter(r=>r[id]);
    const rescued=usable.filter(r=>!r.saved);
    const ex=rescued[0];
    return {usable:usable.length,alsoSavedByRetry:usable.length-rescued.length,
      gain:rescued.length,paid:paid+rescued.length,
      blockedBySpentRetry:failures.filter(r=>!r.available&&r[id]).length,
      ...(ex?{example:{core:ex.core,seed:ex.seed,gross:ex.gross,cap:ex.cap,alternative:ex[id]}}:{})};
  }
  console.log(JSON.stringify({batch,core,starts,arrivals:rows.length,spentBeforeArrival:rows.filter(x=>!x.available).length,
    first:rows.length-failures.length,failed:byCause(failures),retry:byCause(retry),saved:byCause(retry.filter(r=>r.saved)),
    paid,finalLoss:{n:lost.length,feeOnly:lost.filter(x=>x.finalTask).length,
      taskOnly:lost.filter(x=>!x.finalTask&&!x.finalGap).length,both:lost.filter(x=>!x.finalTask&&x.finalGap).length},
    feeOnly:{raw:distribution(fee.map(r=>r.raw)),net:distribution(fee.map(r=>r.net)),
      bagWouldCover:fee.filter(x=>x.bag>=x.raw).length,spentEarlier:fee.filter(x=>!x.available).length},
    retryEligibleWithoutGear:retry.filter(x=>!x.remainingGear).length,
    notch:choice("notch"),same:choice("same"),switch:choice("switch"),topUps,bagNotches}));
}

console.log(JSON.stringify({rules:10,policy:"task",n,starts,bins:["1–100","101–200","201–300","301–500","501+"]}));
const all:Row[]=[];
for(const start of starts){
  const rows:Row[]=[];
  for(const core of CORES)for(let seed=start;seed<start+n;seed++){
    const x=inspect(seed,core);
    if(x)rows.push(x);
  }
  for(const core of [...CORES,"all"] as const)report([start],rows,core);
  all.push(...rows);
}
if(starts.length>1)for(const core of [...CORES,"all"] as const)report(starts,all,core);
