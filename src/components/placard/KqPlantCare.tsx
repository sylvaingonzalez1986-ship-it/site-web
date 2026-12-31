"use client";

import NextImage from "next/image";
import {ChevronDown} from "lucide-react";
import {KqGestureArt} from "./KqGestureArt";
import {useCallback,useEffect,useId,useMemo,useRef,useState} from "react";
import {getKqPlantView,type KqPlantCare as Care,type KqPlantCommand} from "@/lib/kq-plant-care";
import {kqPlantEnvironment} from "@/lib/kq-plant-environment";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import atlas from "../../../scripts/fixtures/kq-four-study/atlas.png";
import {branches,baseLeaves,canSection,defoliate,orient,section,sectionImpact,thin,thinImpact,exposure,type Point} from "./kq-four-study";
import {natural,leader,openBase,crown,mainTips} from "./kq-plant-habit";
import {createPlantArt,branchCode} from "./kq-plant-art";
import {losesLastLeaf,loss,summary,indicators,tipRows,nodeRows,units,percent} from "./kq-plant-presentation";
import type {KqEcosystemScene} from "./kq-bed-ecosystem-render";
import type {KqLeafPattern} from "@/lib/kq-bed-leaf-pattern";
import {loadFlowerArt} from "./kq-plant-spikes";
import {drawPlantMarkers,plantLightSites,shadeSources,lightChanges,type LightMarkerHit} from "./kq-plant-markers";
import {kqBotanicalPerches} from "./kq-bed-botanical-sprite";
import css from "./KqPlantCare.module.css";

// The two views share the single immutable texture atlas, including pending
// decodes. Only the open cutaway of an eligible crop requests this bitmap.
type PlantArt=ReturnType<typeof createPlantArt>;
let cached:Promise<PlantArt>|undefined;
// Do not decode four pre-cut sprites for an uncut procedural plant.
let liveArt:Promise<PlantArt>|undefined;
function loadArt(live:boolean){
 if(live)return liveArt??=loadFlowerArt().then(images=>createPlantArt(undefined,images))
   .catch(error=>{liveArt=undefined;throw error;});
 if(!cached){
  cached=new Promise<PlantArt>((resolve,reject)=>{
   const source=new Image();
   const flowers=loadFlowerArt();
   const finish=()=>{clearTimeout(timer);source.onload=null;source.onerror=null;};
   const timer=setTimeout(()=>{finish();reject(Error("Texture de la plante indisponible."));},10000);
   source.onload=()=>{
    finish();resolve(flowers.then(images=>createPlantArt(source,images)));
   };
   source.onerror=()=>{finish();reject(Error("Texture de la plante indisponible."));};
   source.src=typeof atlas==="string"?atlas:atlas.src;
  }).catch(error=>{cached=undefined;throw error;});
 }
 return cached;
}

type Snapshot={cycle:KqCultureCycle;stageIndex:number;zoneId:string;plantCare:Care|null;serverNow:string;generation?:string;powerOutage?:boolean};
type Tool=KqPlantCommand["kind"];
const tools={orient:"Palisser",section:"Tailler",defoliate:"Effeuiller",thin:"Gourmands"};
const toolArt:Record<Tool,string>={
 orient:"botte-015-palissage-doux-v1",
 section:"botte-028-taille-apicale-v1",
 defoliate:"botte-029-effeuillage-mesure-v1",
 thin:"botte-036-secateur-propre-v2",
};
const targetHint:Record<Tool,string>={
 orient:"Touche une tige à incliner.",
 section:"Touche la tige à tailler.",
 defoliate:"Touche une feuille basse.",
 thin:"Touche le rameau à retirer.",
};
function savedGesture(command:KqPlantCommand) {
 if(command.kind==="section")return command.level?"Coupe haute":"Coupe basse";
 return {orient:"Palissage",defoliate:"Effeuillage",thin:"Retrait d’un rameau"}[command.kind];
}
type Target={id:string;label:string;p:Point};
const plantUrl=(runId:string)=>"/api/arena/placard/runs/"+encodeURIComponent(runId)+"/plant";
async function readPlant(runId:string,zoneId:string,signal?:AbortSignal):Promise<Snapshot>{
 const response=await fetch(plantUrl(runId),{cache:"no-store",signal});
 const data=await response.json();
 if(!response.ok||data?.zoneId!==zoneId||!data.cycle?.events?.[4]||!data.cycle.events[1]||
   data.plantCare&&data.plantCare.zoneId!==zoneId||!Number.isFinite(Date.parse(data.serverNow)))throw Error(data?.error||"Relevé de la plante indisponible.");
 return data;
}

