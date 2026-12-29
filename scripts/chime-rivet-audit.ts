/**
 * node scripts/chime-rivet-audit.ts [count=512] [first=1]
 * Standard, Security, hold 1–3. No retry/redraw/swap. Select only offers
 * containing Rivet. For opportunity counts, hold up to the examined slip;
 * never bank disjoint tests on the same play. Each policy gets ONE notch.
 * Edge-strip and same-column pin variants are counterfactuals; any-column
 * pin is independently computed, then checked against the live install.
 * Pin mode replaces the delayed mark, never changes strips. "task" uses
 * the top current payout with a 0.8 bet bias to keep before the last slip;
 * "prefer" seeks a pin now when it equals/beats hold, otherwise holds.
 */
import assert from "node:assert/strict";
import "./chime-audit.ts";
import type {Command, Stay} from "../src/chime/campaign.ts";
import type {Grid, ReelIndex} from "../src/core/types.ts";

const {begin,cleared,offers,preview,projectTicket,roomAt,step,total}=await import("../src/chime/campaign.ts");
const {evaluateBaseWins}=await import("../src/core/paylines.ts");
const {BASE_PAYTABLE}=await import("../src/content/base-machine.ts");
const count=Number(process.argv[2]??512),first=Number(process.argv[3]??1);
if(!Number.isInteger(count)||count<1||count>512||!Number.isInteger(first)||first<1||first+count>2**32)
  throw Error("Expected: count (1..512), first");
const cols=[0,1,2] as const;
type Move=ReelIndex|"keep";
type Counts=Record<string,number>;
const inc=(c:Counts,k:string,v:number|boolean=true)=>{c[k]=(c[k]??0)+Number(v);};
const last=(s:Stay)=>s.spins.at(-1)!;
const paid=(s:Stay)=>last(s).effects.some(e=>e.source==="security"&&e.amount>0);
function send(s:Stay,c:Command){
  const next=step(s,c);
  assert.notEqual(s,next);
  return next;
}
const pull=(s:Stay)=>send(s,{type:"pull"});
const bank=(s:Stay,action:Move)=>send(s,{type:"collect",action,again:false});

function inspect(draw:Stay) {
  assert(draw.gear);
  const idle=bank(draw,"keep");
  const tries=cols.map(col=>{
    const trial=bank(draw,col),t=last(trial);
    const out=last(idle).grid[col][0]==="blank";
    const incoming=t.grid[col][2]==="blank";
    const mark=trial.machine.rivet===col;
    const cash=paid(trial);
    const live=mark&&trial.phase!=="bill";
    const loose=out&&!cash;
    assert(!incoming||cash); // nudge and new blank already make two scraps
    const flags={cash,extraCash:cash&&!paid(idle),mark,live,cashLive:cash&&live,
      out,incoming,outCash:out&&cash,inCash:incoming&&cash,loose,
      outLive:out&&live,inLive:incoming&&live,looseMiss:loose&&mark,looseLine:loose&&!mark,
      outCanStore:out&&cash&&!trial.machine.scrap,inCanStore:incoming&&!trial.machine.scrap,
      outBetter:out&&t.payout>last(idle).payout,looseBetter:loose&&t.payout+6>last(idle).payout};
    return {col,trial,flags};
  });
  return {idle,tries};
}
type Choice=ReturnType<typeof inspect>["tries"][number];
const policies=["task","mark","out","incoming","loose"] as const;
type Policy=typeof policies[number];
function pick(idle:Stay,tries:Choice[],policy:Policy):Move {
  // Score the visible CURRENT slip only. The control keeps a notch worth
  // 0.8x bet up to #5. Named policies require parity or better with holding.
  const hold=last(idle).payout;
  let best=hold+(policy==="task"&&idle.phase!=="bill"?8:0);
  let chosen:Move="keep";
  for(const {trial,col,flags:f} of tries) {
    if(policy==="mark"&&!f.live||policy==="out"&&!f.out||policy==="incoming"&&!f.incoming||
      policy==="loose"&&!f.loose)continue;
    const score=last(trial).payout;
    if(score>best||policy!=="task"&&score===best&&chosen==="keep"){
      best=score;chosen=col;
    }
  }
  return chosen;
}

// Dry run: trade the next-ticket mark for exactly ONE scrap on this
// edge. Use the real payout, meter caps and next draws. No other fitted parts.
type Variant="out"|"incoming"|"loose"|"looseMiss";
function trade(draw:Stay,x:Choice,key:Variant){
  if(!x.flags[key])return x.trial;
  const p=preview(draw,x.col);
  const gain=x.flags.cash?0:roomAt(draw).bet*6/10;
  if(gain)assert.equal(p.machine.scrap,1);
  const effects=p.effects.filter(e=>e.source!=="rivet")
    .map(e=>e.source==="security"?{...e,amount:e.amount+gain}:e);
  const machine={...p.machine,rivet:null,scrap:gain?0:1};
  return projectTicket(draw,x.col,{...p,effects,payout:p.payout+gain,machine});
}
function finish(s:Stay){
  while(s.phase==="ready")s=bank(pull(s),"keep");
  assert(s.phase==="bill");
  return s;
}

