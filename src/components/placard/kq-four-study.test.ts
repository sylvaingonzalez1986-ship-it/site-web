import {describe,expect,it} from "vitest";
import {advance,baseLeaves,branches,createHistory,cutImpact,defoliate,exposure,flower,illuminate,initialStudy,maxCuts,orient,parts,recover,section,type Point,type Study} from "./kq-four-study";

const four=()=>({...initialStudy(),stage:3});
function grow(s:Study,count:number){
 for(let i=0;i<count;i++)s=advance(s);
 return s;
}
const branch=(s:Study,key:string)=>branches(s).find(b=>b.key===key)!;
const reload=(s:object)=>recover(JSON.stringify({version:1,...s}));

describe("illustration 2D isolée",()=>{
 it("conserve les quatre axes et leur identité à travers les poses",()=>{
  const s=four();
  let next=s;
  for(const key of ["0","1","2","3"])next=section(next,key,Number(key)%2);
  next=grow(next,7);
  expect(branches(next)).toHaveLength(12);
  for(const b of branches(s)){
   const current=branch(next,b.key);
   expect(current.j).toEqual(b.j);
   expect(current.points).toEqual(b.points);
   expect(branch(next,b.key+":0").j).toEqual(b.joins[current.cut!.level]);
  }
  expect(branches({...reload({...next,stage:0}),stage:3})).toEqual(branches(next));
 });
 it("fige le nœud retaillé au quatrième relevé sans bloquer sa voisine",()=>{
  const state=grow(section(four(),"1",1),4);
  const old=branch(state,"1:0"),cut=section(state,"1:0",0),after=grow(cut,4);
  expect(branch(after,"1:0").points).toEqual(old.points);
  expect(branch(after,"1:0:1").j).toEqual(old.joins[0]);
  expect(branch(after,"1:1").scale).toBeGreaterThan(branch(state,"1:1").scale);
  expect(branch(after,"1:1").j).toEqual(branch(state,"1:1").j);
  expect(branches(reload(after))).toEqual(branches(after));
 });
 it("permet une succession de tailles des deux côtés sans plafond de génération",()=>{
  let state=four(),key="3";
  for(let i=0;i<24;i++){
   const before=branch(state,key);
   state=section(state,key,i%2);
   expect(section(state,key,i%2)).toBe(state);
   state=grow(state,3);
   expect(section(state,key+":0",0)).toBe(state);
   state=reload(advance(state));
   for(const wing of [0,1]){
    expect(branch(state,key+":"+wing).j).toEqual(before.joins[i%2]);
    expect(branch(state,key+":"+wing).ready).toBe(true);
   }
   key+=":"+(i%2);
  }
  expect(new Set(branches(state).map(b=>b.key)).size).toBe(52);
 });
 it("pivote la descendance solidaire autour de la même attache",()=>{
  const state=grow(section(grow(section(four(),"0",1),7),"0:0",1),7);
  const bent=reload({...state,angles:{"0:0":.55}});
  const a=branch(state,"0:0:1"),b=branch(bent,"0:0:1");
  expect(branch(bent,"0:1")).toEqual(branch(state,"0:1"));
  expect(branch(bent,"0:0").j).toEqual(branch(state,"0:0").j);
  expect(b.j).toEqual(branch(bent,"0:0").joins[1]);
  expect(b.angle-a.angle).toBeCloseTo(.55);
  expect(b.j).not.toEqual(a.j);
 });
 it("ignore les données locales invalides et les références orphelines",()=>{
  expect(recover("{")).toEqual(initialStudy());
  for(const bad of [
   {stage:4},{cuts:{"2:1":{level:0,readings:1,frozen:4}}},
   {cuts:{"1":{level:0,readings:1.2}}},{angles:{"1:1":.5}},{angles:{"2":999}},
  ])expect(reload({...four(),...bad})).toEqual(initialStudy());
 });
});