// Keep live canopy separate from local observation receipts. The GET started
// by the cutaway may finish after a POST, so never regress revision or clock.
export function usePlantCanopy(runId:string|undefined,zoneId:string,active:boolean,pattern:KqLeafPattern,observedAt?:number){
 const source=runId&&zoneId+":"+runId;
 const [saved,setSaved]=useState<{source:string;data:Snapshot}>();
 const [drawing,setDrawing]=useState<{source:string;trained:KqEcosystemScene["trained"]}>();
 const [failure,setFailure]=useState<{source:string;kind:"read"|"draw"}>();
 const [attempt,setAttempt]=useState(0);
 const lastDraw=useRef<string|undefined>(undefined);
 const retry=()=>{setFailure(undefined);setAttempt(n=>n+1);};
 const onSaved=useCallback((data:Snapshot)=>{
  if(!source||data.zoneId!==zoneId)return;
  setSaved(old=>{
   if(old?.source===source){
    const previous=old.data.plantCare?.revision??0,next=data.plantCare?.revision??0;
    if(previous>next||previous===next&&Date.parse(old.data.serverNow)>=Date.parse(data.serverNow))return old;
   }
   return {source,data};
  });
 },[source,zoneId]);
 const minute=observedAt?Math.floor(observedAt/60000):0;
 useEffect(()=>{
  if(!runId||!active||!source)return;
  const abort=new AbortController();
  let disposed=false;
  // Settling an offline culture may take longer than a simple stock read.
  const timer=setTimeout(()=>abort.abort(),18000);
  void readPlant(runId,zoneId,abort.signal).then(data=>{
   if(!disposed){onSaved(data);setFailure(old=>old?.source===source&&old.kind==="read"?undefined:old);}
  }).catch(()=>{
   if(!disposed)setFailure({source,kind:"read"});
  }).finally(()=>clearTimeout(timer));
  return ()=>{disposed=true;clearTimeout(timer);abort.abort();};
 },[runId,zoneId,active,onSaved,minute,source,attempt]);
 // The cycle object can be refreshed without changing its visual deficiencies.
 // Do not restart an in-flight art load for an identical paint pattern.
 const {n,p,k,mg,nutritionLoss,late}=pattern;
 const look=useMemo(()=>({n,p,k,mg,nutritionLoss,late}),[n,p,k,mg,nutritionLoss,late]);
 useEffect(()=>{
  if(!source||!active||saved?.source!==source)return;
  const {cycle,serverNow,plantCare}=saved.data;
  const now=Date.parse(serverNow);
  if(!(now>=Date.parse(cycle.events[1].opensAt)))return;
  let stale=false;
  void (async()=>{
   const {study,tick,revision}=getKqPlantView(cycle,now,plantCare??undefined,saved.data.powerOutage);
   // Minute refreshes may return the same checkpoint and the same visual
   // state. Reuse its bitmap instead of allocating another large canvas.
   const signature=JSON.stringify([source,attempt,revision,tick,study,look]);
   if(lastDraw.current===signature)return;
   const live=natural(study);
   const art=await loadArt(live);
   if(stale)return;
   const list=branches(study);
   const points=list.flatMap(b=>[b.j,b.tip,b.extent,...b.leaves.flatMap(l=>l.pose?.mask??[l.p])]);
   const scale=Math.min(1.3,...points.flatMap(([x,y])=>[530/(Math.abs(x-360)+74),710/Math.max(1,579-y+74)]));
   const image=document.createElement("canvas");
   image.width=1080;image.height=720;
   const ctx=image.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Dessin de la plante indisponible.");
   const render=(painter:PlantArt,appearance:KqLeafPattern)=>{
    ctx.save();ctx.translate(540,720);ctx.scale(scale,scale);ctx.translate(-360,-579);
    try{painter.draw(ctx,study,list,"","",appearance);}finally{ctx.restore();}
   };
   // PBI landing lanes are detected from greens. Marks on the lamina
   // must not erase existing lanes or move animals to a different blade.
   const marked=look.n||look.p||look.k||look.mg||look.nutritionLoss;
   const draw=(painter:PlantArt)=>{
    render(painter,marked?{...look,n:0,p:0,k:0,mg:0,nutritionLoss:0}:look);
    let perches:NonNullable<KqEcosystemScene["trained"]>["perches"]=[];
    // Canvas readback can be refused (e.g. low memory). The plant itself
    // remains valid; do not invent landing lanes or discard its bitmap.
    try{perches=kqBotanicalPerches(ctx.getImageData(0,0,1080,720).data,1080,720);}catch{/* optional visual lanes */}
    if(marked){ctx.clearRect(0,0,1080,720);render(painter,look);}
    return perches;
   };
   let perches;
   try{perches=draw(art);}catch(error){
    if(!live)throw error;
    // Same topology, leaves and flowers, but without optional image sprites.
    // Never use the old generic plant as a substitute for a saved specimen.
    image.width=1080;image.height=720;
    perches=draw(createPlantArt(undefined));
   }
   if(stale)return;
   lastDraw.current=signature;
   setDrawing({source,trained:{image,perches,revision,tick}});
   setFailure(old=>old?.source===source&&old.kind==="draw"?undefined:old);
  })().catch(()=>{
   if(!stale)setFailure({source,kind:"draw"});
  });
  return ()=>{stale=true;};
 },[saved,source,active,look,attempt]);
 return {onSaved,retry,failed:source&&failure?.source===source?failure.kind:undefined,trained:source&&drawing?.source===source?drawing.trained:undefined};
}

