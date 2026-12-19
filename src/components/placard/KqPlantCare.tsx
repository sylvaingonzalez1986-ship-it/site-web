"use client";

import {useCallback,useEffect,useId,useMemo,useRef,useState} from "react";
import {getKqPlantView,type KqPlantCare as Care,type KqPlantCommand} from "@/lib/kq-plant-care";
import {kqPlantEnvironment} from "@/lib/kq-plant-environment";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import atlas from "../../../scripts/fixtures/kq-four-study/atlas.png";
import {branches,baseLeaves,canSection,defoliate,orient,section,sectionImpact,thin,thinImpact,exposure,type Point} from "./kq-four-study";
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
function loadArt(){
 if(!cached){
  cached=new Promise<PlantArt>((resolve,reject)=>{
   const source=new Image();
   const flowers=loadFlowerArt();
   source.onload=()=>{
    resolve(flowers.then(images=>createPlantArt(source,images)));
   };
   source.onerror=reject;
   source.src=typeof atlas==="string"?atlas:atlas.src;
  }).catch(error=>{cached=undefined;throw error;});
 }
 return cached;
}

type Snapshot={cycle:KqCultureCycle;stageIndex:number;zoneId:string;plantCare:Care|null;serverNow:string;generation?:string;powerOutage?:boolean};
type Tool=KqPlantCommand["kind"];
const tools={orient:"Palisser",section:"Tailler",defoliate:"Effeuiller",thin:"Gourmands"};
type Target={id:string;label:string;p:Point};
const plantUrl=(runId:string)=>"/api/arena/placard/runs/"+encodeURIComponent(runId)+"/plant";
async function readPlant(runId:string,zoneId:string,signal?:AbortSignal):Promise<Snapshot>{
 const response=await fetch(plantUrl(runId),{cache:"no-store",signal});
 const data=await response.json();
 if(!response.ok||data.zoneId!==zoneId||!data.cycle?.events?.[4]||!Number.isFinite(Date.parse(data.serverNow)))throw Error(data.error||"Relevé de la plante indisponible.");
 return data;
}

// Keep live canopy separate from local observation receipts. The GET started
// by the cutaway may finish after a POST, so never regress revision or clock.
export function usePlantCanopy(runId:string|undefined,zoneId:string,active:boolean,pattern:KqLeafPattern,observedAt?:number){
 const [saved,setSaved]=useState<{runId:string;data:Snapshot}>();
 const [drawing,setDrawing]=useState<{runId:string;trained:KqEcosystemScene["trained"]}>();
 const onSaved=useCallback((data:Snapshot)=>{
  if(!runId)return;
  setSaved(old=>{
   if(old?.runId===runId){
    const previous=old.data.plantCare?.revision??0,next=data.plantCare?.revision??0;
    if(previous>next||previous===next&&Date.parse(old.data.serverNow)>=Date.parse(data.serverNow))return old;
   }
   return {runId,data};
  });
 },[runId]);
 const minute=observedAt?Math.floor(observedAt/60000):0;
 useEffect(()=>{
  if(!runId||!active)return;
  const abort=new AbortController();
  void readPlant(runId,zoneId,abort.signal).then(onSaved).catch(()=>{/* Manual refresh in the dialog reports the error. */});
  return ()=>abort.abort();
 },[runId,zoneId,active,onSaved,minute]);
 useEffect(()=>{
  if(!runId||saved?.runId!==runId)return;
  const {cycle,serverNow,plantCare}=saved.data;
  const now=Date.parse(serverNow);
  if(!(now>=Date.parse(cycle.events[1].opensAt)))return;
  const {study,tick,revision}=getKqPlantView(cycle,now,plantCare??undefined,saved.data.powerOutage);
  let stale=false;
  void loadArt().then(art=>{
   if(stale)return;
   const image=document.createElement("canvas");
   image.width=1080;image.height=720;
   const ctx=image.getContext("2d");if(!ctx)return;
   const list=branches(study);
   const points=list.flatMap(b=>[b.j,b.tip,b.extent,...b.leaves.map(l=>l.p)]);
   const k=Math.min(1.3,...points.flatMap(([x,y])=>[530/(Math.abs(x-360)+74),710/Math.max(1,579-y+74)]));
   const render=(appearance:KqLeafPattern)=>{
    ctx.save();ctx.translate(540,720);ctx.scale(k,k);ctx.translate(-360,-579);
    art.draw(ctx,study,list,"","",appearance);ctx.restore();
   };
   // PBI landing lanes are detected from greens. Marks on the lamina
   // must not erase existing lanes or move animals to a different blade.
   const marked=pattern.n||pattern.p||pattern.k||pattern.mg||pattern.nutritionLoss;
   render(marked?{...pattern,n:0,p:0,k:0,mg:0,nutritionLoss:0}:pattern);
   const perches=kqBotanicalPerches(ctx.getImageData(0,0,1080,720).data,1080,720);
   if(marked){ctx.clearRect(0,0,1080,720);render(pattern);}
   setDrawing({runId,trained:{image,perches,revision,tick}});
  }).catch(()=>{/* Keep the normal botanical view until the image is available. */});
  return ()=>{stale=true;};
 },[saved,runId,pattern]);
 return {onSaved,trained:drawing&&drawing.runId===runId?drawing.trained:undefined};
}