const attempts:Counts={},boards:Counts={},runs:Counts={},results:Record<string,Counts>={};
const examples:Record<string,unknown>={};
// Pin mode replaces the live mark. Only the moved symbol (not a blank)
// can fill one empty cell on this slip. Unlike trade(), scrap is untouched.
// The bare replay is exact even on later tickets: no strip or meter edit.
type Scope="same"|"any";
function pin(draw:Stay,idle:Stay,move:Choice,scope:Scope){
  const symbol=last(idle).grid[move.col][0];
  if(!(symbol in BASE_PAYTABLE))return;
  const t=last(move.trial);
  for(const y of cols)for(const x of cols){
    if((scope==="same"&&x!==move.col)||t.grid[x][y]!=="blank")continue;
    const grid:Grid=t.grid.map((strip,i)=>strip.map((s,j)=>i===x&&j===y?symbol:s)) as unknown as Grid;
    const newLines=evaluateBaseWins(grid,BASE_PAYTABLE).filter(w=>!t.lines.some(l=>l.lineId===w.lineId));
    if(!newLines.length)continue;
    const extra=newLines.reduce((v,l)=>v+Math.round(l.multiplier*roomAt(draw).bet),0);
    assert(newLines.every(w=>w.cells[x]?.[1]===y));
    return {symbol,x,y,lines:newLines.map(l=>l.lineId),extra,payout:t.payout+extra};
  }
}
type Turns=Array<ReturnType<typeof inspect>&{draw:Stay}>;
function auditPin(scope:Scope,seed:number,bare:Stay,turns:Turns,hold:Stay,workshop:Stay){
  const c=results["pin-"+scope]??={};
  inc(c,"n");
  let official=scope==="any"?send(workshop,{type:"install",part:"rivet",rivetMode:"pin"}):undefined;
  let found=0,beats=0,neverWorse=0,branch=0;
  const samples=turns.map(({draw,idle,tries})=>{
    const hits=tries.map(x=>pin(draw,idle,x,scope));
    if(official){
      const open=pull(official);
      assert.equal(open.machine.rivetMode,"pin");
      assert.deepEqual(open.pending,draw.pending);
      official=bank(open,"keep");
      assert.equal(last(official).payout,last(idle).payout);
      for(const {col,trial} of tries){
        const expected=hits[col],actual=bank(open,col),ticket=last(actual);
        assert.equal(ticket.payout,expected?.payout??last(trial).payout,
          "seed "+seed+" #"+ticket.ordinal+" col "+col);
        assert.equal(actual.machine.scrap,trial.machine.scrap);
        assert.equal(actual.machine.rivet,null);
        assert.equal(paid(actual),paid(trial));
        assert.deepEqual(actual.machine.reels,open.machine.reels);
        assert.deepEqual(ticket.effects.find(e=>e.source==="rivet")?.cells,
          expected?[[expected.x,expected.y]]:undefined);
        if(expected)assert.equal(ticket.grid[expected.x][expected.y],expected.symbol);
        inc(c,"checked");
      }
    }
    const seen=hits.filter(p=>!!p);
    const face=last(idle).payout;
    const best=Math.max(face,...tries.map(x=>last(x.trial).payout));
    if(seen.length>=2&&seen.some(p=>p.payout>best)&&new Set(seen.map(p=>p.payout)).size>1){
      examples[scope+"Choice"]??={seed,turn:last(idle).ordinal,face,hits,
        grid:last(idle).grid,payouts:tries.map(t=>last(t.trial).payout)};
    }
    inc(c,"previews",seen.length);inc(c,"boards",!!seen.length);
    inc(c,"twoMoves",seen.length>=2);
    inc(c,"beatsHold",seen.some(p=>p.payout>face));
    inc(c,"beatsBest",seen.some(p=>p.payout>best));
    if(seen.length)found++;
    if(seen.some(p=>p.payout>best))beats++;
    if(seen.some(p=>p.payout>=face))neverWorse++;
    if(seen.length>=2)branch++;
    for(const col of cols){
      const hit=hits[col];if(!hit)continue;
      inc(c,"extraSum",hit.extra);inc(c,"lineCount",hit.lines.length);
      inc(c,"extra"+hit.extra);inc(c,"otherColumn",hit.x!==col);
      const simple=last(idle).ordinal===4&&hit.payout>best&&hit.extra>=9;
      const key=scope+(simple?"Simple":"Other")+(hit.x===col?"Local":"Cross");
      const original=last(tries[col]!.trial);
      const same=scope==="any"?pin(draw,idle,tries[col]!,"same"):hit;
      if(scope==="any"&&same&&same.extra!==hit.extra){
        inc(c,"firstDiff");
        examples.firstDiff??={seed,turn:original.ordinal,col,hit,same,grid:last(idle).grid,after:original.grid};
      }
      examples[key]??={seed,turn:original.ordinal,col,hit,plain:original.payout,security:paid(tries[col]!.trial),
        hold:face,best,grid:last(idle).grid,after:original.grid,payouts:tries.map(t=>last(t.trial).payout)};
    }
    return {draw,idle,tries,hits};
  });
  inc(c,"hasPin",!!found);inc(c,"canBeatBest",!!beats);inc(c,"atLeastHold",!!neverWorse);inc(c,"branch",!!branch);
  for(const strategy of ["task","prefer"] as const){
    let uninstalled=bare,original=hold,bonus=0;
    for(const {idle,tries,hits} of samples){
      const threshold=last(idle).payout+(strategy==="task"&&idle.phase!=="bill"?8:0);
      let chosen:Move="keep",best=threshold;
      for(const col of cols){
        const val=hits[col]?.payout??last(tries[col]!.trial).payout;
        if(strategy==="prefer"&&!hits[col])continue;
        if(val>best||(strategy==="prefer"&&chosen==="keep"&&val===best)){
          best=val;chosen=col;
        }
      }
      uninstalled=bank(pull(uninstalled),chosen);
      if(chosen==="keep")continue;
      original=finish(tries[chosen]!.trial);
      uninstalled=finish(uninstalled);
      bonus=hits[chosen]?.extra??0;
      break;
    }
    const r=results["pin-"+scope+"-"+strategy]??={};
    const gross=total(uninstalled)+bonus;
    inc(r,"n");inc(r,"hit",bonus>0);inc(r,"extra",bonus);inc(r,"sum",gross);
    inc(r,"beatLive",gross>total(original));inc(r,"belowLive",gross<total(original));
    inc(r,"beatHold",gross>total(hold));inc(r,"belowHold",gross<total(hold));
    inc(r,"feeMet",gross>=roomAt(hold).fee);
  }
}
function tally(rows:Record<string,boolean>[],c:Counts){
  inc(c,"n");
  for(const k of Object.keys(rows[0]!))inc(c,k,rows.some(row=>row[k]));
}
function compare(name:string,actual:Stay,bare:Stay,hold:Stay,original:Stay){
  const r=results[name]??={};
  inc(r,"n");inc(r,"used",actual.spins.slice(3).some(t=>t.action!=="keep"));
  inc(r,"cracked",actual.spins.some(t=>t.effects.some(e=>e.source==="rivet"&&e.cells?.length)));
  inc(r,"beatHold",total(actual)>total(hold));inc(r,"belowHold",total(actual)<total(hold));
  inc(r,"partGain",total(actual)>total(bare));inc(r,"partLoss",total(actual)<total(bare));
  inc(r,"vsLive",total(actual)-total(original));inc(r,"beatLive",total(actual)>total(original));
  inc(r,"belowLive",total(actual)<total(original));inc(r,"paid",cleared(actual));
  inc(r,"sum",total(actual));
}
for(let seed=first;seed<first+count;seed++){
  let s=begin(seed,"security");
  for(let i=0;i<3;i++)s=bank(pull(s),"keep");
  if(!offers(s).includes("rivet"))continue;
  const fitted=send(s,{type:"install",part:"rivet"}),bare=send(s,{type:"install",part:null});
  let hold=fitted;
  const turns=[];
  for(let i=0;i<3;i++){
    const draw=pull(hold),{idle,tries}=inspect(draw);
    turns.push({draw,idle,tries});
    for(const {flags} of tries)tally([flags],attempts);
    tally(tries.map(x=>x.flags),boards);
    hold=idle;
  }
  tally(turns.flatMap(t=>t.tries.map(x=>x.flags)),runs);
  auditPin("same",seed,bare,turns,hold,s);
  auditPin("any",seed,bare,turns,hold,s);
  for(const policy of policies){
    let control=bare,original=hold;
    const variants:Partial<Record<Variant,Stay>>={};
    for(const {draw,idle,tries} of turns){
      const action=pick(idle,tries,policy);
      control=bank(pull(control),action);
      if(action==="keep")continue;
      const x=tries[action]!;
      original=finish(x.trial);
      control=finish(control);
      for(const key of ["out","incoming","loose","looseMiss"] as const){
        if(!x.flags[key])continue;
        const changed=finish(trade(draw,x,key));
        variants[key]=changed;
        const label=key+(total(changed)>total(original)?"_gain":total(changed)<total(original)?"_loss":"_flat");
        const ticket=last(x.trial);
        examples[label]??={seed,policy,turn:ticket.ordinal,action,flags:x.flags,scrap:draw.machine.scrap,
          payout:[idle,...tries.map(t=>t.trial)].map(t=>last(t).payout),before:last(idle).grid[action],
          after:ticket.grid[action],hold:total(hold),bare:total(control),original:total(original),changed:total(changed)};
      }
      break;
    }
    compare(policy,original,control,hold,original);
    for(const key of ["out","incoming","loose","looseMiss"] as const)
      compare(policy+"+"+key,variants[key]??original,control,hold,original);
  }
}
console.log(JSON.stringify({count,first,attempts,boards,runs,results,examples}));
