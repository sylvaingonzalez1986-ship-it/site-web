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
 it("garde un corps adulte visible dans une galerie courte, même à l’arrêt",()=>{
  // Stub Canvas operations, not the renderer or its hit targets. No pixels here.
  const noop=()=>{};
  const ctx=new Proxy({}, {get:(target,key)=>Reflect.get(target,key)??(
   key==="createImageData"?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
   String(key).includes("Gradient")?()=>({addColorStop:noop}):noop)}) as CanvasRenderingContext2D;
  vi.stubGlobal("document",{createElement:()=>({getContext:()=>ctx})});
  try{
   const renderer=createKqEcosystemRenderer();
   const id="epigeic:1";
   const tunnel={id:"A",guild:"epigeic" as const,actorId:1,inherited:false,x1:.57,x2:.50,y1:.18,y2:.15,open:.7,progress:1};
   function span(age:number,t:number){
    const scene:KqEcosystemScene={seed:314,activity:.64,worms:1,woodlice:0,springtails:0,
     actorIds:{worms:[id]},actorLayers:{[id]:0},actorTunnels:{[id]:tunnel},gallerySegments:[tunnel],
     actorScale:{[id]:kqBedFaunaSize("epigeic",age)}};
    const body=renderer.draw(ctx,scene,t,6).find(h=>h.id===id)!.body!;
    const head=body[0],tail=body[body.length-1];
    return Math.hypot(head.x-tail.x,head.y-tail.y);
   }
   for(const time of [0,1.5,30_000_000]){
    expect(span(23,time)).toBeGreaterThan(40);
    expect(span(0,time)).toBeLessThan(20);
   }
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