export function KqPlantCare({runId,zoneId,disabled,onSaved,pattern,foliageLabel}:{foliageLabel:string|null;pattern:KqLeafPattern;runId:string;zoneId:string;disabled:boolean;onSaved:(s:Snapshot)=>void}){
 const ref=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [snapshot,setSnapshot]=useState<Snapshot>(),[message,setMessage]=useState("");
 const url=plantUrl(runId);
 const working=useRef(false);
 async function reload(after=""){
  const data=await readPlant(runId,zoneId);
  onSaved(data);
  setSnapshot(data);setMessage(after);
 }
 async function act(command?:KqPlantCommand,expectedTick?:number){
  if(working.current)return;
  working.current=true;setBusy(true);setMessage(command?"Enregistrement…":"Lecture du bac…");
  try{
   if(!command||!snapshot){await reload();return;}
   const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    expectedZoneId:zoneId,expectedTick,expectedRevision:snapshot.plantCare?.revision??0,expectedStageIndex:snapshot.stageIndex,
    expectedGeneration:snapshot.generation??"beta-initial",command
   })});
   const data=await response.json();
   if(response.status===409){if(typeof data.error==="string"&&data.error.includes("génération")){setMessage(data.error);return;}await reload("La culture a changé. Vérifie le nouveau relevé avant de choisir un geste.");return;}
   if(!response.ok||data.plantCare?.zoneId!==zoneId)throw Error(data.error||"Enregistrement non confirmé. Actualise le relevé.");
   const updated={...snapshot,plantCare:data.plantCare,serverNow:data.serverNow,powerOutage:data.powerOutage??snapshot.powerOutage};
   onSaved(updated);setSnapshot(updated);
   setMessage(data.replayed?"Geste déjà enregistré.":"Geste enregistré. La pousse suit le temps de la culture.");
  }catch(e){setMessage(e instanceof Error&&!(e instanceof TypeError)?e.message:"Connexion interrompue. Actualise pour vérifier le dernier geste.");}
  finally{setBusy(false);working.current=false;}
 }
 return <>
  <button type="button" ref={trigger} data-plant-open data-sylvain-target="plant-open" disabled={disabled} onClick={()=>{
   setSnapshot(undefined);setOpen(true);ref.current?.showModal();void act();
  }}>Conduire</button>
  <dialog ref={ref} className={css.sheet} aria-label="Conduite de la plante" data-loic-plant-zone={zoneId} onCancel={e=>{e.stopPropagation();if(busy)e.preventDefault();}}
   onClose={e=>{e.stopPropagation();setOpen(false);trigger.current?.focus();}}>
   <div className={css.head}><h3>Conduite de la plante</h3><button type="button" disabled={busy} onClick={()=>ref.current?.close()}>Fermer</button></div>
   {open&&snapshot&&Date.parse(snapshot.serverNow)<Date.parse(snapshot.cycle.events[1].opensAt)?<p>Avant la croissance. Les gestes s’ouvriront le {new Date(snapshot.cycle.events[1].opensAt).toLocaleString("fr-FR")}.</p>:open&&snapshot&&<Plant pattern={pattern} foliageLabel={foliageLabel} key={runId} snapshot={snapshot} busy={busy||disabled} send={act}/>}
   <div data-farm-guide-host/><div className={css.foot}><p role="status">{message}</p><button type="button" disabled={busy} onClick={()=>void act()}>Actualiser</button></div>
  </dialog>
 </>;
}