describe("feuilles et gestes de la maquette",()=>{
 it("ancre chaque poignée dans la silhouette de sa feuille et de son axe",()=>{
  function inside([x,y]:Point,polygon:Point[]){
   let hits=0;
   polygon.forEach(([ax,ay],i)=>{
    const [bx,by]=polygon[(i+1)%polygon.length];
    if((ay>y)!==(by>y)&&x<ax+(bx-ax)*(y-ay)/(by-ay))hits++;
   });
   return hits%2===1;
  }
  for(const leaf of baseLeaves(four()))expect(inside(leaf.p,leaf.mask),leaf.name).toBe(true);
  for(const part of parts)for(const leaf of part.leaves){
   expect(inside(leaf.p,leaf.mask),part.name+" "+leaf.name).toBe(true);
   expect(inside(leaf.p,part.mask),part.name+" "+leaf.name).toBe(true);
  }
  expect(new Set(branches(four()).flatMap(b=>b.leaves.map(l=>l.id))).size).toBe(16);
 });
 it("effeuille la base sans toucher aux quatre tiges ni à leur descendance",()=>{
  const s=grow(section(four(),"3",0),5);
  const a=defoliate(s,"base@2");
  expect(defoliate(a,"base@2")).toBe(a);
  expect(branches(a)).toEqual(branches(s));
  expect(baseLeaves(reload(a)).map(l=>l.id)).toEqual(["base@0","base@1"]);
  const b=reload(orient(defoliate(a,"base@0"),"3",.6));
  expect(baseLeaves(b)).toEqual([baseLeaves(s)[1]]);
  expect(baseLeaves(defoliate(b,"base@1"))).toEqual([]);
 });
 it("distingue retrait, taille et repousse sur la même branche",()=>{
  const base=four(),thin=defoliate(base,"1@3");
  expect(thin.cuts).toEqual({});
  expect(advance(thin)).toBe(thin);
  expect(defoliate(thin,"1@3")).toBe(thin);
  expect(cutImpact(branch(thin,"1"),1)).toBe(1);
  expect(cutImpact(branch(thin,"1"),0)).toBe(3);
  const cut=section(thin,"1",1);
  expect(branch(cut,"1").severed).toEqual([2]);
  expect(defoliate(cut,"1@2")).toBe(cut);
  const next=reload(grow(defoliate(cut,"1@0"),7));
  expect(branch(next,"1").leaves.map(l=>l.id)).toEqual(["1@1"]);
  expect(branch(next,"1").removed).toEqual([0,3]);
  expect(branch(next,"1:0").leaves).toHaveLength(4);
  expect(branch(next,"1:1").leaves).toHaveLength(4);
  expect(branch(next,"0")).toEqual(branch(base,"0"));
 });
 it("refuse les gestes précoces et suit une feuille après deux rotations",()=>{
  const young=grow(section(four(),"2",0),3);
  expect(defoliate(young,"2:1@2")).toBe(young);
  expect(orient(young,"2:1",.4)).toBe(young);
  const ready=advance(young);
  expect(orient(ready,"2:1",NaN)).toBe(ready);
  const s=orient(defoliate(ready,"2:1@2"),"2:1",-.3);
  const turned=orient(s,"2",.5);
  const [x,y]=branch(s,"2:1").leaves[2].p,[a,b]=branch(s,"2").j;
  const leaf=branch(turned,"2:1").leaves[2];
  expect(leaf.id).toBe("2:1@3");
  expect(leaf.p[0]).toBeCloseTo(a+(x-a)*Math.cos(.5)-(y-b)*Math.sin(.5));
  expect(leaf.p[1]).toBeCloseTo(b+(x-a)*Math.sin(.5)+(y-b)*Math.cos(.5));
  const mature=reload(grow(turned,3));
  expect(mature.angles).toEqual({"2":.5,"2:1":-.3});
  expect(branch(mature,"2:1").removed).toEqual([2]);
  expect(branch(mature,"2:0").removed).toEqual([]);
 });
 it("annule une séquence entière, la rétablit puis bifurque",()=>{
  const h=createHistory(),base=four(),thin=h.record(base,defoliate(base,"0@2"));
  const cut=h.record(thin,section(thin,"0",0)),grown=h.record(cut,advance(cut));
  const bent=h.record(grown,orient(grown,"0",.2));
  expect(h.undo({...bent,stage:1})).toEqual(grown);
  expect(h.undo(grown)).toEqual(cut);
  expect(h.undo(cut)).toEqual(thin);
  expect(h.undo(thin)).toEqual(base);
  expect(h.canUndo).toBe(false);
  expect(h.redo(base)).toEqual(thin);
  expect(h.redo(thin)).toEqual(cut);
  expect(h.redo(cut)).toEqual(grown);
  expect(h.redo(grown)).toEqual(bent);
  h.undo(bent);
  h.record(grown,section(grown,"0",1));
  expect(h.canRedo).toBe(true);
  h.record(grown,orient(grown,"0",-.4));
  expect(h.canRedo).toBe(false);
  h.clear();
  expect(h.canUndo).toBe(false);
 });
 it("reprend la v1, signale les incohérences sans confondre les âges plafonnés",()=>{
  const a=grow(section(four(),"0",1),4);
  const b=grow(section(a,"0:0",1),7);
  expect(reload(b)).toEqual(b);
  const legacy=reload({stage:3,cuts:b.cuts,angles:{}});
  expect(legacy.cuts).toEqual(b.cuts);
  expect(branch(legacy,"0:0").progress).toBe(4);
  expect(branch(legacy,"0:0:1").progress).toBe(7);
  expect(legacy.blooms).toEqual({});
  expect(legacy.flowering).toBe(false);
  let count=0;
  const invalid=()=>{count++;};
  recover(null,invalid);
  for(const s of [
   {...b,cuts:{...b.cuts,...a.cuts}},
   {...b,removed:["0:0@1","0:0@1"]},
   {...a,removed:["0:1:0@2"]},
   {...b,removed:["0@4"]},
  ])expect(recover(JSON.stringify({version:1,...s}),invalid)).toEqual(initialStudy());
  expect(count).toBe(4);
 });
 it("borne le journal et les ramifications sans rendre le dernier état illisible",()=>{
  const h=createHistory();
  let s=four();
  for(let i=1;i<=35;i++)s=h.record(s,orient(s,"0",i/100));
  while(h.canUndo)s=h.undo(s);
  expect(s.angles["0"]).toBe(.03);
  // Fill a wide tree directly to avoid building every intermediate drawing.
  const queue=["0","1","2","3"];
  for(let i=0;i<maxCuts;i++){
   const k=queue[i];
   s.cuts[k]={level:0,readings:7,...(i>=4?{frozen:7}:{})};
   queue.push(k+":0",k+":1");
  }
  const restored=reload(s);
  expect(branches(restored)).toHaveLength(4+2*maxCuts);
  expect(section(restored,queue[maxCuts],0)).toBe(restored);
  s.cuts[queue[maxCuts]]={level:1,readings:0,frozen:7};
  expect(reload(s)).toEqual(initialStudy());
 });
});

