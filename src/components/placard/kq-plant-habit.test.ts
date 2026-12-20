import {describe,expect,it} from "vitest";
import {advance,branches,defoliate,exposure,illuminate,initialStudy,orient,section,sectionImpact,type Study} from "./kq-four-study";
import {naturalStudy,openBase,leader,natural,mainTips} from "./kq-plant-habit";
import {isKqPlantCheckpoint,settleKqPlantCare,type KqPlantCare} from "../../lib/kq-plant-care";

import {openingPlantFrame} from "./kq-plant-habit-frame";
import {kqCutawayScale} from "./kq-bed-cutaway-camera";
import {KQ_BED_SEAM} from "./kq-bed-canopy";

function grow(count:number,s=naturalStudy(initialStudy())){
 for(let i=0;i<count;i++)s=advance(s);
 return s;
}
function axis(s:Study,key=leader){return branches(s).find(b=>b.key===key)!;}
const tips=(s:Study)=>mainTips(branches(s));
const pair=(s:Study,key=leader)=>exposure(s).nodes.filter(n=>n.parent===key&&n.level===1);
const direct=(s:Study,key=leader)=>pair(s,key).map(n=>n.mask.filter(Boolean).length);
const top=(s:Study,key=leader)=>section(s,key,1);

describe("Port de la plante du bac",()=>{
 it("déploie une cime continue, sans coupe ni bifurcation spontanée",()=>{
  let s=grow(0);
  for(let i=1;i<=17;i++){
   const prev=axis(s);
   s=advance(s);
   expect(axis(s).tip[1]).toBeLessThan(prev.tip[1]);
   expect(tips(s).map(b=>b.key)).toEqual([leader]);
   expect(s.cuts).toEqual({});
   expect(branches(s).every(b=>b.tip[1]>=axis(s).tip[1])).toBe(true);
  }
  expect(axis(s).leaves).toHaveLength(8);
 });
 it("garde les éventails sous la coupe et libère la paire au bon étage sans effeuillage",()=>{
  const s=grow(9),cut=top(s);
  expect(axis(s).cut).toBeUndefined();
  expect(direct(s)).toEqual([0,0]);
  expect(direct(cut)).toEqual([5,5]);
  expect(cut.removed).toEqual([]);
  expect(axis(cut).leaves).toEqual(axis(s).leaves);
  expect(pair(cut).map(n=>n.p)).toEqual(pair(s).map(n=>n.p));
  expect(tips(cut)).toHaveLength(0);
  expect(tips(advance(cut))).toHaveLength(0);
  const later=grow(8,cut);
  expect(axis(later).tip).toEqual(axis(cut).tip);
  expect(tips(later).map(b=>b.key)).toEqual(["2:2","2:3"]);
  for(const n of pair(later)){
   expect(axis(later,n.childKey).j).toEqual(n.p);
   expect(axis(later,n.childKey).tip[1]).toBeLessThan(axis(cut).tip[1]);
  }
  expect(top(later)).toBe(later);
 });
 it("retire seulement la pointe et la paire terminale si cette dernière est déjà sortie",()=>{
  const before=grow(17),s=top(before);
  expect(sectionImpact(before,leader,1).leaves).toBe(2);
  expect(axis(s).leaves).toEqual(axis(before).leaves.slice(0,6));
  expect(pair(s).every(n=>axis(s).leaves.some(l=>l.id===n.leafId))).toBe(true);
 });
 it("autorise une seule recoupe et laisse intacte la pousse voisine",()=>{
  const two=grow(5,top(grow(4))),one=top(two,"2:2");
  expect(axis(one,"2:3")).toEqual(axis(two,"2:3"));
  const later=grow(8,one);
  expect(tips(later).map(b=>b.key)).toEqual(["2:2:2","2:2:3","2:3"]);
  expect(axis(later,"2:3").progress).toBeGreaterThan(axis(two,"2:3").progress);
 });
 it("deux recoupes indépendantes donnent quatre pointes attachées à leurs propres nœuds",()=>{
  const first=top(grow(4)),young=grow(3,first);
  expect(top(young,"2:2")).toBe(young);
  const two=grow(5,first),again=top(top(two,"2:2"),"2:3");
  expect(Object.keys(again.cuts)).toEqual(["2","2:2","2:3"]);
  for(const key of ["2:2","2:3"]){
   expect(direct(again,key)).toEqual([5,5]);
   expect(pair(again,key).map(n=>n.drive)).toEqual([1,1]);
   expect(axis(again,key).leaves).toEqual(axis(two,key).leaves);
  }
  const four=grow(8,again);
  expect(tips(four).map(b=>b.key)).toEqual(["2:2:2","2:2:3","2:3:2","2:3:3"]);
  const xs=tips(four).map(b=>b.tip[0]);
  expect(xs.every((x,i)=>!i||xs[i-1]<x)).toBe(true);
  for(const key of ["2:2","2:3"])for(const n of pair(four,key)){
   expect(axis(four,n.childKey).j).toEqual(n.p);
   expect(axis(four,n.childKey).tip[1]).toBeLessThan(axis(four,key).tip[1]);
  }
  expect(four.removed).toEqual([]);
  const checkpoint:KqPlantCare={version:2,zoneId:"bac",revision:3,
   checkpoint:{study:again,control:grow(9),tick:9},last:{tick:9,command:{kind:"section",key:"2:3",level:1}}};
  const restored=JSON.parse(JSON.stringify(checkpoint));
  expect(isKqPlantCheckpoint(restored)).toBe(true);
  expect(grow(8,restored.checkpoint.study)).toEqual(four);
  expect(settleKqPlantCare(restored)).toEqual(settleKqPlantCare(checkpoint));
 });
 it("ne crédite aucun rayon ni nouvelle tige sous une lampe éteinte",()=>{
  const s=illuminate(top(grow(9)),"off");
  expect(direct(s)).toEqual([0,0]);
  expect(tips(grow(8,s))).toHaveLength(0);
 });
 it("dégage le bas sans libérer la cime et distingue palissage, taille latérale et taille apicale",()=>{
  const s=grow(9),base=defoliate(s,"base@0");
  expect(openBase(base,branches(base))).toBeGreaterThan(openBase(s,branches(s)));
  expect(direct(base)).toEqual(direct(s));
  expect(tips(grow(8,base)).map(b=>b.key)).toEqual(["2"]);
  for(const next of [base,orient(s,"0",-.4),top(s,"0")]){
   expect(axis(next).cut).toBeUndefined();
   expect(axis(next).tip).toEqual(axis(s).tip);
  }
 });
 it("conserve un ancien relevé et refuse une géométrie partiellement enregistrée",()=>{
  const control={...initialStudy(),stage:3},study=top(control,"0");
  const save:KqPlantCare={version:2,zoneId:"bac",revision:1,checkpoint:{tick:0,study,control},
   last:{tick:0,command:{kind:"section",key:"0",level:1}}};
  expect(isKqPlantCheckpoint(save)).toBe(true);
  expect(natural(grow(8,study))).toBe(false);
  expect(isKqPlantCheckpoint({...save,checkpoint:{...save.checkpoint,study:{...study,progress:{"2":5}}}})).toBe(false);
  expect(isKqPlantCheckpoint({...save,checkpoint:{...save.checkpoint,control:grow(0)}})).toBe(false);
 });
 it.each(["0","1","3"])("raccourcit la latérale %s sans couper la cime ni les voisines",key=>{
  const before=grow(9),low=section(before,key,0);
  expect(axis(low,key).leaves).toEqual(axis(before,key).leaves.slice(0,2));
  expect(axis(low,key).tip[1]).toBeGreaterThan(axis(top(before,key),key).tip[1]);
  expect(low.removed).toEqual([]);
  for(const other of branches(before))if(other.key!==key)expect(axis(low,other.key)).toEqual(other);
  const later=grow(8,low);
  expect(tips(later).map(b=>b.key)).toEqual([leader]);
  expect(axis(later).tip[1]).toBeLessThan(axis(low).tip[1]);
  const buds=axis(low,key).nodes.filter(n=>n.level===0);
  expect(buds).toHaveLength(2);
  for(const n of buds){
   const shoot=axis(later,n.childKey);
   expect(shoot.j).toEqual(n.p);
   expect(shoot.tip[1]).toBeLessThan(n.p[1]);
   expect((shoot.tip[0]-360)*(key==="3"?1:-1)).toBeGreaterThan(0);
  }
 });
 it("redescend sous une ancienne fourche sans faire réapparaître les pousses enlevées",()=>{
  const high=grow(5,top(grow(4)));
  expect(sectionImpact(high,leader,0).branches).toBe(2);
  const low=section(high,leader,0);
  expect(low.cuts[leader]).toMatchObject({level:0,recut:true});
  expect(axis(low,leader).leaves).toHaveLength(2);
  expect(section(low,leader,1)).toBe(low);
  const later=grow(8,low);
  expect(tips(later).map(b=>b.key)).toEqual(["2:0","2:1"]);
  expect(branches(later).some(b=>/^2:[23]/.test(b.key))).toBe(false);
 });
 it.each([[320,568],[390,670],[390,844],[844,390]])("cadre à la fois la cime et le collet à %i × %i", (width,height)=>{
  const size={width,height},plantHeight=320;
  const cam=openingPlantFrame(size,plantHeight),scale=cam.zoom*kqCutawayScale(size);
  const foot=height/2+(KQ_BED_SEAM-cam.y)*scale;
  expect(foot-plantHeight*scale).toBeGreaterThan(60);
  expect(foot).toBeLessThan(height*.68);
 });
});