function Plant({snapshot,busy,send,pattern,foliageLabel}:{foliageLabel:string|null;pattern:KqLeafPattern;snapshot:Snapshot;busy:boolean;send:(c:KqPlantCommand,tick:number)=>void}){
 const {study:s,revision,tick,canAct}=useMemo(()=>getKqPlantView(snapshot.cycle,Date.parse(snapshot.serverNow),snapshot.plantCare??undefined,snapshot.powerOutage),[snapshot]);
 const [tool,setTool]=useState<Tool>("orient"),[id,setId]=useState(""),[degree,setDegree]=useState(0);
 const [zoom,setZoom]=useState(false);
 const [map,setMap]=useState(false),[close,setClose]=useState<string[]>([]);
 const [lightId,setLightId]=useState("");
 const [art,setArt]=useState<ReturnType<typeof createPlantArt>>(),[failed,setFailed]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null),menu=useRef<HTMLSelectElement>(null);
 const camera=useRef([0,0,1]);
 const hitMarkers=useRef<LightMarkerHit[]>([]);
 const drag=useRef<{pointer:number; x:number; angle:number; moved:boolean} | null>(null);
 const suppressClick=useRef(false);
 const env=useMemo(()=>kqPlantEnvironment(snapshot.cycle,Date.parse(snapshot.serverNow)),[snapshot]);
 const before=useMemo(()=>exposure(s,env.vigor),[s,env.vigor]);
 const list=useMemo(()=>branches(s),[s]);
 const options:Target[]=tool==="defoliate"?[...list.filter(b=>b.ready),{key:"base",leaves:baseLeaves(s)}].flatMap(b=>b.leaves.map(l=>({id:l.id,p:l.p,label:branchCode(b.key)+" · "+l.name}))):
  tool==="section"?list.flatMap(b=>b.points.flatMap((p,i)=>canSection(b,i)?[{id:b.key+":"+i,p,label:branchCode(b.key)+(i?" · haute":" · basse")}]:[])):
  list.filter(b=>tool==="thin"?b.key.includes(":"):b.ready).map(b=>({id:b.key,p:b.tip,label:"Tige "+branchCode(b.key)+(b.weak?" · faible":"")}));
 const target=options.find(t=>t.id===id);
 const key=id.slice(0,-2),level=Number(id.at(-1)) as 0|1;
 const command:KqPlantCommand=tool==="orient"?{kind:tool,key:id,angle:degree*Math.PI/180}:tool==="defoliate"?{kind:tool,id}:tool==="thin"?{kind:tool,key:id}:{kind:tool,key,level};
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
  const [stem,index]=id.split("@");
  const axis=stem==="base"?"pied":"tige "+branchCode(stem);
  if(index===undefined)return axis;
  const leaf=(stem==="base"?baseLeaves(s):list.find(b=>b.key===stem)?.leaves)?.find(l=>l.id===id);
  return "feuille "+(leaf?.name.toLowerCase()??"")+" · "+axis;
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
 const locked=!canAct||busy||snapshot.stageIndex>=4;
 const canTry=canopyObstacle&&!locked&&!preview&&
   (baseLeaves(s).some(l=>l.id===canopyObstacle)||list.some(b=>b.ready&&b.leaves.some(l=>l.id===canopyObstacle)));
 function pick(id:string){
  setZoom(false);setId(id);setDegree(Math.round((s.angles[id]??0)*180/Math.PI));setClose([]);
 }
 useEffect(()=>{
  let stale=false;
  void loadArt().then(value=>{if(!stale)setArt(value);},()=>{if(!stale)setFailed(true);});
  return ()=>{stale=true;};
 },[]);
 useEffect(()=>{
  const el=canvas.current;
  if(!el||!art)return;
  const c=el.getContext("2d");if(!c)return;
  const draw=()=>{
   const w=el.clientWidth,h=el.clientHeight;
   const ratio=Math.min(2,window.devicePixelRatio);
   el.width=w*ratio;el.height=h*ratio;
   const points=shown.flatMap(b=>[b.j,b.tip,b.extent,...b.leaves.map(l=>l.p)]);
   const half=Math.max(356,...points.map(p=>Math.abs(p[0]-360)+70));
   const top=Math.min(24,...points.map(p=>p[1]-72)),bottom=Math.max(580,...points.map(p=>p[1]+50));
   const chosen=(map?selected?.p:undefined)??(tool==="orient"?shown.find(b=>b.key===id)?.tip:target?.p);
   const focus=zoom?chosen:undefined;
   const k=focus?Math.min(w,h)/148:Math.min(w/(2*half),h/(bottom-top));
   const x=w/2-(focus?.[0]??360)*k,y=focus?h*.65-focus[1]*k:h-bottom*k;
   camera.current=[x,y,k];c.setTransform(k*ratio,0,0,k*ratio,x*ratio,y*ratio);
   art.draw(c,visualState,shown,map?canopyObstacle??"":tool==="section"||tool==="defoliate"?id:"",!map&&tool==="thin"?id:"",pattern);
   const ceiling=((zoom?0:7)-y)/k;
   if(map&&!zoom){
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
   if(tie){
    const [tx,ty]=tie.tip, anchor=tx<360?55:665;
    c.beginPath();c.moveTo(tx,ty);c.lineTo(anchor,578);c.strokeStyle="#66e6ca";c.lineWidth=2/k;c.stroke();
    c.beginPath();c.arc(tx,ty,13/k,0,2*Math.PI);c.fillStyle="#147664";c.fill();
    c.strokeStyle="#b6ffe8";c.lineWidth=2/k;c.stroke();
    c.fillStyle="#e1fff5";c.font=`bold ${15/k}px system-ui`;c.textAlign="center";c.textBaseline="middle";c.fillText("↔",tx,ty);
   }
   hitMarkers.current=map?drawPlantMarkers(c,after,k,lightId,ceiling):[];
   if(!locked&&!zoom&&!map)for(const item of options){
    const active=item.id===id;
    const p=active&&tool==="orient"?shown.find(b=>b.key===id)!.tip:item.p;
    if(!active&&target)continue;
    c.strokeStyle="#142a25";c.lineWidth=4/k;c.beginPath();c.arc(...p,(active?10:4)/k,0,Math.PI*2);c.stroke();
    c.strokeStyle=active?"#ffc454":"#fff2bf";c.lineWidth=2/k;c.stroke();
   }
  };
  const observer=new ResizeObserver(draw);observer.observe(el);draw();return ()=>observer.disconnect();
 },[art,s,visualState,shown,tool,id,locked,map,after,options,zoom,target,pattern,selected,lightId,canopyObstacle]);
 return <section className={css.body} data-plant-revision={revision} data-loic-plant-preview={map || !!target && candidate !== s || undefined}>
  <div className={css.lens}><canvas ref={canvas} role="img" data-plant-drag={!locked&&tool==="orient"&&!!target&&!zoom||undefined} aria-label="Plante en coupe. Les repères se choisissent aussi dans la liste."
   onPointerDown={e=>{
    if(locked||tool!=="orient"||!target||zoom||e.button!==0)return;
    const rect=e.currentTarget.getBoundingClientRect(),[x,y,k]=camera.current;
    const b=shown.find(item=>item.key===id);if(!b)return;
    if(Math.hypot(e.clientX-rect.left-x-b.tip[0]*k,e.clientY-rect.top-y-b.tip[1]*k)>22)return;
    drag.current={pointer:e.pointerId,x:e.clientX,angle:degree,moved:false};e.currentTarget.setPointerCapture(e.pointerId);
   }} onPointerMove={e=>{
    const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
    const delta=e.clientX-d.x;if(Math.abs(delta)>3)d.moved=true;
    if(d.moved)setDegree(Math.max(-60,Math.min(60,Math.round(d.angle+delta*.7))));
   }} onPointerCancel={()=>{if(drag.current)setDegree(drag.current.angle);drag.current=null;}}
   onPointerUp={()=>{suppressClick.current=!!drag.current?.moved;drag.current=null;}}
   onClick={e=>{
   if(suppressClick.current){suppressClick.current=false;return;}
   const rect=e.currentTarget.getBoundingClientRect(),[x,y,k]=camera.current;
   if(map){
    const px=e.clientX-rect.left,py=e.clientY-rect.top;
    const hit=hitMarkers.current.map(m=>({m,d:Math.hypot(px-m.x,py-m.y)}))
      .filter(({m,d})=>d<=Math.max(m.radius,11)).sort((a,b)=>a.d-b.d)[0];
    if(hit){setLightId(hit.m.id);return;}
   }
   if(locked||zoom||map)return;
   const near=options.map(o=>({id:o.id,d:Math.hypot(e.clientX-rect.left-x-o.p[0]*k,e.clientY-rect.top-y-o.p[1]*k)})).filter(o=>o.d<22).sort((a,b)=>a.d-b.d);
   if(!near.length)return;
   const group=near.filter(o=>o.d-near[0].d<3);
   if(group.length===1)pick(group[0].id);
   else{pick("");setClose(group.map(o=>o.id));menu.current?.focus();}
  }}/>
  {(target||map&&selected||zoom)&&<button type="button" className={css.zoom} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?"Plante entière":"Loupe"}</button>}
  {failed&&<p role="alert">Dessin indisponible. Utilise la liste des organes.</p>}
  {map&&selected?<div className={css.reading}>
    <div role="status" data-plant-light-reading>
     <p><strong>{selected.label} · {preview&&observed&&observed.direct!==selected.direct?percent(observed.direct)+" → ":""}{percent(selected.direct)} de direct</strong>
      {preview&&(observed?.direct===selected.direct?" · aperçu inchangé":" · aperçu")}</p>
     {s.lamp==="off"?<p>Lampe éteinte</p>:<>
      <p>{selected.mask.filter(Boolean).length}/{selected.mask.length} rayons reçus{selected.phase?" · "+selected.phase:""}</p>
      {obstacles.map(o=><p key={o.id}>{o.count} {o.count===1?"bloqué":"bloqués"} par la {obstacleName(o.id)}</p>)}
     </>}
    </div>
    {canTry&&canopyObstacle&&<button type="button" data-plant-try-leaf onClick={()=>{setTool("defoliate");pick(canopyObstacle);}}>Tester sans cette feuille</button>}
    {preview&&<button type="button" disabled={busy} onClick={()=>pick("")}>Annuler l’aperçu</button>}
   </div>:map&&observed?<p role="status" data-plant-light-reading>{observed.label} serait retiré par ce geste.</p>:
   <p>{s.flowering?"Floraison":"Croissance"} · {s.lamp==="off"?"lampe éteinte":"lumière verticale"} · relevé {tick}{map?" · Touche un rond.":""}</p>}</div>
  <div className={css.panel}>
   {foliageLabel&&<p data-plant-nutrition="">{foliageLabel}</p>}
   <p>{env.observed?(env.rootVigor<1?"Relevé racinaire · croissance freinée":"Relevé racinaire · pas d’alerte mesurée"):"Relevé racinaire indisponible"}</p>
   {env.vitality!==undefined&&env.vitality<75&&<p>Vitalité au relevé : {env.vitality}/100</p>}
   {canAct&&snapshot.stageIndex<4?<fieldset disabled={busy}>
    <div className={css.tools}>{(Object.keys(tools) as Tool[]).map(t=><button type="button" key={t} data-plant-tool={t} aria-pressed={tool===t} onClick={()=>{pick("");setTool(t);}}>{tools[t]}</button>)}</div>
    {options.length?<select ref={menu} value={id} aria-label="Organe de la plante" data-sylvain-target="plant-select" onChange={e=>pick(e.target.value)}>
     <option value="">{close.length?"Repères voisins · choisis":"Choisir la cible"}</option>
     {[...options].sort((a,b)=>Number(close.includes(b.id))-Number(close.includes(a.id))).map(o=><option value={o.id} key={o.id}>{close.includes(o.id)?"• ":""}{o.label}</option>)}
    </select>:<p>{tool==="thin"?"Aucun rameau latéral à retirer.":"Aucune cible disponible à ce stade."}</p>}
    {tool==="orient"&&id&&<label>Angle {degree}°<input type="range" min={-60} max={60} value={degree} onChange={e=>setDegree(Number(e.target.value))}/></label>}
    <p role="status">{target?target.label+" · "+(tool==="orient"?"L’attache reste fixe. Les ramifications suivent.":"Retrait définitif de "+(tool==="defoliate"?"1 feuille":tool==="thin"?loss(s,id):loss(s,key,level))+"."):tool==="thin"?"Les rameaux faibles sont des gourmands possibles. Compare leur lumière et les feuilles perdues.":"Choisis un repère ou utilise la liste."}</p>
    {changes&&<p data-plant-light-change>{!changes.brighter&&!changes.darker?"Exposition inchangée sur les repères conservés":
      [changes.brighter?changes.brighter+" repère"+(changes.brighter===1?" mieux éclairé":"s mieux éclairés"):"",changes.darker?changes.darker+" repère"+(changes.darker===1?"":"s")+" plus à l’ombre":""].filter(Boolean).join(" · ")}
      {changes.removed>0?" · "+changes.removed+" repère"+(changes.removed===1?" retiré":"s retirés"):""}</p>}
    <p>{summary(before,after,focusSummary)}</p>
    {target&&candidate!==s&&<p data-plant-impact>Feuillage {lostSurface>0?"−"+units(lostSurface)+" u.":"conservé"} · {wound>0?"stress +"+units(wound)+" pt":"pas de blessure"}</p>}
    {target&&<><small>0 € · sans travail ni stock. La plante réagit au fil des relevés.</small>
     {lastLeaf&&<strong id={warningId} role="alert" className={css.warning}>Dernière feuille fonctionnelle. Après ce retrait définitif, la plante ne captera plus de lumière pour le moment. Tu risques de perdre la récolte.</strong>}
     {!lastLeaf&&flowersLost>0&&<strong id={warningId} role="alert" className={css.warning}>Ce geste retire {flowersLost} site{flowersLost===1?"":"s"} en fleurs. Ce qui tombe ne rejoindra pas la récolte.</strong>}
     <div className={lastLeaf?css.leafActions:undefined}>
     <button type="button" data-plant-confirm aria-describedby={lastLeaf||flowersLost>0?warningId:undefined} disabled={candidate===s} onClick={()=>send(command,tick)}>{lastLeaf?"Confirmer la perte de la dernière feuille":"Confirmer"} · {tools[tool]}</button>
     <button type="button" data-plant-cancel onClick={()=>{pick("");menu.current?.focus();}}>Annuler le geste</button></div></>}
   </fieldset>:<p>Gestes disponibles de la croissance à l’ouverture de la récolte.</p>}
   <button type="button" aria-pressed={map} data-sylvain-target="plant-light" onClick={()=>{setMap(!map);setZoom(false);}}>Exposition</button>
   {map&&<>
    <select value={selected?.id??""} onChange={e=>setLightId(e.target.value)} aria-label="Nœud à observer" data-plant-light-select>
     <option value="">Observer un nœud</option>
     {sites.map(site=><option key={site.id} value={site.id}>{site.label}</option>)}
    </select>
    <p>Chaque rond montre la lumière directe. Le trait doré relie le rond au point mesuré. La plante reçoit aussi de la lumière diffuse quand la lampe est allumée.</p>
   </>}
   <p>{indicators(after)}</p>
   <details><summary>Exposition et fleurs par pointe</summary>
   <p>Les tiges sont numérotées de gauche à droite. G et D désignent les départs latéraux, ² le niveau haut. * indique un rameau faible. L’induction (Ind.) précède le gonflement des fleurs. La structure florale et l’homogénéité sont des indices de qualité du jeu. La plante évolue avec le temps de la culture. Actualise pour revoir sa croissance.</p>
   <table><thead><tr><th>Tige</th><th>Direct</th><th>Pousse</th><th>Fleurs</th></tr></thead><tbody>
    {tipRows(before,after).map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}
   </tbody></table></details>
   <details><summary>Bourgeons aux nœuds</summary>
   <p>Les bourgeons sont présents avant le geste. Selon la lumière et la phase, un bourgeon stimulé peut se réveiller puis former un rameau.</p>
   <table><thead><tr><th>Repère</th><th>Nœud</th><th>Direct</th><th>État</th></tr></thead><tbody>
    {nodeRows(before,after).map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}
   </tbody></table></details>
  </div>
 </section>;
}