describe("éclairage et floraison de la maquette",()=>{
 const tip=(s:Study,key:string)=>exposure(s).tips.find(t=>t.key===key)!;
 it("laisse passer les relevés sans faire pousser les départs au noir",()=>{
  const dark=grow(illuminate(section(four(),"0",1),"off"),8);
  expect(dark.cuts["0"].readings).toBe(7);
  expect(exposure(dark).capture).toBe(0);
  expect(branches(reload(dark))).toHaveLength(4);
  expect(tip(dark,"0:1").progress).toBe(0);
  expect(advance(dark)).toBe(dark);
  const lit=illuminate(reload(dark),"center");
  expect(branches(lit)).toEqual(branches(dark));
  expect(branch(advance(lit),"0:1").progress).toBeGreaterThan(0);
 });
 it("éclaire un départ sous une feuille retirée sans rallonger le passé",()=>{
  const shade=grow(section(four(),"0",1),2);
  const lit=defoliate(shade,"0@3");
  expect(tip(shade,"0:1").light).toBeLessThan(.5);
  expect(tip(lit,"0:1").light).toBe(1);
  expect(branch(shade,"0:1").tip).toEqual(branch(lit,"0:1").tip);
  const next=advance(lit);
  expect(branch(next,"0:1").scale).toBeGreaterThan(branch(advance(shade),"0:1").scale);
  expect(branch(next,"0:1").progress).toBeGreaterThan(branch(next,"0:0").progress);
  expect(grow(reload(next),5)).toEqual(grow(next,5));
 });
 it("réserve les fleurs à la phase choisie et module leur progression selon le palissage",()=>{
  const s=orient(four(),"1",-1);
  expect(tip(s,"1").light).toBeLessThan(tip(s,"2").light);
  expect(grow(s,9).blooms).toEqual({});
  const active=advance(flower(s,true));
  expect(active.blooms["1"]).toBeGreaterThan(0);
  expect(active.blooms["1"]).toBeLessThan(active.blooms["2"]);
  expect(grow(flower(active,false),4).blooms).toEqual(active.blooms);
  expect(grow(illuminate(active,"off"),4).blooms).toEqual(active.blooms);
  expect(grow(active,20).blooms["1"]).toBe(1);
  const cut=section(active,"2",0);
  expect(cut.blooms["2"]).toBeUndefined();
  expect(advance(cut).blooms["2:0"]).toBeUndefined();
  expect(reload(cut)).toEqual(cut);
 });
 it("déplace réellement l’ombre d’une feuille quand le faisceau change de direction",()=>{
  const pose=grow(section(four(),"3",1),3);
  const left=illuminate(pose,"left"),right=illuminate(pose,"right");
  const a=tip(left,"3:1"),b=tip(right,"3:1");
  expect(a.p).toEqual(b.p);
  expect(exposure(left).leaves.map(l=>l.surface)).toEqual(exposure(right).leaves.map(l=>l.surface));
  // direct counts unobstructed rays, independently of the lamp's falloff.
  expect(a.field).toBeGreaterThan(0);
  expect(a.direct).toBeLessThan(.5);
  expect(b.direct).toBe(1);
  const cleared=tip(defoliate(left,"3@2"),"3:1");
  expect(cleared.field).toBe(a.field);
  expect(cleared.direct).toBeGreaterThan(a.direct);
  expect(tip(defoliate(right,"3@2"),"3:1").direct).toBe(b.direct);
 });
 it("inverse le côté privilégié et rétablit la lumière sans réécrire les fleurs",()=>{
  const h=createHistory(),s=flower(four(),true);
  const left=h.record(s,illuminate(s,"left")),right=h.record(left,illuminate(left,"right"));
  expect(advance(left).blooms["0"]).toBeGreaterThan(advance(right).blooms["0"]);
  expect(advance(right).blooms["3"]).toBeGreaterThan(advance(left).blooms["3"]);
  expect(h.undo(right)).toEqual(left);
  expect(h.redo(left)).toEqual(right);
  expect(reload(advance(right))).toEqual(advance(right));
 });
 it("réduit puis arrête la progression sans surface de captation",()=>{
  const s=flower(four(),true);
  const thin=exposure(s).leaves.reduce((a,l)=>l.id==="base@2"?a:defoliate(a,l.id),s);
  const bare=defoliate(thin,"base@2");
  expect(exposure(thin).capture).toBeLessThan(exposure(s).capture);
  expect(advance(thin).blooms["0"]).toBeLessThan(advance(s).blooms["0"]);
  expect(exposure(bare).capture).toBe(0);
  expect(advance(bare)).toBe(bare);
  expect(branches(grow(section(bare,"1",0),10))).toHaveLength(4);
 });
 it("partage la même captation entre 12 ou 20 pointes au lieu de multiplier la dépense",()=>{
  function canopy(n:number){
   const s=flower(four(),true),queue=["0","1","2","3"];
   for(let i=0;i<n;i++){
    const k=queue[i];
    s.cuts[k]={level:0,readings:7,...(i>=4?{frozen:7}:{})};
    queue.push(k+":0",k+":1");
   }
   s.removed=exposure(s).leaves.filter(l=>l.id!=="base@2").map(l=>l.id);
   return reload(s);
  }
  const sparse=canopy(8),dense=canopy(16);
  const a=exposure(sparse),b=exposure(dense);
  expect([a.demand,b.demand]).toEqual([12,20]);
  expect(a.capture).toBeGreaterThan(0);
  expect(a.capture).toEqual(b.capture);
  expect(b.factor).toBeLessThan(a.factor);
  for(const s of [sparse,dense]){
   const cost=Object.values(advance(s).blooms).reduce((sum,v)=>sum+4*v,0);
   expect(cost).toBeLessThanOrEqual(a.budget+1e-10);
  }
 });
 it("refuse lampes, âges et fleurs impossibles",()=>{
  const s=advance(section(four(),"0",0));
  for(const patch of [
   {lamp:"unknown"},{flowering:1},{progress:{"0:0":2}},{progress:{"3:1":0}},
   {blooms:{"0:1":.2}},{blooms:{"0":1}},{blooms:{"1":1.1}},
  ])expect(reload({...s,...patch})).toEqual(initialStudy());
 });
});