export function KqPlantCare({runId,zoneId,disabled,onSaved,pattern,foliageLabel}:{foliageLabel:string|null;pattern:KqLeafPattern;runId:string;zoneId:string;disabled:boolean;onSaved:(s:Snapshot)=>void}){
 const ref=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [snapshot,setSnapshot]=useState<Snapshot>(),[message,setMessage]=useState("");
 const [needsReview,setNeedsReview]=useState(false),[review,setReview]=useState(0);
 const url=plantUrl(runId);
 const working=useRef(false);
 async function reload(after=""){
  const data=await readPlant(runId,zoneId);
  onSaved(data);
  setSnapshot(data);setMessage(after);setNeedsReview(false);
 }
 async function act(command?:KqPlantCommand,expectedTick?:number){
  if(working.current||command&&needsReview)return;
  working.current=true;setBusy(true);setMessage(command?"Enregistrement…":"Lecture du bac…");
  try{
   if(!command||!snapshot){await reload(needsReview?"Relevé relu. Consulte le dernier geste du bac.":"");setReview(n=>n+1);return;}
   const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    expectedZoneId:zoneId,expectedTick,expectedRevision:snapshot.plantCare?.revision??0,expectedStageIndex:snapshot.stageIndex,
    expectedGeneration:snapshot.generation??"beta-initial",command
   })});
   const data=await response.json();
   if(response.status===409){if(typeof data.error==="string"&&data.error.includes("génération")){setMessage(data.error);return true;}await reload("La culture a changé. Choisis à nouveau ton geste sur le dernier relevé.");return true;}
   if(!response.ok&&response.status<500){
    setMessage(typeof data?.error==="string"?data.error:"Geste refusé.");
    return;
   }
   if(!response.ok||data.plantCare?.zoneId!==zoneId)throw Error("Enregistrement non confirmé.");
   const updated={...snapshot,plantCare:data.plantCare,serverNow:data.serverNow,powerOutage:data.powerOutage??snapshot.powerOutage};
   onSaved(updated);setSnapshot(updated);
   setMessage(data.replayed?"Geste déjà enregistré.":"Geste enregistré.");
   return true;
  }catch(e){
   if(command||needsReview){
    setNeedsReview(true);setMessage("Enregistrement non confirmé. Vérifie le dernier geste avant de recommencer.");
   }else setMessage(e instanceof Error&&!(e instanceof TypeError)?e.message:"Relevé indisponible. Réessaie.");
  }
  finally{setBusy(false);working.current=false;}
 }
 return <>
  <button type="button" ref={trigger} data-plant-open data-sylvain-target="plant-open" disabled={disabled} onClick={()=>{
   setSnapshot(undefined);setOpen(true);ref.current?.showModal();void act();
  }}><KqGestureArt kind="taille" size={32}/>Conduire</button>
  <dialog ref={ref} className={css.sheet} aria-label="Conduite de la plante" data-loic-plant-zone={zoneId} onCancel={e=>{e.stopPropagation();if(busy)e.preventDefault();}}
   onClose={e=>{e.stopPropagation();setOpen(false);trigger.current?.focus();}}>
   <div className={css.head}>
    <div className={css.headRow}><h3>Conduire la plante</h3><button type="button" disabled={busy} onClick={()=>ref.current?.close()}>Fermer</button></div>
    <div className={css.gestureStatus}>
     <p role="status">{message}</p>
     {!needsReview&&snapshot?.plantCare?.last&&<p data-plant-last>Dernier geste · <strong>{savedGesture(snapshot.plantCare.last.command)}</strong> · relevé {snapshot.plantCare.last.tick}</p>}
     {needsReview&&<button type="button" data-plant-review disabled={busy} onClick={()=>void act()}>Vérifier le dernier geste</button>}
    </div>
   </div>
   {open&&snapshot&&Date.parse(snapshot.serverNow)<Date.parse(snapshot.cycle.events[1].opensAt)?<p>Avant la croissance. Les gestes s’ouvriront le {new Date(snapshot.cycle.events[1].opensAt).toLocaleString("fr-FR")}.</p>:open&&snapshot&&<Plant pattern={pattern} foliageLabel={foliageLabel} key={runId+":"+review} snapshot={snapshot} busy={busy||disabled||needsReview} send={act}/>}
   <div data-farm-guide-host/><div className={css.foot}><button type="button" disabled={busy||needsReview} onClick={()=>void act()}>Actualiser</button></div>
  </dialog>
 </>;
}

