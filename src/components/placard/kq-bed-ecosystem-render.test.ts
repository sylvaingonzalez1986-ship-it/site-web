import {kqBedFaunaSize} from "@/lib/kq-bed-fauna-visual";
import {describe,expect,it,vi} from "vitest";
import {createKqEcosystemRenderer,type KqEcosystemScene,kqBedActorDrawingIndex,kqBedLayerAt,kqBedWormSample} from "./kq-bed-ecosystem-render";

describe("Identités et couches de la coupe Canvas",()=>{
 const groups=["epigeic","endogeic","anecic"];
 const full=groups.flatMap(g=>Array.from({length:6},(_,i)=>g+":"+(i+1)));
 it("répartit les six places entre les groupes, sans modifier la population",()=>{
  const ids=Object.freeze([...full]);
  const sample=kqBedWormSample(ids);
  expect(sample).toEqual(["epigeic:1","endogeic:1","anecic:1","epigeic:2","endogeic:2","anecic:2"]);
  expect(kqBedWormSample(ids,"anecic:6")).toEqual([...sample.slice(0,5),"anecic:6"]);
  expect(kqBedWormSample(ids,"anecic:42")).toEqual(sample);
  expect(kqBedWormSample(ids,"springtails:3")).toEqual(sample);
  expect(ids).toEqual(full);
 });
 it("retrouve le septième ver au premier renouvellement et ne ressuscite aucun disparu",()=>{
  const seven=full.filter(id=>id.endsWith(":1")||id.endsWith(":2")||id==="epigeic:3");
  for(const id of seven){
   const sample=kqBedWormSample(seven,id);
   expect(new Set(sample).size).toBe(6);
   expect(sample).toContain(id);
  }
  expect(kqBedWormSample([],"anecic:2")).toEqual([]);
  expect(kqBedWormSample(["endogeic:4"],"anecic:2")).toEqual(["endogeic:4"]);
 });
 it("ancre l’identité indépendamment du rang ou du choix d’un autre habitant",()=>{
  for(const id of ["endogeic:32","woodlice:8","springtails:19"]){
   expect(kqBedActorDrawingIndex(id,0)).toBe(kqBedActorDrawingIndex(id,5));
  }
 });
 it("garde le même groupe d’auxiliaires sélectionnable en présence d’une ancienne trace",()=>{
  const noop=()=>{};
  const ctx=new Proxy({}, {get:(target,key)=>Reflect.get(target,key)??(
   key==="createImageData"?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
   String(key).includes("Gradient")?()=>({addColorStop:noop}):noop)}) as CanvasRenderingContext2D;
  vi.stubGlobal("document",{createElement:()=>({getContext:()=>ctx})});
  try{
   const renderer=createKqEcosystemRenderer();
   const release={id:"mites",code:"CARE-STRATIOLAELAPS",site:"soil",visible:true,day:0,dueDay:3,elapsedDays:3,effect:"effective",
    population:{initial:250,total:125,adults:125,young:0,births:0,deaths:125,removed:0}} as const;
   const legacy={...release,residue:{site:"soil",kind:"droppings",day:3,events:1}};
   const scene={seed:314,activity:.64,worms:0,woodlice:0,springtails:0};
   const draw=(p:typeof release)=>renderer.draw(ctx,{...scene,pbi:[p]},30,9,p.id).find(h=>h.id===p.id);
   const hit=draw(legacy);
   expect(hit?.kind).toBe("pbi");
   expect(hit?.sample?.length).toBeGreaterThan(1);
   expect(hit).not.toHaveProperty("trace");
   expect(hit).toEqual(draw(release));
   renderer.dispose();
  }finally{vi.unstubAllGlobals();}
 });
 it("fait suivre deux tronçons réels sans déborder, y compris au joint et à sec",()=>{
  const noop=()=>{};
  const ctx=new Proxy({}, {get:(target,key)=>Reflect.get(target,key)??(
   key==="createImageData"?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
   String(key).includes("Gradient")?()=>({addColorStop:noop}):noop)}) as CanvasRenderingContext2D;
  vi.stubGlobal("document",{createElement:()=>({getContext:()=>ctx})});
  try{
   const renderer=createKqEcosystemRenderer(),id="epigeic:1";
   const a={id:"A",guild:"epigeic" as const,actorId:1,inherited:false,x1:.25,x2:.32,y1:.10,y2:.10,open:1,progress:1};
   const b={...a,id:"B",x1:a.x2,x2:.38,y1:a.y2,y2:.16};
   const c={...b,id:"C",x1:b.x2,x2:.44,y1:b.y2,y2:.2};
   const scene:KqEcosystemScene={seed:314,activity:1,worms:1,woodlice:0,springtails:0,
    actorIds:{worms:[id]},actorLayers:{[id]:0},gallerySegments:[a,b],actorScale:{[id]:kqBedFaunaSize("epigeic",23)}};
   const head= (state:KqEcosystemScene,time:number,live=false)=>renderer.draw(ctx,state,time,6,id,undefined,live).find(h=>h.id===id)!;
   const frames=Array.from({length:241},(_,i)=>head(scene,i/8));
   expect(Math.min(...frames.map(q=>q.mouth!.x))).toBeLessThan(305);
   expect(Math.max(...frames.map(q=>q.mouth!.x))).toBeGreaterThan(350);
   for(const hit of frames){
    for(const point of hit.body!){
     expect(point.x).toBeGreaterThanOrEqual(250-1e-6);
     expect(point.x).toBeLessThanOrEqual(380+1e-6);
     const expected=164.5+Math.max(0,point.x-320)*.395;
     expect(point.y).toBeCloseTo(expected,6);
    }
    const body=hit.body!;
    if(body[0].x>320&&body.at(-1)!.x<320)expect(body.some(p=>Math.abs(p.x-320)<1e-6)).toBe(true);
   }
   const short={...scene,gallerySegments:[{...a,open:1/3,progress:1/3},b]};
   for(let i=0;i<241;i++)for(const p of head(short,i/8).body!)
    expect(p.x).toBeLessThanOrEqual(250+70/3+1e-6);
   const dry={...scene,actorWater:{[id]:29}};
   expect(head(dry,1).body).toEqual(head(dry,29).body);
   expect(head(dry,29).action).toMatch(/arrêt/);
   head(scene,40,true);
   const newSample={...scene,gallerySegments:[a,b,c]};
   expect(head(newSample,40.1,true).mouth!.x).toBeCloseTo(380);
   const midway=head(newSample,41.25,true);
   expect(midway.mouth!.x).toBeGreaterThan(400);
   const tip=renderer.draw(ctx,newSample,41.25,6,id,undefined,true).find(h=>h.id==="gallery:C")!;
   expect(tip.x).toBeLessThan(midway.mouth!.x);
   expect(head({...newSample,gallerySegments:[{...a},{...b},{...c}]},41.25,true).mouth).toEqual(midway.mouth);
   expect(head(newSample,43,true).action).not.toMatch(/nouveau/);
   head(scene,50,false);
   head(scene,51,true);
   const archive={...scene,gallerySegments:[a,b,{...c,inherited:true}]};
   expect(head(archive,52,true).action).not.toMatch(/nouveau/);
   head(scene,60,false);
   expect(head(newSample,61,false).action).not.toMatch(/nouveau/);
   renderer.dispose();
  }finally{vi.unstubAllGlobals();}
 });
 it("ne déplace pas un survivant dans la vraie fonction de dessin à phase égale",()=>{
  // Stub Canvas operations, not the renderer or its hit targets. No pixels here.
  const noop=()=>{};
  const ctx=new Proxy({}, {get:(target,key)=>Reflect.get(target,key)??(
   key==="createImageData"?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
   String(key).includes("Gradient")?()=>({addColorStop:noop}):noop)}) as CanvasRenderingContext2D;
  vi.stubGlobal("document",{createElement:()=>({getContext:()=>ctx})});
  try{
   const renderer=createKqEcosystemRenderer();
   const single={worms:["epigeic:2"],woodlice:["woodlice:2"],springtails:["springtails:2"]};
   const pair={worms:["epigeic:1",...single.worms],woodlice:["woodlice:1",...single.woodlice],springtails:["springtails:1",...single.springtails]};
   const scene:KqEcosystemScene={seed:314,activity:.64,worms:2,woodlice:2,springtails:2,actorIds:pair};
   const at=30_000_000;
   const before=renderer.draw(ctx,scene,at).filter(hit=>hit.id.endsWith(":2"));
   const after=renderer.draw(ctx,{...scene,worms:1,woodlice:1,springtails:1,actorIds:single},at);
   expect(after).toEqual(before);
   const recovering=renderer.draw(ctx,{...scene,actorMotion:{"epigeic:2":.99}},at);
   expect(Math.abs(recovering.find(h=>h.id==="epigeic:2")!.y-before[0].y)).toBeLessThan(3);
   renderer.dispose();
  }finally{vi.unstubAllGlobals();}
 });
 it("dessine les nouveaux au point choisi sans déplacer les anciens ni imiter une galerie",()=>{
  const noop=()=>{};
  const ctx=new Proxy({}, {get:(target,key)=>Reflect.get(target,key)??(
   key==="createImageData"?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
   String(key).includes("Gradient")?()=>({addColorStop:noop}):noop)}) as CanvasRenderingContext2D;
  vi.stubGlobal("document",{createElement:()=>({getContext:()=>ctx})});
  try{
   const renderer=createKqEcosystemRenderer(),at=30_000_000;
   const ids={worms:["epigeic:1"],woodlice:["woodlice:1"],springtails:["springtails:1"]};
   const left={x:215,y:165,layer:0,seconds:at-100},right={x:815,y:275,layer:1,seconds:at};
   const scene:KqEcosystemScene={seed:314,activity:.64,worms:1,woodlice:1,springtails:1,actorIds:ids,
    actorOrigins:{"epigeic:1":left,"woodlice:1":left,"springtails:1":left},gallerySegments:[]};
   const originals=renderer.draw(ctx,scene,at);
   const expanded:KqEcosystemScene={...scene,worms:2,woodlice:2,springtails:2,
    actorIds:{worms:[...ids.worms,"epigeic:3"],woodlice:[...ids.woodlice,"woodlice:3"],springtails:[...ids.springtails,"springtails:3"]},
    actorOrigins:{...scene.actorOrigins,"epigeic:3":right,"woodlice:3":right,"springtails:3":right},
    actorScale:{"epigeic:3":.37,"woodlice:3":.42,"springtails:3":.52}};
   const after=renderer.draw(ctx,expanded,at);
   expect(after.filter(h=>h.id.endsWith(":1"))).toEqual(originals);
   const placed=after.filter(h=>h.id.endsWith(":3"));
   expect(placed).toHaveLength(3);
   for(const hit of placed)expect(hit).toMatchObject({x:815,y:275});
   expect(after.some(h=>h.kind==="gallery")).toBe(false);
   const later=renderer.draw(ctx,expanded,at+9);
   expect(later.filter(h=>h.id.endsWith(":3")).every(h=>h.x!==815||h.y!==275)).toBe(true);
   renderer.dispose();
  }finally{vi.unstubAllGlobals();}
 });
 it("réutilise les frontières du geste sur les trois niveaux",()=>{
  expect([124,125,256,257,388,389,519,520].map(kqBedLayerAt)).toEqual([0,0,0,1,1,2,2,2]);
 });
});
