import {describe,expect,it} from "vitest";
import {advance,baseLeaves,branches,createHistory,cutImpact,defoliate,exposure,flower,illuminate,initialStudy,maxCuts,orient,parts,recover,section,thin,thinImpact,sectionImpact,type Point,type Study} from "./kq-four-study";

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
   const pair=b.nodes.filter(n=>n.level===current.cut!.level);
   expect(pair[0].p).not.toEqual(pair[1].p);
   for(const node of pair){
    expect(branch(next,node.childKey).j).toEqual(node.p);
    expect(node.p).not.toEqual(current.tip);
   }
  }
  expect(branches({...reload({...next,stage:0}),stage:3})).toEqual(branches(next));
 });
 it("fige le nœud retaillé dès sa disponibilité sans bloquer sa voisine",()=>{
  const state=grow(section(four(),"1",0),5);
  const old=branch(state,"1:0"),cut=section(state,"1:0",0),after=grow(cut,5);
  expect(branch(after,"1:0").points).toEqual(old.points);
  expect(branch(after,"1:0:1").j).toEqual(old.nodes[1].p);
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
   state=reload(grow(state,7));
   for(const wing of [0,1]){
    expect(branch(state,key+":"+(2*(i%2)+wing)).j).toEqual(before.nodes[2*(i%2)+wing].p);
    expect(branch(state,key+":"+(2*(i%2)+wing)).ready).toBe(true);
   }
   key+=":"+(3*(i%2));
  }
  expect(new Set(branches(state).map(b=>b.key)).size).toBe(52);
 });
 it("pivote la descendance solidaire autour de la même attache",()=>{
  const state=grow(section(grow(section(four(),"0",0),9),"0:0",0),9);
  const bent=reload({...state,angles:{"0:0":.55}});
  const a=branch(state,"0:0:1"),b=branch(bent,"0:0:1");
  expect(branch(bent,"0:1")).toEqual(branch(state,"0:1"));
  expect(branch(bent,"0:0").j).toEqual(branch(state,"0:0").j);
  expect(b.j).toEqual(branch(bent,"0:0").nodes[1].p);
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
  expect(advance(thin).wound).toBeLessThan(thin.wound);
  expect(defoliate(thin,"1@3")).toBe(thin);
  expect(cutImpact(branch(thin,"1"),1)).toBe(1);
  expect(cutImpact(branch(thin,"1"),0)).toBe(3);
  const cut=section(thin,"1",1);
  expect(branch(cut,"1").severed).toEqual([2]);
  expect(defoliate(cut,"1@2")).toBe(cut);
  const next=reload(grow(defoliate(cut,"1@0"),10));
  expect(branch(next,"1").leaves.map(l=>l.id)).toEqual(["1@1"]);
  expect(branch(next,"1").removed).toEqual([0,3]);
  expect(branch(next,"1:2").leaves).toHaveLength(4);
  expect(branch(next,"1:3").leaves).toHaveLength(4);
  expect(branch(next,"0")).toEqual(branch(base,"0"));
 });
 it("refuse les gestes précoces et suit une feuille après deux rotations",()=>{
  const young=grow(section(four(),"2",0),3);
  expect(defoliate(young,"2:1@2")).toBe(young);
  expect(orient(young,"2:1",.4)).toBe(young);
  const ready=grow(young,3);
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
  const a=grow(section(four(),"0",0),10);
  const b=grow(section(a,"0:0",0),7);
  expect(reload(b)).toEqual(b);
  const legacyCuts={"0":{level:1,readings:7},"0:0":{level:1,readings:7,frozen:4}};
  const legacy=reload({stage:3,cuts:legacyCuts,angles:{}});
  expect(legacy.cuts).toEqual(legacyCuts);
  expect(branch(legacy,"0:0").progress).toBe(4);
  expect(branch(legacy,"0:0:1").progress).toBe(7);
  expect(legacy.blooms).toEqual({});
  expect(legacy.flowering).toBe(false);
  let count=0;
  const invalid=()=>{count++;};
  recover(null,invalid);
  for(const s of [
   {...b,cuts:{...b.cuts,"0":{...a.cuts["0"],readings:3}}},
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
  expect(dark.wake).toEqual({});
  expect(advance(dark)).toBe(dark);
  const lit=illuminate(reload(dark),"center");
  expect(branches(lit)).toEqual(branches(dark));
  expect(advance(lit).wake["0:3"]).toBeGreaterThan(0);
  expect(branch(grow(lit,6),"0:3").progress).toBeGreaterThan(0);
 });
 it("éclaire un départ sous une feuille retirée sans rallonger le passé",()=>{
  const shade=grow(section(four(),"2",0),6);
  const lit=defoliate(shade,"1@3");
  expect(tip(shade,"2:0").light).toBeLessThan(1);
  expect(tip(lit,"2:0").light).toBe(1);
  expect(branch(shade,"2:0").tip).toEqual(branch(lit,"2:0").tip);
  const next=advance(lit);
  expect(branch(next,"2:0").scale).toBeGreaterThan(branch(advance(shade),"2:0").scale);
  expect(grow(reload(next),5)).toEqual(grow(next,5));
 });
 it("réserve les fleurs à la phase choisie et module leur progression selon le palissage",()=>{
  const s=orient(four(),"1",-1);
  expect(tip(s,"1").light).toBeLessThan(tip(s,"2").light);
  expect(grow(s,9).blooms).toEqual({});
  const induced=advance(flower(s,true));
  expect(induced.induction["1"]).toBeLessThan(induced.induction["2"]);
  expect(induced.blooms).toEqual({});
  const active=grow(induced,4);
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
  const pose=grow(section(four(),"2",0),6);
  const left=illuminate(pose,"left"),right=illuminate(pose,"right");
  const a=tip(left,"2:0"),b=tip(right,"2:0");
  expect(a.p).toEqual(b.p);
  expect(exposure(left).leaves.map(l=>l.surface)).toEqual(exposure(right).leaves.map(l=>l.surface));
  // direct counts unobstructed rays, independently of the lamp's falloff.
  expect(a.field).toBeGreaterThan(0);
  expect(a.direct).toBeLessThan(.5);
  expect(b.direct).toBe(1);
  const cleared=tip(defoliate(left,"1@3"),"2:0");
  expect(cleared.field).toBe(a.field);
  expect(cleared.direct).toBeGreaterThan(a.direct);
  expect(tip(defoliate(right,"1@3"),"2:0").direct).toBe(b.direct);
 });
 it("inverse le côté privilégié et rétablit la lumière sans réécrire les fleurs",()=>{
  const h=createHistory(),s=flower(four(),true);
  const left=h.record(s,illuminate(s,"left")),right=h.record(left,illuminate(left,"right"));
  expect(advance(left).induction["0"]).toBeGreaterThan(advance(right).induction["0"]);
  expect(advance(right).induction["3"]).toBeGreaterThan(advance(left).induction["3"]);
  expect(h.undo(right)).toEqual(left);
  expect(h.redo(left)).toEqual(right);
  expect(reload(advance(right))).toEqual(advance(right));
 });
 it("réduit puis arrête la progression sans surface de captation",()=>{
  const s=flower(four(),true);
  const thin=exposure(s).leaves.reduce((a,l)=>l.id==="base@2"?a:defoliate(a,l.id),s);
  const bare=defoliate(thin,"base@2");
  expect(exposure(thin).capture).toBeLessThan(exposure(s).capture);
  expect(advance(thin).induction["0"]).toBeLessThan(advance(s).induction["0"]);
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
   const cost=Object.values(advance(s).induction).reduce((sum,v)=>sum+v,0);
   expect(cost).toBeLessThanOrEqual(a.budget+1e-10);
  }
 });
 it("refuse lampes, âges et fleurs impossibles",()=>{
  const s=advance(section(four(),"0",0));
  for(const patch of [
   {lamp:"unknown"},{flowering:1},{progress:{"0:0":2}},{progress:{"2:0":0}},
   {blooms:{"0:1":.2}},{blooms:{"0":1}},{blooms:{"1":1.1}},
  ])expect(reload({...s,...patch})).toEqual(initialStudy());
 });
});