function Plant({snapshot,busy,send,pattern,foliageLabel}:{foliageLabel:string|null;pattern:KqLeafPattern;snapshot:Snapshot;busy:boolean;send:(c:KqPlantCommand,tick:number)=>Promise<true|undefined>}){
 const {study:s,revision,tick,canAct}=useMemo(()=>getKqPlantView(snapshot.cycle,Date.parse(snapshot.serverNow),snapshot.plantCare??undefined,snapshot.powerOutage),[snapshot]);
 const [tool,setTool]=useState<Tool>("orient"),[id,setId]=useState(""),[degree,setDegree]=useState(0);
 const [cutHeight,setCutHeight]=useState<0|1>(1);
 const [zoom,setZoom]=useState(false);
 const [map,setMap]=useState(false),[close,setClose]=useState<string[]>([]);
 const [allMarkers,setAllMarkers]=useState(false),[rayDetails,setRayDetails]=useState(false);
 const [lightClose,setLightClose]=useState<string[]>([]);
 const [lightId,setLightId]=useState("");
 const [art,setArt]=useState<ReturnType<typeof createPlantArt>>(),[failed,setFailed]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null),menu=useRef<HTMLSelectElement>(null);
 const lightChoice=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const dialog=canvas.current?.closest("dialog"), viewport=window.visualViewport;
  if(!dialog||!viewport)return;
  const sync=()=>{
   const zoomed=viewport.scale>1.01;
   if(!zoomed){delete dialog.dataset.plantVisualViewport;return;}
   dialog.style.setProperty("--plant-vp-width",viewport.width+"px");
   dialog.style.setProperty("--plant-vp-height",viewport.height+"px");
   dialog.style.setProperty("--plant-vp-left",viewport.offsetLeft+"px");
   dialog.style.setProperty("--plant-vp-top",viewport.offsetTop+"px");
   dialog.dataset.plantVisualViewport="";
  };
  sync();viewport.addEventListener("resize",sync);viewport.addEventListener("scroll",sync);
  return ()=>{viewport.removeEventListener("resize",sync);viewport.removeEventListener("scroll",sync);delete dialog.dataset.plantVisualViewport;};
 },[]);
 useEffect(()=>{
  if(lightClose.length>1)lightChoice.current?.focus({preventScroll:true});
 },[lightClose]);
 const camera=useRef([0,0,1]);
 const hitMarkers=useRef<LightMarkerHit[]>([]);
 const drag=useRef<{pointer:number; x:number; angle:number; moved:boolean} | null>(null);
 const suppressClick=useRef(false);
 const primaryTouch=useRef<number|null>(null);
 useEffect(()=>{
  const cancel=()=>{
   const d=drag.current;if(!d)return;
   drag.current=null;suppressClick.current=true;setDegree(d.angle);
   const el=canvas.current;
   if(el?.hasPointerCapture(d.pointer))el.releasePointerCapture(d.pointer);
  };
  const visibility=()=>{if(document.hidden)cancel();};
  window.addEventListener("blur",cancel);
  window.addEventListener("orientationchange",cancel);
  document.addEventListener("visibilitychange",visibility);
  return ()=>{window.removeEventListener("blur",cancel);window.removeEventListener("orientationchange",cancel);document.removeEventListener("visibilitychange",visibility);};
 },[]);
 const env=useMemo(()=>kqPlantEnvironment(snapshot.cycle,Date.parse(snapshot.serverNow)),[snapshot]);
 const before=useMemo(()=>exposure(s,env.vigor),[s,env.vigor]);
 const list=useMemo(()=>branches(s),[s]);
 const live=natural(s);
 // A shortcut belongs only to a surviving tip immediately below a cut.
 // IDs are exact. A lower section or a lateral cut has its own preview.
 const primary=live?mainTips(list):[];
 const apices=new Map<string,string>();
 let pendingShoots=false;
 if(live){
  if(!s.cuts[leader])apices.set(leader+":1","Taille apicale");
  for(const parent of list){
   if(!parent.cut)continue;
   for(const node of parent.nodes){
    if(node.level!==parent.cut.level||node.status==="removed")continue;
    const shoot=list.find(b=>b.key===node.childKey);
    if(shoot?.cut)continue;
    if(!shoot||!canSection(shoot,1)){
     if(!s.flowering&&s.lamp!=="off"&&env.vigor>0&&!node.floretInduction)pendingShoots=true;
     continue;
    }
    const rank=primary.indexOf(shoot);
    const label=parent.key===leader?(node.side===-1?"Retailler à gauche":"Retailler à droite"):
      rank>=0?"Retailler la pointe "+(rank+1):"Taille apicale · "+branchCode(shoot.key);
    apices.set(shoot.key+":1",label);
   }
  }
 }
 const apexSelected=tool==="section"&&apices.has(id);
 const axes=new Map(list.map(b=>[b.key,b]));
 const available=(height:0|1)=>list.some(b=>canSection(b,height));
 const height=available(cutHeight)?cutHeight:cutHeight===1?0:1;
 function stemLabel(k:string){
  const rank=primary.findIndex(b=>b.key===k);
  if(k===leader)return "Tige principale";
  if(rank>=0)return "Pointe "+(rank+1);
  if(k==="0")return "Latérale gauche du bas";
  if(k==="3")return "Latérale droite du bas";
  if(k==="1")return "Latérale gauche du haut";
  return "Rameau "+branchCode(k);
 }
 const sectionLabel=(k:string,i:number)=>live?stemLabel(k):branchCode(k)+(i?" · haute":" · basse");
 const leafOptions=[...baseLeaves(s).map(l=>({id:l.id,p:l.p,label:branchCode("base")+" · "+l.name,low:true})),
   ...list.filter(b=>b.ready).flatMap(b=>b.leaves.map(l=>({id:l.id,p:l.p,label:branchCode(b.key)+" · "+l.name,
     low:l.pose?l.pose.origin[1]>=crown[1]:l.index<2})))].sort((a,b)=>b.p[1]-a.p[1]);
 const options:Target[]=tool==="defoliate"?leafOptions.filter(o=>o.low):
  tool==="section"?list.flatMap(b=>b.points.flatMap((p,i)=>(!live||height===i)&&canSection(b,i)?[{id:b.key+":"+i,p,label:sectionLabel(b.key,i)}]:[])):
  list.filter(b=>tool==="thin"?b.key.includes(":"):b.ready).map(b=>({id:b.key,p:b.tip,label:live&&b.key===leader?"Tige principale":"Tige "+branchCode(b.key)+(b.weak?" · faible":"")}));
 const target=options.find(t=>t.id===id);
 const key=id.slice(0,-2),level=Number(id.at(-1)) as 0|1;
 const command:KqPlantCommand=tool==="orient"?{kind:tool,key:id,angle:degree*Math.PI/180}:tool==="defoliate"?{kind:tool,id}:tool==="thin"?{kind:tool,key:id}:{kind:tool,key,level};
 function changeHeight(h:0|1){
  const axis=axes.get(key);
  setCutHeight(h);setMap(false);
  pick(target&&axis&&canSection(axis,h)?key+":"+h:"");
 }
 const candidate=!target?s:command.kind==="orient"?orient(s,id,command.angle):tool==="section"?section(s,key,level):tool==="thin"?thin(s,id):defoliate(s,id);
 const after=candidate===s?before:exposure(candidate,env.vigor);
 const sites=plantLightSites(after,s.flowering,pattern.late), selected=sites.find(m=>m.id===lightId);
 const previous=before===after?sites:plantLightSites(before);
 const observed=previous.find(m=>m.id===lightId);
 const preview=candidate!==s;
 const focusSummary=map&&preview&&observed?observed.label+" "+(!selected?"retiré":observed.direct===selected.direct?
  percent(selected.direct)+" de direct inchangé":percent(observed.direct)+" → "+percent(selected.direct)+" de direct"):undefined;
 const changes=preview?lightChanges(previous,sites):null;
 const obstacles=shadeSources(selected);
 const canopyObstacle=obstacles.find(o=>o.id.includes("@"))?.id;
 function obstacleName(id:string){
  if(id.startsWith("tip/"))return "pointe "+branchCode(id.slice(4));
  const [stem,index]=id.split("@");
  const axis=stem==="base"?"pied":"tige "+branchCode(stem);
  if(index===undefined)return axis;
  const leaf=(stem==="base"?baseLeaves(visualState):shown.find(b=>b.key===stem)?.leaves)?.find(l=>l.id===id);
  return (leaf?"feuille "+leaf.name.toLowerCase():"feuille")+" · "+axis;
 }
 const surface=(reading:typeof before)=>reading.leaves.reduce((n,leaf)=>n+leaf.surface,0);
 const lostSurface=Math.max(0,surface(before)-surface(after)), wound=Math.max(0,candidate.wound-s.wound);
 const warningId=useId();
 const lastLeaf=losesLastLeaf(before,after,tool);
 const flowersLost=target&&candidate!==s?(tool==="section"?sectionImpact(s,key,level).flowers:tool==="thin"?thinImpact(s,id).flowers:0):0;
 // Only the ordinary tool view highlights the tissue about to be removed.
 // In exposure mode show the very same geometry the rays are hitting.
 const visualState=map||tool==="orient"?candidate:s;
 const shown=visualState===s?list:branches(visualState);
 const visibleObstacle=obstacles[0];
 function pickLight(next:string){setLightId(next);setLightClose([]);}
 function toggleLight(){
  setMap(!map);setLightClose([]);setAllMarkers(false);setRayDetails(false);
 }
 function chooseTool(next:Tool){
  pick("");setTool(next);setMap(false);setLightClose([]);
  if(next==="section")setCutHeight(1);
 }
 const locked=!canAct||busy||snapshot.stageIndex>=4;
 const basal=live&&tool==="defoliate"?openBase(s,list):null;
 const nextBasal=basal!==null&&preview?openBase(candidate,branches(candidate)):basal;
 const retainedLight=(reading:typeof before)=>reading.nodes.filter(n=>n.parent===key&&n.level===level&&n.status!=="removed")
  .reduce((a,n)=>({sum:a.sum+n.mask.filter(Boolean).length,total:a.total+n.mask.length}),{sum:0,total:0});
 const lit=retainedLight(before),future=retainedLight(after);
 function pick(id:string){
  setId(id);setDegree(Math.round((s.angles[id]??0)*180/Math.PI));setClose([]);
 }
 useEffect(()=>{
  let stale=false;
  void loadArt(live).then(value=>{if(!stale)setArt(value);},()=>{if(!stale)setFailed(true);});
  return ()=>{stale=true;};
 },[live]);
 useEffect(()=>{
  const el=canvas.current;
  if(!el||!art)return;
  const c=el.getContext("2d");if(!c)return;
  const draw=()=>{
   const w=el.clientWidth,h=el.clientHeight;
   const ratio=Math.min(2,window.devicePixelRatio);
   el.width=w*ratio;el.height=h*ratio;
   const points=shown.flatMap(b=>[b.j,b.tip,b.extent,...b.leaves.flatMap(l=>l.pose?.mask??[l.p])]);
   const half=Math.max(356,...points.map(p=>Math.abs(p[0]-360)+70));
   const top=Math.min(24,...points.map(p=>p[1]-72)),bottom=Math.max(580,...points.map(p=>p[1]+50));
   const chosen=(map?selected?.p:undefined)??(tool==="orient"?shown.find(b=>b.key===id)?.tip:target?.p);
   const focus=zoom?(chosen??[360,top+(bottom-top)*.43]):undefined;
   const k=focus?Math.min(w,h)/148:Math.min(w/(2*half),h/(bottom-top));
   const x=w/2-(focus?.[0]??360)*k,y=focus?h*.65-focus[1]*k:h-bottom*k;
   camera.current=[x,y,k];c.setTransform(k*ratio,0,0,k*ratio,x*ratio,y*ratio);
   art.draw(c,visualState,shown,map?canopyObstacle??"":tool==="section"||tool==="defoliate"?id:"",!map&&tool==="thin"?id:"",pattern);
   const ceiling=((zoom?0:7)-y)/k;
   if(map&&allMarkers&&!zoom){
    const left=(10-x)/k,right=(w-10-x)/k;
    c.save();c.lineCap="round";c.lineWidth=7/k;c.strokeStyle="#173e34";
    c.beginPath();c.moveTo(left,ceiling);c.lineTo(right,ceiling);c.stroke();
    c.lineWidth=3/k;c.strokeStyle=s.lamp==="off"?"#889483":"#fff0ad";c.stroke();
    if(s.lamp!=="off"){
     c.lineWidth=1/k;
     const count=Math.max(1,Math.floor(w/30));
     for(let i=0;i<count;i++){
      const arrow=left+(i+.5)*(right-left)/count;
      c.beginPath();c.moveTo(arrow,ceiling+5/k);c.lineTo(arrow,ceiling+13/k);c.lineTo(arrow-2.5/k,ceiling+10/k);c.moveTo(arrow,ceiling+13/k);c.lineTo(arrow+2.5/k,ceiling+10/k);c.stroke();
     }
    }
    c.restore();
   }
   const tie=tool==="orient"&&id&&shown.find(b=>b.key===id);
   if(tie&&!map){
    const [tx,ty]=tie.tip, anchor=tx<360?55:665;
    c.beginPath();c.moveTo(tx,ty);c.lineTo(anchor,578);c.strokeStyle="#66e6ca";c.lineWidth=2/k;c.stroke();
    c.beginPath();c.arc(tx,ty,13/k,0,2*Math.PI);c.fillStyle="#147664";c.fill();
    c.strokeStyle="#b6ffe8";c.lineWidth=2/k;c.stroke();
    c.fillStyle="#e1fff5";c.font=`bold ${15/k}px system-ui`;c.textAlign="center";c.textBaseline="middle";c.fillText("↔",tx,ty);
   }
   hitMarkers.current=map?drawPlantMarkers(c,after,k,lightId,ceiling,{overview:allMarkers,showRays:rayDetails}):[];
   if(!locked&&!zoom&&!map)for(const item of options){
    const active=item.id===id;
    const p=active&&tool==="orient"?shown.find(b=>b.key===id)!.tip:item.p;
    if(!active&&target)continue;
    c.strokeStyle="#142a25";c.lineWidth=4/k;c.beginPath();c.arc(...p,(active?10:4)/k,0,Math.PI*2);c.stroke();
    c.strokeStyle=active?"#ffc454":"#fff2bf";c.lineWidth=2/k;c.stroke();
   }
  };
  const observer=new ResizeObserver(draw);observer.observe(el);draw();return ()=>observer.disconnect();
 },[art,s,visualState,shown,tool,id,locked,map,after,options,zoom,target,pattern,selected,lightId,canopyObstacle,allMarkers,rayDetails]);
 return <section className={css.body} data-plant-revision={revision} data-loic-plant-preview={map || !!target && candidate !== s || undefined}>
  <div className={css.modes}>
   {!locked&&<div className={css.tools} role="group" data-kq-palette="choices" aria-label="Choisir le geste">
    {(Object.keys(tools) as Tool[]).map(t=><button type="button" key={t} data-plant-tool={t} aria-pressed={!map&&tool===t} onClick={()=>chooseTool(t)}>
     <NextImage className={css.toolArt} src={`/app/kanab-quest/cards/${toolArt[t]}.webp`} alt="" width={48} height={72}/>
     <span>{tools[t]}</span>
    </button>)}
   </div>}
   <button type="button" aria-pressed={map} data-sylvain-target="plant-light" onClick={toggleLight}>
    <NextImage className={css.lamp} src="/placard/equipment-sylvain-v1/lighting-1.webp" alt="" width={36} height={36}/>
    Exposition
   </button>
  </div>
  <div className={css.lens}><canvas ref={canvas} role="img" data-plant-drag={!locked&&!map&&tool==="orient"&&!!target&&!zoom||undefined} aria-label="Plante en coupe. Les repères se choisissent aussi dans la liste."
   onPointerDown={e=>{
    if(!e.isPrimary || drag.current)return;
    primaryTouch.current=e.pointerType==="touch"?e.pointerId:null;
    suppressClick.current=false;
    if(locked||map||tool!=="orient"||!target||zoom||e.button!==0)return;
    const rect=e.currentTarget.getBoundingClientRect(),[x,y,k]=camera.current;
    const b=shown.find(item=>item.key===id);if(!b)return;
    if(Math.hypot(e.clientX-rect.left-x-b.tip[0]*k,e.clientY-rect.top-y-b.tip[1]*k)>22)return;
    drag.current={pointer:e.pointerId,x:e.clientX,angle:degree,moved:false};e.currentTarget.setPointerCapture(e.pointerId);
   }} onPointerMove={e=>{
    const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
    const delta=e.clientX-d.x;if(Math.abs(delta)>3)d.moved=true;
    if(d.moved)setDegree(Math.max(-60,Math.min(60,Math.round(d.angle+delta*.7))));
   }} onPointerCancel={e=>{const d=drag.current;if(d?.pointer!==e.pointerId)return;setDegree(d.angle);drag.current=null;suppressClick.current=true;}}
   onLostPointerCapture={e=>{const d=drag.current;if(d?.pointer!==e.pointerId)return;setDegree(d.angle);drag.current=null;suppressClick.current=true;}}
   onPointerUp={e=>{const d=drag.current;if(d?.pointer!==e.pointerId)return;suppressClick.current=d.moved;drag.current=null;}}
   onClick={e=>{
   if(drag.current)return;
   // Chromium may mark even a single touch click as non-primary. Use
   // the pointer captured at pointerdown to reject a second finger.
   if("pointerType" in e.nativeEvent&&e.nativeEvent.pointerType==="touch"&&
     "pointerId" in e.nativeEvent&&e.nativeEvent.pointerId!==primaryTouch.current)return;
   if(suppressClick.current){suppressClick.current=false;return;}
   const rect=e.currentTarget.getBoundingClientRect(),[x,y,k]=camera.current;
   if(map){
    const px=e.clientX-rect.left,py=e.clientY-rect.top;
    const marks=allMarkers?hitMarkers.current:sites.map(site=>({id:site.id,x:x+site.p[0]*k,y:y+site.p[1]*k,radius:0}));
    const nearby=marks.map(m=>({m,d:Math.hypot(px-m.x,py-m.y)}))
      .filter(({m,d})=>d<=Math.max(m.radius,allMarkers?11:22)).sort((a,b)=>a.d-b.d);
    if(nearby.length===1){pickLight(nearby[0].m.id);return;}
    if(nearby.length>1){setLightClose(nearby.map(({m})=>m.id));return;}
    setLightClose([]);
    return;
   }
   if(locked)return;
   const near=options.map(o=>({id:o.id,d:Math.hypot(e.clientX-rect.left-x-o.p[0]*k,e.clientY-rect.top-y-o.p[1]*k)})).filter(o=>o.d<22).sort((a,b)=>a.d-b.d);
   if(!near.length)return;
   const group=("pointerType" in e.nativeEvent&&e.nativeEvent.pointerType==="touch")||tool==="section"&&live?near:near.filter(o=>o.d-near[0].d<3);
   if(group.length===1)pick(group[0].id);
   else{pick("");setClose(group.map(o=>o.id));menu.current?.focus({preventScroll:true});}
  }}/>
  <button type="button" data-plant-loupe className={css.zoom} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?"Plante entière":"Loupe"}</button>
  {failed&&<p role="alert">Dessin indisponible. Utilise la liste des organes.</p>}
  {!map&&close.length>1&&<div className={css.nearby} role="group" aria-label="Cibles proches">
   <p>Quel repère vises-tu ?</p>
   {close.slice(0,4).map(candidate=>{const option=options.find(o=>o.id===candidate);return option?<button key={candidate} type="button" onClick={()=>pick(candidate)}>{option.label}</button>:null;})}
   {close.length>4&&<small>Les autres cibles sont dans la liste du geste.</small>}
  </div>}
  {map&&<div className={css.inspector}>
   <label>Point à observer
    <select value={selected?.id??""} onChange={e=>pickLight(e.target.value)} aria-label="Nœud à observer" data-plant-light-select>
     <option value="">Choisir un point</option>
     {sites.map(site=><option key={site.id} value={site.id}>{site.label}</option>)}
    </select>
   </label>
   {lightClose.length>1&&<div ref={lightChoice} tabIndex={-1} role="group" aria-label="Points proches" className={css.nearby}>
    <p>Plusieurs points sont proches. Lequel veux-tu observer ?</p>
    {lightClose.slice(0,4).map(candidate=>{const site=sites.find(m=>m.id===candidate);return site?<button key={candidate} type="button" onClick={()=>pickLight(candidate)}>{site.label}</button>:null;})}
    {lightClose.length>4&&<small>La liste ci-dessus contient aussi les autres points.</small>}
   </div>}
   {selected?<div className={css.reading}>
    <div role="status" data-plant-light-reading>
     <p><strong>{selected.label} · {s.lamp==="off"?"Lampe éteinte":(preview&&observed&&observed.direct!==selected.direct?percent(observed.direct)+" → ":"")+percent(selected.direct)+" de direct"}</strong>
      {preview&&(observed?.direct===selected.direct?" · aperçu inchangé":" · aperçu")}</p>
     {s.lamp!=="off"&&<>
      {selected.direct===0&&<p>Pas de lumière directe ici. Le jeu compte encore la lumière indirecte.</p>}
      {visibleObstacle&&<p>Ombre principale : {obstacleName(visibleObstacle.id)}.</p>}
     </>}
    </div>
    {s.lamp!=="off"&&<details onToggle={e=>setRayDetails(e.currentTarget.open)}>
     <summary>Détail des rayons</summary>
     <p>{selected.mask.filter(Boolean).length}/{selected.mask.length} rayons reçus{selected.phase?" · "+selected.phase:""}</p>
     {obstacles.map(o=><p key={o.id}>{o.count} {o.count===1?"bloqué":"bloqués"} par {obstacleName(o.id)}</p>)}
    </details>}
    {preview&&<button type="button" disabled={busy} onClick={()=>pick("")}>Annuler l’aperçu</button>}
   </div>:observed?<p role="status" data-plant-light-reading>{observed.label} serait retiré par ce geste.</p>:
     <p>Touche la plante ou utilise la liste.</p>}
   <button type="button" data-plant-map-depth aria-pressed={allMarkers} onClick={()=>setAllMarkers(!allMarkers)}>{allMarkers?"Masquer la carte complète":"Afficher la carte complète"}</button>
   {!target&&<button type="button" onClick={toggleLight}>Revenir aux gestes</button>}
  </div>}
  {!map&&<p>{s.flowering?"Floraison":"Croissance"} · {s.lamp==="off"?"lampe éteinte":"lumière verticale"} · relevé {tick}</p>}</div>
  {(!map||target)&&<div className={css.panel}>
   {foliageLabel&&<p data-plant-nutrition="">{foliageLabel}</p>}
   <p>{env.observed?(env.rootVigor<1?"Relevé racinaire · croissance freinée":"Relevé racinaire · pas d’alerte mesurée"):"Relevé racinaire indisponible"}</p>
   {env.vitality!==undefined&&env.vitality<75&&<p>Vitalité au relevé : {env.vitality}/100</p>}
   {canAct&&snapshot.stageIndex<4?<fieldset disabled={busy}>
    {map&&<p className={css.activeTool}>Aperçu · {tools[tool]}</p>}
    {live&&tool==="section"&&<div className={css.tools} role="group" data-kq-palette="choices" aria-label="Hauteur de coupe">
     {([0,1] as const).map(h=><button type="button" key={h} data-plant-height={h}
      disabled={!available(h)} aria-pressed={height===h} onClick={()=>changeHeight(h)}>{h?"Coupe haute":"Coupe basse"}</button>)}
    </div>}
    {tool==="section"&&height===1&&!target&&<>
     {apices.size>0&&<div className={css.apical}>{Array.from(apices,([choice,label])=>
      <button type="button" key={choice} data-plant-apical={choice}
       onClick={()=>{setTool("section");setCutHeight(1);setMap(false);pick(choice);}}>{label}</button>)}</div>}
     {live&&s.cuts[leader]&&primary.length>0&&<p data-plant-tips={primary.length}>{primary.length} <span>{primary.length===1?"pointe principale":"pointes principales"}</span></p>}
     {pendingShoots&&<p>Les jeunes pousses grandissent. Chaque pointe pourra être retaillée séparément.</p>}
    </>}
    {basal!==null&&<>
     <p data-plant-opening><span>Espace libre au pied</span> {basal} %{nextBasal!==basal?" → "+nextBasal+" %":""}</p>
    </>}
    {options.length?<div className={css.picker}><select ref={menu} value={id} aria-label={live&&tool==="section"?"Tige à tailler":"Organe de la plante"} data-sylvain-target="plant-select" onChange={e=>pick(e.target.value)}>
     <option value="">{close.length?"Repères voisins":"Choisir dans la liste"}</option>
     {[...options].sort((a,b)=>Number(close.includes(b.id))-Number(close.includes(a.id))).map(o=><option value={o.id} key={o.id}>{close.includes(o.id)?"• ":""}{o.label}</option>)}
    </select><ChevronDown size={20} aria-hidden="true"/></div>:<p>{tool==="thin"?"Aucun rameau latéral à retirer.":basal!==null?"Le pied est déjà dégagé.":"Aucune cible disponible à ce stade."}</p>}
    {tool==="orient"&&id&&<label>Angle {degree}°<input type="range" aria-label="Angle de la tige" aria-valuetext={degree+"°"} min={-60} max={60} value={degree} onChange={e=>setDegree(Number(e.target.value))}/></label>}
    <p role="status" className={css.target}>{target?<strong>{target.label}{live&&tool==="section"?" · "+(level?"coupe haute":"coupe basse"):""}</strong>:options.length>0&&targetHint[tool]}</p>
    {target&&candidate!==s&&<div className={css.impact} data-plant-impact>
     <strong>Avant de confirmer</strong>
     <dl>
      <dt>Tout de suite</dt>
      <dd>{tool==="orient"?"La tige change d’angle. Rien n’est retiré.":<>Retrait définitif : {tool==="defoliate"?"1 feuille":tool==="section"?loss(s,key,level):loss(s,id)}.</>}</dd>
      <dt>Lumière directe</dt>
      <dd data-plant-light-change>{s.lamp==="off"?"Lampe éteinte : aucun rayon direct.":!changes?.brighter&&!changes?.darker?"Pas de changement sur les points conservés.":[changes.brighter?changes.brighter+(changes.brighter===1?" point mieux éclairé":" points mieux éclairés"):"",changes.darker?changes.darker+(changes.darker===1?" point plus à l’ombre":" points plus à l’ombre"):""].filter(Boolean).join(" · ")}</dd>
      <dt>Aux prochains relevés</dt>
      <dd>{lastLeaf?"Sans feuille fonctionnelle au relevé actuel, la récolte est en danger.":s.lamp==="off"?"Pas de reprise prévue tant que la lampe est éteinte.":env.vigor<1?"La plante est déjà freinée. Un gain de lumière ne suffit pas à garantir une reprise.":s.flowering?"Floraison en cours : aucun nouveau gain de fleurs ni de récolte garanti.":env.observed?"Les bourgeons conservés peuvent évoluer. La repousse n’est pas garantie.":"Relevé du bac incomplet : la reprise reste incertaine."}
        {wound>0?" Le geste ajoute une blessure temporaire.":""}</dd>
     </dl>
     <details>
      <summary>Détails du calcul</summary>
      <p>{summary(before,after,focusSummary)}</p>
      {target&&live&&tool==="section"&&lit.total>0&&<p data-apical-light>Rayons sous la coupe : {lit.sum}/{lit.total} → {future.sum}/{future.total}</p>}
      {lostSurface>0&&<p>Surface de feuillage retirée : {units(lostSurface)} unités de jeu.</p>}
      {wound>0&&<p>Blessure supplémentaire : +{units(wound)} unités de jeu.</p>}
     </details>
    </div>}
    {target&&<><small>0 € · sans travail ni stock.</small>
     {lastLeaf&&<strong id={warningId} role="alert" className={css.warning}>Dernière feuille fonctionnelle. Après ce retrait définitif, la plante ne captera plus de lumière pour le moment. Tu risques de perdre la récolte.</strong>}
     {!lastLeaf&&flowersLost>0&&<strong id={warningId} role="alert" className={css.warning}>Ce geste retire {flowersLost} site{flowersLost===1?"":"s"} en fleurs. Ce qui tombe ne rejoindra pas la récolte.</strong>}
     <div className={`${css.confirmActions} ${lastLeaf?css.leafActions:""}`}>
     <button type="button" data-plant-confirm aria-describedby={lastLeaf||flowersLost>0?warningId:undefined} disabled={candidate===s} onClick={async()=>{if(await send(command,tick))pick("");}}>{apexSelected&&!lastLeaf?"Confirmer la taille apicale":live&&tool==="section"&&!lastLeaf?(level?"Confirmer la coupe haute":"Confirmer la coupe basse"):<>{lastLeaf?"Confirmer la perte de la dernière feuille":"Confirmer"} · {tools[tool]}</>}</button>
     <button type="button" data-plant-cancel onClick={()=>{pick("");menu.current?.focus();}}>Annuler le geste</button></div></>}
   </fieldset>:<p>Gestes disponibles de la croissance à l’ouverture de la récolte.</p>}
   <p>{indicators(after)}</p>
   <details><summary>Exposition et fleurs par pointe</summary>
   {live?<p>La tige 3 prolonge le tronc. G et D indiquent les pousses de gauche et de droite. Le signe ² marque le niveau haut et l’astérisque un rameau faible.</p>:<p>Les tiges sont numérotées de gauche à droite. G et D désignent les départs latéraux, ² le niveau haut. * indique un rameau faible. L’induction (Ind.) précède le gonflement des fleurs. La structure florale et l’homogénéité sont des indices de qualité du jeu. La plante évolue avec le temps de la culture. Actualise pour revoir sa croissance.</p>}
   <table><thead><tr><th>Tige</th><th>Direct</th><th>Pousse</th><th>Fleurs</th></tr></thead><tbody>
    {tipRows(before,after).map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}
   </tbody></table></details>
   <details><summary>Bourgeons aux nœuds</summary>
   <p>Les bourgeons sont présents avant le geste. Selon la lumière et la phase, un bourgeon stimulé peut se réveiller puis former un rameau.</p>
   <table><thead><tr><th>Repère</th><th>Nœud</th><th>Direct</th><th>État</th></tr></thead><tbody>
    {nodeRows(before,after).map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}
   </tbody></table></details>
  </div>}
 </section>;
}
