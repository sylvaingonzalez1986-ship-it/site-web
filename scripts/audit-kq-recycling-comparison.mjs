/** Independent arithmetic readback of a fictitious RPC experiment, no live database. */
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const report=JSON.parse(readFileSync(process.argv[2],"utf8"));
const elems=["n","p","k","mg"];
let balances=0,receipts=0;
const summary={};
for(const name of ["off","outside","kept"]){
 const scenario=report[name];
 assert.equal(scenario.snapshots.length,2);
 const snapshots=scenario.snapshots.flatMap(c=>["before","sow","picked","complete","stored","ready"].map(k=>c[k]));
 for(const s of [...snapshots,scenario.final]){
  const r=s.resources;
  for(const e of elems){
   for(const k of ["opening","inputs","available","slow","plant","exports"])assert(Number.isSafeInteger(r[k][e])&&r[k][e]>=0);
   assert.equal(r.opening[e]+r.inputs[e],r.available[e]+r.slow[e]+r.plant[e]+r.exports[e]+(r.companionUptake?.[e]??0)+(e==="n"?r.savedN:0));
   balances++;
  }
  assert.equal(new Set(s.receipts.map(r=>r.bed_cycle)).size,s.receipts.length);
  for(const rr of s.receipts){
   for(const e of elems){assert(Number.isSafeInteger(rr.points[e]));assert(Number.isSafeInteger(rr.released[e]));assert(rr.released[e]>=0&&rr.released[e]<=rr.points[e]);receipts++;}
   if(rr.disposition==="outside")assert.deepEqual(rr.released,{n:0,p:0,k:0,mg:0});
  }
 }
 assert.equal(scenario.final.lots.length,2);
 assert.equal(new Set(scenario.final.lots.map(l=>l.flower_id)).size,2);
 assert.equal(scenario.snapshots[1].sow.at,scenario.snapshots[0].ready.at);
 summary[name]={reserve:scenario.snapshots.map(c=>c.ready.reserve),cash:scenario.final.cashCents,receipts:scenario.final.receipts,cycle2Start:scenario.snapshots[1].sow.at,cycle1End:scenario.snapshots[0].ready.at};
}
assert.deepEqual(report.off.snapshots[0].before.resources,report.kept.snapshots[0].before.resources);
assert.deepEqual(report.outside.snapshots[0].before.resources,report.kept.snapshots[0].before.resources);
assert.equal(report.off.final.receipts.length,0);
assert(report.kept.final.receipts[0].work>0);
console.log(JSON.stringify({balances,receiptElementsChecked:receipts,summary},null,2));