describe("architecture partagée avec le bac",()=>{
 it("garde les axilles identifiées même après retrait du limbe",()=>{
  const base=four(),axis=branch(base,"0"),n=axis.nodes[0];
  expect(n.leafId).toBe("0@0");
  expect(exposure(base).nodes).toHaveLength(16);
  expect(axis.nodes.every(n=>n.status==="dormant")).toBe(true);
  const stripped=defoliate(base,n.leafId!);
  expect(branch(stripped,"0").nodes).toEqual(axis.nodes);
  expect(grow(stripped,15).wake).toEqual({});
  const cut=section(stripped,"0",0),awake=advance(cut);
  expect(branch(cut,"0").nodes).toEqual(axis.nodes.slice(0,2));
  expect(awake.wake[n.childKey]).toBeGreaterThan(0);
  expect(awake.wake[n.childKey]).toBeLessThan(1);
  expect(branches(awake)).toHaveLength(4);
  expect(branch(grow(awake,7),n.childKey).j).toEqual(n.p);
 });
 it("déploie progressivement les feuilles au lieu de créditer un rameau entier au réveil",()=>{
  const cut=section(four(),"0",0);
  const stages=[5,6,8].map(t=>branch(grow(cut,t),"0:0"));
  expect(stages.map(b=>b.leaves.length)).toEqual([0,2,4]);
  expect(stages[0].scale).toBeLessThan(stages[1].scale);
  expect(stages[1].scale).toBeLessThan(stages[2].scale);
  expect(stages[0].weak).toBe(true);
  expect(branch(grow(cut,35),"0:0").weak).toBe(false);
 });
 it("réveille sous flexion sans coupe, conserve la pousse redressée et en limite la descendance",()=>{
  const s=four();
  expect(grow(orient(s,"1",.2),16).wake).toEqual({});
  const bent=orient(s,"1",-1);
  expect(bent.wake).toEqual({});
  expect(grow(illuminate(bent,"off"),8).wake).toEqual({});
  expect(advance(bent,0).wake).toEqual({});
  const opened=grow(bent,12),released=orient(opened,"1",0);
  expect(opened.cuts).toEqual({});
  expect(branch(released,"1:2").j).toEqual(branch(s,"1").nodes[2].p);
  expect(branch(released,"1:2").progress).toEqual(branch(opened,"1:2").progress);
  expect(branches(grow(bent,60))).toHaveLength(6);
  expect(reload(released)).toEqual(released);
 });
 it("distingue la coupe au-dessus des départs et la coupe emportant tout le sous-arbre",()=>{
  const bent=grow(orient(four(),"2",-1),12);
  const state=grow(section(bent,"2:2",0),10);
  expect(sectionImpact(state,"2",0).branches).toBe(4);
  expect(sectionImpact(state,"2",1).branches).toBe(0);
  const high=section(state,"2",1),low=section(state,"2",0);
  expect(branch(high,"2:2:0")).toEqual(branch(state,"2:2:0"));
  expect(branches(low)).toHaveLength(4);
  expect(low.wake).toEqual({});
  expect(low.progress).toEqual({});
  expect(Object.keys(low.cuts)).toEqual(["2"]);
  expect(reload(low)).toEqual(low);
  expect(reload(high)).toEqual(high);
 });
 it("éclaircit tout un latéral sans le recréer au relevé suivant",()=>{
  const state=grow(section(grow(section(four(),"1",0),8),"1:1",1),10);
  const marked=orient(defoliate(state,"1:1@1"),"1:1",.5);
  const loss=thinImpact(marked,"1:1"),next=thin(marked,"1:1");
  expect(loss.branches).toBe(3);
  expect(loss.leaves).toBe(exposure(marked).leaves.length-exposure(next).leaves.length);
  expect(next.angles).toEqual({});
  expect(next.removed).toEqual([]);
  expect(thin(next,"1:1")).toBe(next);
  expect(thin(next,"1")).toBe(next);
  expect(branch(next,"1").nodes[1].status).toBe("removed");
  expect(branches(grow(reload(next),20)).map(b=>b.key)).toEqual(["0","1","2","3","1:0"]);
  expect(next.wound).toBeGreaterThan(marked.wound);
  expect(grow(next,6).wound).toBe(0);
 });
 it("ralentit puis ferme les nouveaux grands départs sans interrompre les fleurs axillaires",()=>{
  const start=flower(four(),true),mid=advance(start),late=grow(start,7);
  const flex=(s:Study)=>advance(orient(s,"1",1)).wake["1:2"];
  const cut=(s:Study)=>advance(section(s,"1",0)).wake["1:0"];
  expect(cut(start)).toBeGreaterThan(cut(mid));
  expect(cut(mid)).toBeGreaterThan(0);
  expect(flex(start)).toBeGreaterThan(0);
  expect(flex(mid)).toBeUndefined();
  expect(flex(late)).toBeUndefined();
  expect(flex(flower(grow(start,3),false))).toBeUndefined();
  expect(exposure(late).nodes.filter(n=>n.floret>0)).toHaveLength(8);
  expect(exposure(late).mass).toBe(4);
  const lateCut=section(late,"1",0);
  expect(exposure(lateCut).mass).toBeCloseTo(3);
  expect(grow(lateCut,12).wake).toEqual({});
  expect(reload(lateCut)).toEqual(lateCut);
  const high=section(late,"1",1);
  expect(exposure(high).mass).toBeCloseTo(3.2);
  expect(sectionImpact(late,"1",1).flowers).toBe(1);
  expect(sectionImpact(late,"1",0).flowers).toBe(3);
  expect(branch(high,"1").nodes.map(n=>n.floret)).toEqual([0,0,1,1]);
  expect(reload(high)).toEqual(high);
  const early=section(grow(start,3),"1",1);
  expect(advance(early).florets["1:2"].bloom).toBeGreaterThan(early.florets["1:2"].bloom);
  expect(advance(early).blooms["1"]).toBeUndefined();
 });
 it("conserve la qualité formée dans l’ombre et distingue homogénéité, qualité et masse",()=>{
  const s=flower(four(),true);
  const shadow=grow(illuminate(s,"left"),6);
  const center=illuminate(shadow,"center");
  const a=exposure(shadow),b=exposure(center);
  expect(a.quality).toBeGreaterThan(0);
  expect(a.quality).toBeLessThan(exposure(grow(s,6)).quality);
  expect(a.uniformity).toBeLessThan(1);
  expect([a.mass,a.quality,a.uniformity]).toEqual([b.mass,b.quality,b.uniformity]);
  expect(reload(center)).toEqual(center);
 });
 it("impute chaque étape au même budget sans crédit à la reprise",()=>{
  const sum=(m:Record<string,number>)=>Object.values(m).reduce((a,v)=>a+v,0);
  const work=(s:Study)=>sum(s.wake)+sum(s.progress)+sum(s.induction)+4*sum(s.blooms)
   +.1*Object.values(s.florets).reduce((a,t)=>a+t.induction+4*t.bloom,0);
  let s=section(orient(four(),"0",1),"2",0);
  for(let i=0;i<35;i++){
   if(i===14)s=flower(s,true);
   const v=i%5===0?.35:1,view=exposure(s,v),after=advance(s,v);
   expect(work(after)-work(s)).toBeCloseTo(view.spent,10);
   expect(view.spent).toBeLessThanOrEqual(view.budget+1e-10);
   expect(reload(after)).toEqual(after);
   s=after;
  }
  expect(sum(s.wake)).toBeGreaterThan(0);
  expect(sum(s.induction)).toBeGreaterThan(0);
  expect(sum(s.blooms)).toBeGreaterThan(0);
 });
 it("rejette les nouvelles références orphelines et les incohérences de développement",()=>{
  const s=grow(section(four(),"0",0),8);
  for(const patch of [
   {ages:{}},{wake:{"0:0":.1,"0:1":1}},{wound:-1},{transition:1.2},
   {thinned:["0:0"]},{fill:{"0:0":.5}},{induction:{"0:0":.2}},{ages:{"0:0":7,"0:1":7,"3:3":1}},
  ])expect(reload({...s,...patch})).toEqual(initialStudy());
 });
});

