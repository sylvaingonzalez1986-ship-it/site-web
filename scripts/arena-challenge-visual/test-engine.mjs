/** Compare the immutable baseline and generated candidate, then verify every
 * winning action in a rolling sample persists without duplicate medals. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import path from "node:path";
const dir=path.resolve("public/kanab-quest/arene-v9"),baseline=await fs.readFile(path.join(dir,"defis-a08f6a7f908d.html"),"utf8");
const index=await fs.readFile(path.join(dir,"index.html"),"utf8"),parentName=index.match(/\.\/(championnat-[0-9a-f]{12}\.js)/)[1];
const parent=await fs.readFile(path.join(dir,parentName),"utf8"),childName=parent.match(/\.\/(defis-[0-9a-f]{12}\.html)/)[1],child=await fs.readFile(path.join(dir,childName),"utf8");
const originalParent=await fs.readFile(path.join(dir,"championnat-625795100f48.js"),"utf8");
const oldIds="const version=1, ids=[34,36,32]",newIds="const version=1, ids=[34,36,32,41]";
const segment=s=>s.slice(s.indexOf("const KQ=(()=>{"),s.indexOf("const $=s=>document.querySelector(s)"));
assert.equal(segment(child),segment(baseline).replace(oldIds,newIds));
assert.equal(parent,originalParent.replace("defis-a08f6a7f908d.html",childName).replace(oldIds,newIds));
function core(source){
 const start=source.indexOf("const BUDDIES=["),end=source.indexOf("],ART=",start);
 return vm.runInNewContext(source.slice(start,end)+"];\n"+segment(source)+"\n;({KQ,D130})",{structuredClone});
}
const old=core(baseline),current=core(child);let checked=0,extra41=0;
for(let d=0;d<12;d++){
 const day=new Date(Date.UTC(2026,11,20+d)).toISOString().slice(0,10),c=current.D130.dayChallenge(day),oldC=old.D130.dayChallenge(day);
 assert.equal(JSON.stringify(c),JSON.stringify(oldC));
 for(const o of current.KQ.options(c.g,0)){
  const action={dice:o.dice,id:o.id,boost:o.boost},before=old.D130.evaluate(day,action),after=current.D130.evaluate(day,action);
  assert.equal(JSON.stringify(before),JSON.stringify(after));checked++;
  if(!after.won)continue;
  const receipt=current.D130.awardDaily(current.D130.empty(),day,action);
  const loaded=current.D130.normalize(receipt.state);
  assert.equal(current.D130.summary(loaded,day).today,true);
  assert.equal(current.D130.awardDaily(loaded,day,action).newMedal,false);
  if(after.op.extra===41)extra41++;
 }
}
assert(extra41>0);
console.log(JSON.stringify({childName,parentName,days:12,optionsCompared:checked,extra41Wins:extra41,rulesIdentical:true,noDuplicateMedal:true}));
