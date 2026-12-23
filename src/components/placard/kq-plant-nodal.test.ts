import {describe,expect,it} from "vitest";
import {advance,branches,exposure,flower,illuminate,initialStudy,section,defoliate, type Study} from "./kq-four-study";
import {naturalStudy} from "./kq-plant-habit";
import {nodalAttachments,nodalValue,withNodalFlowerModel,isNodalFlowerModel,KQ_NODAL_SHARE} from "./kq-plant-nodal";
import {isKqPlantCheckpoint,isKqNodalTrialCheckpoint,settleKqPlantCare,type KqPlantCheckpoint} from "../../lib/kq-plant-care";
const progress=(s:Study,n:number)=>{for(let i=0;i<n;i++)s=advance(s);return s;};
const initial=()=>withNodalFlowerModel(naturalStudy(initialStudy()));
const established=()=>progress(initial(),17);
const bloom=()=>flower(established(),true);

describe("Nodal floral game trial",()=>{
 it("is opt-in only and never upgrades a historic flowering study",()=>{
  const legacy=naturalStudy(initialStudy());
  expect(progress(legacy,30).nodalFloral).toBeUndefined();
  expect(()=>withNodalFlowerModel(flower(legacy,true))).toThrow();
 });
 it("registers stable individual positions at all retained attachments, including extra pairs",()=>{
  const s=established(),bs=branches(s);
  const a=bs.flatMap(nodalAttachments);
  expect(new Set(a.map(n=>n.id)).size).toBe(a.length);
  expect(a.filter(n=>n.parent==="2").length).toBeGreaterThan(4);
  expect(a.some(n=>n.tier===0)).toBe(true);
  expect(a.some(n=>n.tier>=2)).toBe(true);
  const ids=a.map(n=>n.id);
  const after=defoliate(s,bs.find(b=>b.key==="2")!.leaves[0].id);
  expect(branches(after).flatMap(nodalAttachments).map(n=>n.id)).toEqual(ids);
 });
 it("one game reading creates distinct histories and the shared budget is never exceeded",()=>{
  let s=bloom();
  for(let i=0;i<12;i++){
   const e=exposure(s);
   expect(e.spent).toBeLessThanOrEqual(e.budget+1e-8);
   expect(e.mass).toBeLessThanOrEqual(branches(s).reduce((a,b)=>a+b.scale,0)+1e-9);
   for(const [j,n] of e.nodal.entries()){
    if(n.light===0)expect(e.nodalAllocation[j]).toEqual({induce:0,fill:0});
   }
   s=advance(s);
  }
  expect(Object.keys(s.nodalFloral!.sites).length).toBeGreaterThan(4);
  expect(Object.keys(s.florets)).toHaveLength(0);
  expect(new Set(Object.values(s.nodalFloral!.sites).map(n=>n.bloom.toFixed(5))).size).toBeGreaterThan(1);
  expect(isNodalFlowerModel(s.nodalFloral)).toBe(true);
  expect(KQ_NODAL_SHARE*8).toBeLessThan(1);
 });
 it("uses each site's own recorded game-light score, not its parent's apex score",()=>{
  const s=bloom(), e=exposure(s);
  const low=e.nodal.reduce((a,b)=>a.light<b.light?a:b);
  const high=e.nodal.reduce((a,b)=>a.light>b.light?a:b);
  expect(high.light).toBeGreaterThan(low.light);
  const entries=Object.fromEntries(e.nodal.map(n=>[n.id,{induction:1,bloom:.2,fill:.1}]));
  const equal={...s,nodalFloral:{version:1 as const,sites:entries}};
  const next=advance(equal);
  expect(nodalValue(next,high.id).bloom).toBeGreaterThan(nodalValue(next,low.id).bloom);
  expect(nodalValue(equal,high.id).bloom).toBe(.2);
  expect(nodalValue(equal,low.id).bloom).toBe(.2);
 });
 it("keeps historical volume unchanged on lamp-off and on a read, not a tick",()=>{
  const s=progress(bloom(),7);
  const before=JSON.stringify(s.nodalFloral);
  exposure(s);exposure(s);
  expect(JSON.stringify(s.nodalFloral)).toBe(before);
  const dark=advance(illuminate(s,"off"));
  expect(dark.nodalFloral).toEqual(s.nodalFloral);
 });
 it("keeps prior site states across serialization, and rejects trial saves from the live validator",()=>{
  const s=progress(bloom(),6);
  const saved=JSON.parse(JSON.stringify(s)) as Study;
  expect(progress(saved,6)).toEqual(progress(s,6));
  const care:KqPlantCheckpoint={version:2,zoneId:"fixture",revision:1,checkpoint:{tick:23,study:s,control:s},last:{tick:23,command:{kind:"orient",key:"2",angle:.2}}};
  expect(isKqNodalTrialCheckpoint(care)).toBe(true);
  expect(isKqPlantCheckpoint(care)).toBe(false);
  const tampered={...s,nodalFloral:{version:1 as const,sites:{...s.nodalFloral!.sites,"2#9L":{induction:1,bloom:.5,fill:.4}}}};
  expect(isKqNodalTrialCheckpoint({...care,checkpoint:{...care.checkpoint,study:tampered}})).toBe(false);
  const mixed={...care,checkpoint:{...care.checkpoint,control:naturalStudy(initialStudy())}};
  expect(isKqNodalTrialCheckpoint(mixed)).toBe(false);
  expect(settleKqPlantCare(care).yieldPercent).toBe(0);
 });
 it("a section cannot leave records on severed tissue, and surviving sites do not gain retroactively",()=>{
  const s=progress(bloom(),8);
  const cut=section(s,"2",0);
  expect(cut).not.toBe(s);
  const survivors=new Set(branches(cut).flatMap(nodalAttachments).map(n=>n.id));
  expect(Object.keys(cut.nodalFloral!.sites).every(id=>survivors.has(id))).toBe(true);
  for(const id of Object.keys(cut.nodalFloral!.sites))expect(nodalValue(cut,id)).toEqual(nodalValue(s,id));
 });
});