describe("continuité des sauvegardes et mesures florales",()=>{
 it("reprend une ancienne paire haute puis en conserve la reprise après une nouvelle coupe",()=>{
  const legacy=reload({stage:3,cuts:{"0":{level:1,readings:6}},angles:{"0:1":.4},
    removed:["0:0@3"],progress:{"0:0":4.75,"0:1":5.5},blooms:{"1":.75}});
  expect(branch(legacy,"0:0").j).toEqual(branch(legacy,"0").nodes[2].p);
  expect(branch(legacy,"0:1").angle).not.toBe(0);
  expect(branch(legacy,"1").induction).toBe(1);
  expect(legacy.transition).toBe(.875);
  expect(exposure(legacy).mass).toBeCloseTo(.75);
  const extended=grow(section(legacy,"0:0",1),9);
  expect(branch(extended,"0:0:2").progress).toBeGreaterThan(0);
  expect(reload(extended)).toEqual(extended);
 });
 it("pondère la masse par la dimension des axes sans pénaliser deux fois les fleurs jeunes",()=>{
  const first=exposure(grow(flower(four(),true),2));
  expect(first.mass).toBeCloseTo(.8);
  expect(first.quality).toBe(1);
  const family=section(grow(section(four(),"1",0),12),"1:1",0);
  const read=exposure(grow(flower(grow(family,30),true),30));
  const child=read.tips.find(t=>t.key==="1:0")!,grandchild=read.tips.find(t=>t.key==="1:1:0")!;
  expect(child.bloom).toBe(1);
  expect(grandchild.bloom).toBe(1);
  expect(grandchild.scale).toBeLessThan(child.scale);
  expect(read.mass).toBeCloseTo(3+.54+2*.54*.86);
 });
});
