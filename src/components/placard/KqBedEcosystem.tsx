"use client";
import {useEffect,useId,useMemo,useRef,useState,type PointerEvent,type KeyboardEvent,type ReactNode} from "react";
import {KQ_BED_WORM_GUILDS,KQ_BED_WORM_LABELS,type KqBedColony,type KqBedGallerySegment,type KqLivingBed,type KqBedWorm} from "@/lib/kq-medium-recipes";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {KQ_BED_WATER_LAYER_NAMES,describeKqBedWaterContrast,formatKqBedWaterIndex} from "@/lib/kq-bed-water-reading";
import {describeKqCompanionNeed,describeKqCompanionWater,kqBedPlantPositionLabel,KQ_BED_COMPANION_NAMES,KQ_BED_COMPANION_STAGES,type KqBedPlacement} from "@/lib/kq-bed-companions";
import {kqBedDisplayAge,kqBedObservationSeconds,kqBedRecentWater} from "@/lib/kq-bed-observation-clock";
import {kqBedSpatial} from "@/lib/kq-bed-spatial";
import {compareKqBedTimelineCheckpoint,describeKqBedTimelineEvent,getKqBedTimelineEvents,getKqBedWaterPassage,kqBedDate} from "@/lib/kq-bed-timeline-reading";
import {KQ_MULCH_LABELS,type KqMulchCode} from "@/lib/kq-bed-mulch";
import {createKqEcosystemRenderer,kqBedLayerAt,type KqEcosystemScene,type KqEcosystemHit} from "./kq-bed-ecosystem-render";
import css from "./KqBedEcosystem.module.css";

const W=1000,H=520;
const initial={x:W/2,y:H/2,zoom:1};
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
const labels={worms:"Vers",springtails:"Collemboles",woodlice:"Cloportes",fungi:"Mycélium",roots:"Racines",mulch:"Paillage",gallery:"Galerie",companion:"Plante compagne"};
const roles={worms:"Ils brassent la matière et leurs galeries facilitent l’aération.",springtails:"Ils se nourrissent notamment de champignons et participent à la décomposition.",woodlice:"Ils fragmentent les feuilles mortes et d’autres débris.",fungi:"Le mycélium décompose la litière.",roots:"Le tracé suit le stade de la plante.",mulch:"Le couvert protège la surface du sol.",gallery:"Les contours restent visibles lorsque le passage se comble.",companion:"Le feuillage et les racines suivent les relevés de cette plante."};
const populationStatus={steady:"En équilibre",low:"Population faible",excess:"Surpopulation",absent:"Absente"};
const fungalStatus={active:"Activité normale",forming:"En développement",slowed:"Activité ralentie",absent:"Absent"};
type Family="worms"|"springtails"|"woodlice";
const isFamily=(type:KqEcosystemHit["kind"]):type is Family=>type==="worms"||type==="springtails"||type==="woodlice";
type Point={x:number;y:number};
const maxZoom=18;
type Camera=Point&{zoom:number};
type InternalBedPanel="life"|"mulch"|"reserve"|"companions"|"mix";
export type KqCutawayTools={locate:(surface:boolean,apply:(point:KqBedPlacement)=>void)=>void};
type BedProps={renderActions?:(panel:InternalBedPanel,tools:KqCutawayTools)=>ReactNode; actionLocked?:boolean; onCancelAction?:()=>void; actionNotice?:string; onCutawayExit?:()=>void;previewMulch?:KqMulchCode|null;animatePreview?:boolean;bed:KqLivingBed;zoneId:string;running:boolean;stage?:string;cycle?:KqCultureCycle;serverNow?:number;observedAt?:number;onRefresh?:()=>Promise<boolean>;observationOwner?:string;companionActions?:boolean;onPanel?:(name:"life"|"mulch"|"reserve"|"mix"|"companions")=>void;onWater?:()=>void;onResume?:()=>void;onHealth?:()=>void;disabled?:boolean};
type Actor=KqBedWorm&{key:string;kind:Family;label:string;role:string;activity?:string;refuge?:boolean};
type Reading={key:string;actors:Actor[];populations?:Partial<Record<Family,KqBedColony>>;pressure?:string|null;scene:KqEcosystemScene;spatial:ReturnType<typeof kqBedSpatial>;cycleCount:number;reserve:number;pending:KqLivingBed["feedSource"];phase:string|null;observedAt:number;recentWater?:string;wetBands?:readonly number[]};
const bounded=(cam:Camera):Camera=>({zoom:cam.zoom,x:clamp(cam.x,W/(2*cam.zoom),W-W/(2*cam.zoom)),y:clamp(cam.y,H/(2*cam.zoom),H-H/(2*cam.zoom))});
function reading(props:BedProps):Reading{
 const {bed,zoneId,running,stage,cycle,serverNow,observedAt}=props;
 const spatial=kqBedSpatial(bed,zoneId);
 const growth=kqBedVisualGrowth(running,cycle,serverNow,stage);
 const habitat=bed.colonies?.habitat;
 const pressure=habitat?.active?(habitat.pressure==="dry"?"sol trop sec":habitat.pressure==="air"?"manque d’air":null):null;
 const populations=bed.colonies?{worms:bed.colonies.worms,springtails:bed.colonies.springtails,woodlice:bed.colonies.woodlice}:undefined;
 const observation=bed.colonies?.observation;
 const actors:Actor[]=[];
 for(const guild of KQ_BED_WORM_GUILDS){
  if(observation?.[guild]&&observation[guild]!=="tracked")continue;
  for(const a of habitat?.wormLife?.[guild]?.animals??[]) actors.push({...a,key:`${guild}:${a.id}`,kind:"worms",label:KQ_BED_WORM_LABELS[guild].name,role:KQ_BED_WORM_LABELS[guild].role});
 }
 for(const kind of ["springtails","woodlice"] as const){
  if(observation?.[kind]&&observation[kind]!=="tracked")continue;
  for(const a of habitat?.arthropodLife?.[kind]?.animals??[]) actors.push({...a,key:`${kind}:${a.id}`,kind,label:labels[kind],role:roles[kind],refuge:a.activity==="refuge",activity:a.activity==="refuge"?"À l’abri dans le sol.":a.activity==="fragment"?"Fragmente la litière.":"Explore la matière organique."});
 }
 const trackedIds=(kind:Family)=>actors.filter(a=>a.kind===kind).map(a=>a.key);
 const ids={worms:habitat?.wormLife||observation?trackedIds("worms"):undefined,springtails:habitat?.arthropodLife?.springtails||observation?.springtails?trackedIds("springtails"):undefined,woodlice:habitat?.arthropodLife?.woodlice||observation?.woodlice?trackedIds("woodlice"):undefined};
 const fungal=habitat?.mycelium?Math.max(...habitat.mycelium)/24:spatial.fungi==="active"?1:spatial.fungi==="forming"?.52:spatial.fungi==="slowed"?.28:0;
 const gallerySegments=habitat?.gallerySegments?.slice(0,24);
 const actorTunnels:Record<string,KqBedGallerySegment>={};
 for(const g of gallerySegments??[]){
  if(g.actorId===undefined||g.open<.33)continue;
  const id=`${g.guild}:${g.actorId}`,actor=actors.find(a=>a.key===id);
  if(actor&&actor.layer===kqBedLayerAt(125+(g.y1+(g.y2-g.y1)*g.open*.85)*395))actorTunnels[id]=g;
 }
 const scene:KqEcosystemScene={seed:spatial.seed,moisture:spatial.water===null?undefined:spatial.water/100,roots:growth?.primary??0,branches:growth?.branch(3,30)??0,shoot:growth?.shoot??0,
   mulch:spatial.cover,decay:spatial.decay??undefined,fungi:fungal,actorIds:ids,
   actorLayers:Object.fromEntries(actors.map(a=>[a.key,a.layer])),
   actorRefuge:Object.fromEntries(actors.filter(a=>a.refuge).map(a=>[a.key,true])),
   actorMotion:Object.fromEntries(actors.map(a=>[a.key,Math.max(.22,a.health/100)])),
   gallerySegments,actorTunnels,companions:bed.companions,
   releaseOrigins:Object.fromEntries(Object.entries(bed.faunaPlacements??{}).map(([kind,p])=>[kind,{
    x:p.x,y:125+395*(p.y===undefined?[.12,.43,.75][p.layer]:p.y/1000),layer:p.layer,
    seconds:kqBedObservationSeconds(Date.parse(p.introducedAt)||0),
   }])) ,
   galleryDepths:habitat?.galleries?[habitat.galleries.top,habitat.galleries.mid,habitat.galleries.deep]:undefined,
   worms:ids.worms?.length??spatial.counts.worms,springtails:ids.springtails?.length??spatial.counts.spring,woodlice:ids.woodlice?.length??spatial.counts.wood,
   activity:spatial.activity,
   mix:bed.mix?.dosage,zones:spatial.cells.map(c=>({moisture:c.wet??undefined,activity:c.activity??undefined,food:c.food??undefined,gallery:c.gallery,compact:c.compact??undefined,mycelium:c.mycelium??undefined}))};
 const key=JSON.stringify([bed.revision,bed.cycles,bed.reserve,bed.feedReadyAt,bed.mulch,bed.mulchNutrients,bed.companions,bed.companionLitter,bed.faunaPlacements,habitat,populations,observation,growth?.phase]);
 return {key,scene,spatial,populations,pressure,actors,cycleCount:bed.cycles,reserve:bed.reserve,pending:bed.feedReadyAt?bed.feedSource:null,phase:growth?.label??null,observedAt:observedAt??serverNow??0,recentWater:kqBedRecentWater(bed.timeline,observedAt??serverNow??0)};
}
export function KqBedEcosystem(props:BedProps){
 const {bed,zoneId,running,stage,cycle,serverNow,observedAt,onRefresh,companionActions,observationOwner,onPanel,onWater,onResume,onHealth,disabled,previewMulch,animatePreview,renderActions,actionLocked,onCancelAction,actionNotice,onCutawayExit}=props;
 const latest=useMemo(()=>reading({bed,zoneId,running,stage,cycle,serverNow,observedAt}),[bed,zoneId,running,stage,cycle,serverNow,observedAt]);
 const [record,setRecord]=useState<{owner:string|undefined;readings:Reading[]}>({owner:observationOwner,readings:[]});
 const history=record.owner===observationOwner?record.readings:[];
 const preview=useRef<HTMLCanvasElement>(null);
 const stored=useRef<{owner:string;key:string}|null>(null);
 useEffect(()=>{
  let stopped=false;
  const frame=requestAnimationFrame(()=>{
   const fallback=()=>{if(!stopped)setRecord(old=>{
    const past=old.owner===observationOwner?old.readings:[];
    return past.at(-1)?.key===latest.key?old:{owner:observationOwner,readings:[...past,latest].slice(-12)};
   });};
   if(!observationOwner||!crypto.subtle||!(latest.observedAt>0)){fallback();return;}
   if(stored.current?.owner===observationOwner&&stored.current.key===latest.key)return;
   void crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([observationOwner,zoneId]))).then(digest=>{
    if(stopped)return;
    const key="kq-bed-receipts-v2-"+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
    const raw=localStorage.getItem(key);
    const parsed:unknown=raw&&raw.length<=250000?JSON.parse(raw):null;
    const kept=Array.isArray(parsed)?parsed.filter((v):v is Reading=>!!v&&typeof v.key==="string"&&
      v.scene?.seed===latest.scene.seed&&v.spatial?.cells?.length===24&&Array.isArray(v.actors)&&
      Number.isFinite(v.observedAt)&&v.observedAt<=latest.observedAt&&v.observedAt>=latest.observedAt-14*86400000&&
      Number.isFinite(v.cycleCount)&&v.cycleCount<=latest.cycleCount).slice(-11):[];
    const past=kept.at(-1)?.key===latest.key?kept.slice(0,-1):kept;
    const readings=[...past,latest];
    let encoded=JSON.stringify(readings);
    while(encoded.length>250000&&readings.length>1){readings.shift();encoded=JSON.stringify(readings);}
    if(encoded.length<=250000)localStorage.setItem(key,encoded);
    stored.current={owner:observationOwner,key:latest.key};
    setRecord({owner:observationOwner,readings});
   }).catch(fallback);
  });
  return ()=>{stopped=true;cancelAnimationFrame(frame);};
 },[latest,observationOwner,zoneId]);
 const [active,setActive]=useState(false),[paused,setPaused]=useState(false),[clean,setClean]=useState(false),[overlay,setOverlay]=useState(false);
 const [freshness,setFreshness]=useState<"reading"|"unavailable"|null>(null);
 useEffect(()=>{
  if(!active||!onRefresh)return;
  let stopped=false,fetching=false,last=0;
  const refresh=async(force=false)=>{
   if(stopped||fetching||document.hidden||(!force&&Date.now()-last<15_000))return;
   fetching=true;last=Date.now();setFreshness("reading");
   try{const ok=await onRefresh();if(!stopped)setFreshness(ok?null:"unavailable");}
   catch{if(!stopped)setFreshness("unavailable");}
   finally{fetching=false;}
  };
  void refresh();
  const focus=()=>void refresh();
  const foreground=()=>{if(!document.hidden)void refresh(true);};
  window.addEventListener("focus",focus);
  document.addEventListener("visibilitychange",foreground);
  const cadence=window.setInterval(focus,90_000);
  return ()=>{stopped=true;clearInterval(cadence);window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",foreground);};
 },[active,onRefresh]);
 const [view,setView]=useState(initial),[previous,setPrevious]=useState<Camera|null>(null);
 const [interventions,setInterventions]=useState(false);
 const [actionPanel,setActionPanel]=useState<InternalBedPanel|null>(null);
 const [locating,setLocating]=useState<{surface:boolean;apply:(point:KqBedPlacement)=>void}|null>(null);
 const [locationError,setLocationError]=useState("");
 const [keyboardX,setKeyboardX]=useState(500),[keyboardLayer,setKeyboardLayer]=useState<0|1|2>(1);
 const [pin,setPin]=useState<KqBedPlacement|null>(null);
 const placementFocus=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(locating)placementFocus.current?.focus({preventScroll:true});},[locating]);
 const locate:KqCutawayTools["locate"]=(surface,apply)=>{
  setLocationError("");setPin(null);setLocating({surface,apply});
 };
 function acceptSite(point:KqBedPlacement){
  if(!locating)return;
  setPin(point);setLocating(null);setLocationError("");locating.apply(point);
 }
 const [live,setLive]=useState<{id:string;action:string}|null>(null);
 const [picked,setPicked]=useState<KqEcosystemHit|null>(null),[tracked,setTracked]=useState<string|null>(null);
 const [journal,setJournal]=useState(false);
 const [cell,setCell]=useState<number|null>(null),[replay,setReplay]=useState<number|null>(null),[playingHistory,setPlayingHistory]=useState(false);
 const titleId=useId(), journalId=useId(),handoff=useRef(false);
 const journalOpener=useRef<HTMLButtonElement>(null),journalHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(journal)journalHeading.current?.focus();},[journal]);
 const dialog=useRef<HTMLDialogElement>(null), canvas=useRef<HTMLCanvasElement>(null), trigger=useRef<HTMLButtonElement>(null);
 const playedWater=useRef<string|undefined>(undefined);
 const hits=useRef<KqEcosystemHit[]>([]), moving=useRef<Map<number,Point>>(new Map()), transform=useRef({scale:1,x:0,y:0}), lastCam=useRef(initial);
 const gesture=useRef<{start:Point;cam:Camera;span:number;changed:boolean}|null>(null);
 const focused=useRef({view,tracked,overlay,cell,picked,paused,clean,pin}), current=useRef(latest), requestDraw=useRef<()=>void>(()=>{});
 const chosen=replay===null?latest:history[replay]??latest;
 const [reduced,setReduced]=useState(false),[allowMotion,setAllowMotion]=useState(false);
 const still=reduced&&!allowMotion;
 useEffect(()=>{const m=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(m.matches);update();m.addEventListener("change",update);return ()=>m.removeEventListener("change",update);},[]);
 const liveScene=useMemo(()=>previewMulch?{...latest.scene,mulch:previewMulch,decay:0}:latest.scene,[latest.scene,previewMulch]);
 // The candidate cover is a paint-only preview. Recorded readings still use latest.scene.
 useEffect(()=>{
  const target=preview.current,ctx=target?.getContext("2d",{alpha:false});
  if(!target||!ctx)return;
  const renderer=createKqEcosystemRenderer(()=>renderer.draw(ctx,liveScene,kqBedObservationSeconds(Date.now())));
  ctx.setTransform(target.width/W,0,0,target.height/H,0,0);
  renderer.draw(ctx,liveScene,kqBedObservationSeconds(Date.now()));
  if(!animatePreview||still||active){return ()=>renderer.dispose();}
  let frame=0,last=0;
  const tick=(t:number)=>{
   if(t-last>=50){renderer.draw(ctx,liveScene,kqBedObservationSeconds(Date.now()));last=t;}
   frame=requestAnimationFrame(tick);
  };
  const observer=new IntersectionObserver(([entry])=>{
   cancelAnimationFrame(frame);frame=0;
   if(entry?.isIntersecting){last=0;frame=requestAnimationFrame(tick);}
  });
  observer.observe(target);
  return ()=>{observer.disconnect();cancelAnimationFrame(frame);renderer.dispose();};
 },[liveScene,animatePreview,still,active]);
 const shownScene=replay===null?liveScene:chosen.scene;
 const earlier=history.filter(reading=>reading.key!==latest.key).at(-1);
 const timeline=bed.timeline;
 const events=useMemo(()=>getKqBedTimelineEvents(timeline),[timeline]);
 const passage=useMemo(()=>getKqBedWaterPassage(events),[events]);
 const wetBands=useMemo(()=>passage?.at===latest.recentWater?
  passage?.rows.map(layer=>layer.after-layer.before):undefined,[latest.recentWater,passage]);
 const seenGallery=earlier?.scene.gallerySegments, latestGallery=latest.scene.gallerySegments;
 const extended=seenGallery&&latestGallery?latestGallery.filter(g=>{const old=seenGallery.find(segment=>segment.id===g.id);return old?g.progress>old.progress:!g.inherited&&g.progress>0;}).length:0;
 const newlyFlowering=latest.scene.companions?.filter(p=>p.stage==="flowering"&&earlier?.scene.companions?.some(old=>old.id===p.id&&old.stage!=="flowering"))??[];

 useEffect(()=>{
  if(!picked||replay!==null)return;
  const departed=picked.kind==="companion"?!latest.scene.companions?.some(p=>"companion:"+p.id===picked.id):
   isFamily(picked.kind)&&picked.id.includes(":")&&!latest.actors.some(a=>a.key===picked.id);
  if(!departed)return;
  const frame=requestAnimationFrame(()=>{setPicked(null);setTracked(null);});
  return ()=>cancelAnimationFrame(frame);
 },[latest,picked,replay]);
 useEffect(()=>{focused.current={view,tracked,overlay,cell,picked,paused,clean,pin:interventions?pin:null};current.current={...chosen,scene:shownScene,wetBands,recentWater:replay===null&&kqBedRecentWater(bed.timeline,Date.now())===chosen.recentWater?chosen.recentWater:undefined};requestDraw.current();},[view,tracked,overlay,cell,picked,paused,chosen,shownScene,clean,replay,bed.timeline,wetBands,interventions,pin]);
 useEffect(()=>{
  if(!active||!playingHistory||replay===null)return;
  if(replay>=history.length-1)return;
  const t=window.setTimeout(()=>{
   if(replay+1>=history.length-1)setPlayingHistory(false);
   setReplay(i=>i===null?null:Math.min(i+1,history.length-1));
  },1050);
  return ()=>clearTimeout(t);
 },[active,playingHistory,replay,history.length]);
 useEffect(()=>{
  if(!active)return;
  const el=canvas.current;
  const ctx=el?.getContext("2d",{alpha:false});
  if(!el||!ctx)return;
  el.focus({preventScroll:true});
  const renderer=createKqEcosystemRenderer(()=>wake());
  let seconds=kqBedObservationSeconds(Date.now()),last=0,raf=0,lastWetFrom=-Infinity,lastTextAt=0,lastText="";
  const wake=()=>{if(!raf&&!document.hidden)raf=requestAnimationFrame(loop);};
  const refresh=()=>{
   const r=el.getBoundingClientRect(), dpr=Math.min(devicePixelRatio,1.5);
   const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
   if(el.width!==w||el.height!==h){el.width=w;el.height=h;wake();}
  };
  const rect=new ResizeObserver(refresh);
  rect.observe(el);
  const loop=(t:number)=>{
   raf=0;if(document.hidden)return;
   const f=focused.current,next=current.current;
   const recent=next.recentWater;
   const waterKey=recent?`${observationOwner??""}:${zoneId}:${recent}`:undefined;
   if(waterKey&&waterKey!==playedWater.current){playedWater.current=waterKey;lastWetFrom=seconds;}
   if(last&&!f.paused&&!still)seconds+=Math.min(.055,(t-last)/1000);
   last=t;
   const target=f.tracked?hits.current.find(x=>x.id===f.tracked):null;
   const s=Math.min(el.width/W,el.height/H)*f.view.zoom;
   // The dossier sits beside the subject in landscape, below it in portrait.
   // Allow the existing matte under the cutaway rather than hiding deep fauna.
   const beside=el.width>el.height;
   const shift=beside&&!f.clean?(f.picked&&f.picked.x<W/2?1:-1)*.18*el.width/s:0;
   const camera=target?{
    zoom:f.view.zoom,x:bounded({...f.view,x:target.x+shift}).x,
    y:target.y+(!beside&&!f.clean ? .10*el.height/s : 0)
   }:f.view;
   lastCam.current=camera;
   const ox=el.width/2-s*camera.x,oy=el.height/2-s*camera.y;
   transform.current={scale:s,x:ox,y:oy};
   ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#101b15";ctx.fillRect(0,0,el.width,el.height);
   ctx.setTransform(s,0,0,s,ox,oy);
   hits.current=renderer.draw(ctx,seconds-lastWetFrom<2.8&&!f.paused&&!still?{...next.scene,wetPulse:clamp((seconds-lastWetFrom)/2.8,0,1),wetBands:next.wetBands}:next.scene,seconds,camera.zoom,f.picked?.id);
   // A selected animal may enter the representative sample on this frame.
   if(f.overlay)for(const origin of Object.values(next.scene.releaseOrigins??{})){
    ctx.save();ctx.translate(origin.x,origin.y);ctx.rotate(Math.PI/4);ctx.strokeStyle="#c7d7a2";ctx.lineWidth=2/camera.zoom;
    ctx.strokeRect(-5/camera.zoom,-5/camera.zoom,10/camera.zoom,10/camera.zoom);ctx.restore();
   }
   if(f.pin){
    const y=f.pin.y!==undefined?125+f.pin.y*.395:f.pin.layer===0?122:125+395*(f.pin.layer+.5)/3;
    ctx.save();ctx.beginPath();ctx.arc(f.pin.x,y,12/camera.zoom,0,Math.PI*2);
    ctx.strokeStyle="#f4d284";ctx.lineWidth=2/camera.zoom;ctx.stroke();
    ctx.beginPath();ctx.arc(f.pin.x,y,3/camera.zoom,0,Math.PI*2);ctx.fillStyle="#f4d284";ctx.fill();ctx.restore();
   }
   if(!target&&f.tracked&&hits.current.some(x=>x.id===f.tracked))wake();
   if(f.overlay&&f.cell!==null){
    const c=next.spatial.cells[f.cell];
    if(c){const x=c.x*W,y=125+c.y*(H-125);ctx.strokeStyle="#f1d78c";ctx.lineWidth=2/camera.zoom;ctx.setLineDash([6/camera.zoom,4/camera.zoom]);ctx.strokeRect(x-W/16,y-(H-125)/6,W/8,(H-125)/3);ctx.setLineDash([]);}
   }
   if(f.picked){
    const hit=hits.current.find(a=>a.id===f.picked?.id);
    if(hit){
     ctx.strokeStyle="#f4d284";ctx.lineWidth=2/camera.zoom;ctx.beginPath();ctx.arc(hit.x,hit.y,Math.max(9,17/camera.zoom),0,Math.PI*2);ctx.stroke();
    }
    const action=hit?.action??"Hors de vue dans ce relevé.";
    const key=f.picked.id+":"+action;
    if(key!==lastText&&(t-lastTextAt>280||!f.picked.action||f.paused||still||!lastText.startsWith(f.picked.id+":"))){
     lastText=key;lastTextAt=t;setLive({id:f.picked.id,action});
    }
   }else lastText="";

   if(!f.paused&&!still)wake();
   else last=0;
  };
  const visibility=()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0;}else wake();};
  requestDraw.current=wake;
  refresh();wake();
  document.addEventListener("visibilitychange",visibility);
  return ()=>{requestDraw.current=()=>{};cancelAnimationFrame(raf);rect.disconnect();renderer.dispose();hits.current=[];document.removeEventListener("visibilitychange",visibility);};
 },[active,still,observationOwner,zoneId]);
 // The parent requests a return only after it has closed the watering view.
 // On a remount the dialog is rendered after the bed's new reading arrives.
 useEffect(()=>{
  if(!onResume||disabled)return;
  const frame=requestAnimationFrame(()=>{
   const cutaway=dialog.current;
   if(!cutaway?.isConnected||!trigger.current?.getClientRects().length)return;
   if(!cutaway.open){cutaway.showModal();setActive(true);}
   onResume();
  });
  return ()=>cancelAnimationFrame(frame);
 },[onResume,disabled]);
 const open=()=>{if(!dialog.current||dialog.current.open)return;dialog.current.showModal();setActive(true);};
 const close=()=>{if(!actionLocked)dialog.current?.close();};
 const finish=()=>{setActionPanel(null);setLocating(null);setPin(null);onCutawayExit?.();setActive(false);setJournal(false);setReplay(null);setInterventions(false);setPlayingHistory(false);setClean(false);if(!handoff.current)trigger.current?.focus();handoff.current=false;};
 function fromClient(x:number,y:number){const el=canvas.current!,rect=el.getBoundingClientRect();return {x:(x-rect.left)*el.width/rect.width,y:(y-rect.top)*el.height/rect.height};}
 function world(p:Point){const {scale,x,y}=transform.current;return {x:(p.x-x)/scale,y:(p.y-y)/scale};}
 function update(cam:Camera){setView(bounded(cam));setTracked(null);}
 function zoom(factor:number, center?:Point){
  const before=lastCam.current;const next=clamp(before.zoom*factor,1,maxZoom);
  if(next===before.zoom)return;
  setPrevious(before);update({zoom:next,x:center?center.x+(before.x-center.x)*before.zoom/next:before.x,y:center?center.y+(before.y-center.y)*before.zoom/next:before.y});
 }
 function pointerStart(e:PointerEvent<HTMLCanvasElement>){
  if(e.pointerType==="mouse"&&e.button!==0)return;
  e.currentTarget.setPointerCapture(e.pointerId);
  const p=fromClient(e.clientX,e.clientY);moving.current.set(e.pointerId,p);
  const [a,b]=moving.current.values();
  gesture.current=b?{start:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},cam:lastCam.current,span:Math.hypot(a.x-b.x,a.y-b.y),changed:true}:{start:p,cam:lastCam.current,span:0,changed:false};
 }
 function pointerMove(e:PointerEvent<HTMLCanvasElement>){
  const g=gesture.current;if(!g||!moving.current.has(e.pointerId))return;
  moving.current.set(e.pointerId,fromClient(e.clientX,e.clientY));const [a,b]=moving.current.values();
  const p=b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a;
  const scale=Math.min(canvas.current!.width/W,canvas.current!.height/H)*g.cam.zoom;
  const dx=(p.x-g.start.x)/scale,dy=(p.y-g.start.y)/scale;
  if(!g.changed&&Math.hypot(dx,dy)<7/g.cam.zoom)return;
  if(!g.changed)setPrevious(g.cam);
  g.changed=true;
  const next=clamp(g.cam.zoom*(b&&g.span>0?Math.hypot(a.x-b.x,a.y-b.y)/g.span:1),1,maxZoom);
  const anchor={x:g.cam.x+(g.start.x-canvas.current!.width/2)/scale,y:g.cam.y+(g.start.y-canvas.current!.height/2)/scale};
  const ratio=g.cam.zoom/next;
  update({zoom:next,x:anchor.x+(g.cam.x-dx-anchor.x)*ratio,y:anchor.y+(g.cam.y-dy-anchor.y)*ratio});
 }
 function pointerEnd(e:PointerEvent<HTMLCanvasElement>,cancelled=false){
  const g=gesture.current;moving.current.delete(e.pointerId);
  if(moving.current.size){const p=moving.current.values().next().value as Point;gesture.current={start:p,cam:lastCam.current,span:0,changed:true};return;}
  gesture.current=null;
  if(cancelled||!g||g.changed)return;
  if(actionLocked)return;
  setJournal(false);
  const {x,y}=world(fromClient(e.clientX,e.clientY));
  if(locating){
   if(x<60||x>940||(locating.surface?(y<75||y>157):(y<125||y>=520))){
    setLocationError(locating.surface?"Touche la surface, entre les deux bords du bac.":"Touche l’intérieur de la terre, entre les deux bords du bac.");return;
   }
   if(locating.surface)acceptSite({x:Math.round(x),layer:0});
   else{
    const depth=clamp(Math.floor((y-125)*1000/395),0,999);
    acceptSite({x:Math.round(x),layer:Math.floor(depth*3/1000) as 0|1|2,y:depth});
   }
   return;
  }
  const targets=hits.current.map(h=>({h,d:Math.hypot(h.x-x,h.y-y)})).sort((a,b)=>a.d-b.d);
  // Very small animals get a modest tap margin in overview, but nearby
  // material still wins unless the touch was actually on the inhabitant.
  const canvasScale=transform.current.scale;
  const pixels=canvas.current!.width/canvas.current!.getBoundingClientRect().width;
  const nearActor=targets.find(a=>isFamily(a.h.kind)&&a.d<Math.min(38,(12*pixels)/canvasScale));
  const nearest=nearActor??targets[0];
  if(nearest&&(nearActor||nearest.d<28/lastCam.current.zoom)){setInterventions(false);setPicked(nearest.h);setTracked(null);setCell(null);return;}
  if(x>=0&&x<=W&&y>=125&&y<=H){setInterventions(false);setCell(kqBedLayerAt(y)*8+clamp(Math.floor(x/W*8),0,7));setOverlay(true);setPicked(null);}
 }
 function keyboard(e:KeyboardEvent<HTMLCanvasElement>){
  if(e.key==="+"||e.key==="="||e.key==="-"){e.preventDefault();zoom(e.key==="-"?.70:1.43);return;}
  const offsets:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  const shift=offsets[e.key];if(!shift)return;
  e.preventDefault();const cam=lastCam.current;update({...cam,x:cam.x+shift[0]*80/cam.zoom,y:cam.y+shift[1]*80/cam.zoom});
 }
 const direct=(panel:InternalBedPanel)=>{
  if(renderActions){
   setActionPanel(panel);setInterventions(true);setPicked(null);setTracked(null);setOverlay(false);setJournal(false);return;
  }
  handoff.current=true;close();onPanel?.(panel);
 };
 const pickedActor=picked?chosen.actors.find(a=>a.key===picked.id):null;
 const pickedCompanion=picked?.kind==="companion"?chosen.scene.companions?.find(p=>"companion:"+p.id===picked.id):null;
 const namedOptions=chosen.actors;
 const namedGroups=[
  ...KQ_BED_WORM_GUILDS.map(guild=>({id:guild,label:KQ_BED_WORM_LABELS[guild].name,actors:namedOptions.filter(actor=>actor.key.startsWith(guild+":"))})),
  ...(["springtails","woodlice"] as const).map(kind=>({id:kind,label:labels[kind],actors:namedOptions.filter(actor=>actor.kind===kind)})),
 ].filter(group=>group.actors.length);
 const pickedPopulation=picked&&isFamily(picked.kind)?chosen.populations?.[picked.kind]:null;
 const selectedCell=cell===null?null:chosen.spatial.cells[cell];
 const habitat=bed.colonies?.habitat;
 const wormGroups=Object.values(habitat?.wormLife??{});
 const comparisons=compareKqBedTimelineCheckpoint(timeline?.checkpoint,{
  water:habitat?.waterExact??habitat?.water??undefined,
  worms:wormGroups.length===3?wormGroups.reduce((total,group)=>total+group.animals.length,0):undefined,
  springtails:habitat?.arthropodLife?.springtails?.animals.length,
  woodlice:habitat?.arthropodLife?.woodlice?.animals.length,
 });
 const checkpointDate=kqBedDate(timeline?.checkpoint?.at);
 const openDeviceReadings=()=>{setJournal(false);setReplay(0);setPlayingHistory(false);};
 const toggleJournal=()=>{
  setPicked(null);setTracked(null);setOverlay(false);setInterventions(false);setPlayingHistory(false);
  if(!timeline){setReplay(replay===null?0:null);return;}
  if(journal||replay!==null){setJournal(false);setReplay(null);return;}
  setReplay(null);setJournal(true);
 };

 const observedDate=chosen.observedAt>0 ? new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Paris"}).format(chosen.observedAt):null;
 return <>
  <button ref={trigger} className={css.open} type="button" onClick={open} aria-label="Ouvrir la coupe du bac en plein écran" disabled={disabled} data-sylvain-target="living-bed" data-bed-ecosystem-open><canvas ref={preview} width={480} height={250} aria-hidden="true" data-bed-cover={liveScene.mulch??"bare"} data-bed-cover-preview={!!previewMulch||undefined}/><span>Ouvrir la coupe</span></button>
  {previewMulch&&<small role="status" data-bed-mulch-preview>Aperçu non posé · {KQ_MULCH_LABELS[previewMulch]}</small>}
  <dialog ref={dialog} onClose={finish} onCancel={e=>{e.preventDefault();e.stopPropagation();if(locating){setLocating(null);return;}if(actionLocked){onCancelAction?.();return;}close();}} className={css.dialog} aria-labelledby={titleId} data-bed-ecosystem data-clean={clean||undefined}>
   {active&&<>
    <canvas className={css.canvas} ref={canvas} tabIndex={0} role="img" aria-label="Coupe animée du bac. Les flèches déplacent la vue après un zoom ; plus et moins règlent le zoom."
     onPointerDown={pointerStart} onPointerMove={pointerMove} onPointerUp={e=>pointerEnd(e)} onPointerCancel={e=>pointerEnd(e,true)} onKeyDown={keyboard}/>
    {!clean&&<div className={css.chrome}>
    <header className={css.top}>
     <div><h2 id={titleId}>Le bac vivant</h2><p>{replay===null?(chosen.phase??"Sol en repos"):"Relevé passé"}{replay===null&&previewMulch?` · Aperçu non posé : ${KQ_MULCH_LABELS[previewMulch]}`:chosen.spatial.cover? ` · ${KQ_MULCH_LABELS[chosen.spatial.cover]}`:""}</p></div>
     <div className={css.topActions}><button type="button" onClick={()=>setClean(true)} disabled={!!locating||!!actionLocked} aria-label="Masquer les commandes">Vue seule</button><button type="button" onClick={close} disabled={actionLocked} className={css.exit}>Fermer <span aria-hidden="true">×</span></button></div>
    </header>
    {freshness==="unavailable"&&replay===null&&<p className={css.freshness} role="status">Dernier relevé conservé. Nouvelle tentative automatique.</p>}
    <div className={css.viewTools}><div className={css.zoom} role="group" aria-label="Cadrage">
     <button type="button" aria-label="Zoom avant" onClick={()=>zoom(1.48)} disabled={view.zoom>=maxZoom}>+</button>
     <button type="button" aria-label="Zoom arrière" onClick={()=>zoom(1/1.48)} disabled={view.zoom<=1}>−</button>
     <button type="button" aria-label="Retour au cadrage précédent" disabled={!previous} onClick={()=>{if(previous){const cam=lastCam.current;update(previous);setPrevious(cam);}}}>↶</button>
    </div></div>
    <div className={css.dock}>
    {picked&&replay===null&&<aside className={css.note} data-opposite={picked.x<(tracked?W/2:view.x)||undefined} aria-label="Fiche de l’habitant">
      <div className={css.noteBody} key={picked.id} tabIndex={0}>
       {pickedActor?<article data-kq-individual={pickedActor.key}>
        <div className={css.dossierTitle}><strong>{pickedActor.label} · nº {pickedActor.id}</strong>
         <span data-kq-habitat-layer={pickedActor.layer}>Couche : {["Surface","Intermédiaire","Profonde"][pickedActor.layer]}.</span></div>
        <dl className={css.dossierFacts}>
         <div><dt>Âge et stade</dt><dd data-kq-individual-age>{kqBedDisplayAge(pickedActor.age)} · {pickedActor.stage==="adult"?"Adulte":"Juvénile"}</dd></div>
         <div><dt>Santé</dt><dd data-kq-individual-health>{pickedActor.health}/100</dd></div>
        </dl>
        <p data-kq-habitat-live><b>{pickedActor.activity?"Activité relevée":"Mouvement illustré"} :</b> {pickedActor.activity??(live?.id===picked.id?live.action:picked.action)}</p>
        <p><b>Fonction :</b> {pickedActor.role}</p>
       </article>:pickedCompanion?<article data-kq-companion-observed={pickedCompanion.id}>
         <strong>{KQ_BED_COMPANION_NAMES[pickedCompanion.species]}</strong>
         <p>{KQ_BED_COMPANION_STAGES[pickedCompanion.stage]} · {pickedCompanion.container==="pot"?"Pot séparé":"Bac partagé"}</p>
         <p>Couvert : {pickedCompanion.cover}/100 · Racines : {pickedCompanion.roots}/100</p>
         <p>{describeKqCompanionWater(pickedCompanion)}</p>
         {describeKqCompanionNeed(pickedCompanion)&&<p data-bed-companion-need>{describeKqCompanionNeed(pickedCompanion)}</p>}
       </article>:<>
        <strong>{picked.label}</strong>
        <p data-kq-habitat-live><b>{paused||still?"À l’arrêt":"En ce moment"} :</b> {live?.id===picked.id?live.action:picked.action}</p>
        {pickedPopulation&&<p data-kq-population><b>{populationStatus[pickedPopulation.status]}.</b> {pickedPopulation.points} / {pickedPopulation.capacity} points de colonie, pas un nombre d’individus.</p>}
        {isFamily(picked.kind)&&!pickedPopulation&&<p>Population non renseignée dans ce relevé.</p>}
        {picked.kind==="fungi"&&<p><b>{chosen.spatial.fungi?fungalStatus[chosen.spatial.fungi]:"Activité non renseignée"}.</b></p>}
        {chosen.pressure&&<p>Habitat : {chosen.pressure}.</p>}
        <p>{picked.kind==="mulch"&&previewMulch&&replay===null?"Aperçu visuel : aucun effet tant que ce paillage n’est pas posé.":roles[picked.kind]}</p>
        {isFamily(picked.kind)&&<small>Comportement illustré. Pas de fiche individuelle dans ce relevé.</small>}
       </>}
      </div>
      <div className={css.noteActions}>
      {!tracked&&<button type="button" onClick={()=>{const target=hits.current.find(a=>a.id===picked.id)??picked;setPrevious(lastCam.current);setView(bounded({x:target.x,y:target.y,zoom:Math.max(picked.kind==="springtails"?14:3,lastCam.current.zoom)}));setTracked(picked.id);}}>Voir de près</button>}
      {tracked&&<button type="button" onClick={()=>{setView(lastCam.current);setTracked(null);}}>Arrêter le suivi</button>}
      {onPanel&&replay===null&&(picked.kind!=="companion"||companionActions)&&<button type="button" onClick={()=>direct(picked.kind==="companion"?"companions":picked.kind==="mulch"?"mulch":picked.kind==="roots"?"reserve":"life")}>Actions<span className={css.longLabel}> du bac</span></button>}
      <button type="button" aria-label="Fermer l’observation" onClick={()=>{setPicked(null);setView(lastCam.current);setTracked(null);}}>×</button></div>
    </aside>}
    {overlay&&!picked&&replay===null&&<aside className={css.note} aria-label="Indices du sol"><div className={css.noteBody} tabIndex={0}><strong>{cell===null?"Indices du bac":`Couche : ${KQ_BED_WATER_LAYER_NAMES[Math.floor(cell/8)]}`}</strong>
      {chosen.spatial.waterByLayer?<p data-bed-water-profile>{KQ_BED_WATER_LAYER_NAMES.map((name,i)=><span key={name}>{i>0&&" · "}{cell!==null&&Math.floor(cell/8)===i?<strong>{name} {chosen.spatial.waterByLayer![i]}</strong>:`${name} ${chosen.spatial.waterByLayer![i]}`}</span>)} /100</p>:<p>Pas encore de relevé par couche.</p>}
      <p>Eau moyenne : {formatKqBedWaterIndex(chosen.spatial.waterReading??chosen.spatial.water)??"non relevée"} · Air du bac : {formatKqBedWaterIndex(chosen.spatial.air)??"non relevé"} <small>(indices sur 100)</small></p>
      {describeKqBedWaterContrast(chosen.spatial.waterByLayer)&&<p>{describeKqBedWaterContrast(chosen.spatial.waterByLayer)}</p>}
      {selectedCell&&<p>Le relevé vaut pour la couche entière. Les détails horizontaux sont illustrés.</p>}
      {Object.entries(bed.faunaPlacements??{}).length>0&&<p data-bed-release-sites>Dépôts enregistrés : {Object.entries(bed.faunaPlacements??{}).map(([kind,p])=>
       `${kind==="springtails"?"Collemboles":kind==="woodlice"?"Cloportes":KQ_BED_WORM_LABELS[kind as typeof KQ_BED_WORM_GUILDS[number]].name} · ${KQ_BED_WATER_LAYER_NAMES[p.layer]} à ${Math.round(p.x/10)} %`).join(" ; ")}.</p>}
      {bed.companionLitter?.fragments!==undefined&&<p data-bed-food-chain>Litière des compagnes : {bed.companionLitter.fresh} fraîche · {bed.companionLitter.fragments} fragmentée · {bed.companionLitter.processed} transformée. <small>Seule la matière transformée peut restituer de l’azote.</small></p>}
      {chosen.spatial.decay!==null&&<p>Paillage transformé : {Math.round(chosen.spatial.decay*100)} % · indice de jeu.</p>}
      {chosen.scene.galleryDepths&&<p data-bed-observed-galleries>Galeries (surface · milieu · fond) : {chosen.scene.galleryDepths.join(" · ")} · indices de jeu.</p>}
      {chosen.scene.gallerySegments&&<p data-bed-gallery-segments>{chosen.scene.gallerySegments.length} segments relevés · {chosen.scene.gallerySegments.filter(g=>g.open>0).length} ouverts au moins en partie.</p>}
      <p>Réserve : {chosen.reserve}/4{chosen.pending?` · ${chosen.pending==="residues"?"Résidus":"Lombricompost"} en transformation`:""}</p></div><div className={css.noteActions}>
      {replay===null&&running&&onWater&&<button type="button" onClick={()=>{handoff.current=true;close();onWater();}}>Arrosage</button>}
      {replay===null&&onPanel&&<button type="button" onClick={()=>direct("mulch")}>Paillage</button>}</div>
    </aside>}
    {journal&&<section id={journalId} aria-labelledby={journalId+"-title"} className={css.journal} data-bed-timeline>
      <div className={css.noteBody} tabIndex={0}>
       <h3 id={journalId+"-title"} ref={journalHeading} tabIndex={-1}>Journal du bac</h3>
       {passage?<div className={css.journalChanges} data-bed-water-passage>
        <strong>Dernier arrosage · {kqBedDate(passage.at)}</strong>
        <table className={css.waterPassage}>
         <caption>Humidité du sol · indices sur 100</caption>
         <thead><tr><th scope="col">Couche</th><th scope="col">Avant</th><th scope="col">Après</th></tr></thead>
         <tbody>{passage.rows.map(row=><tr key={row.name}><th scope="row">{row.name}</th>
          <td>{row.before}</td><td><strong>{row.after}</strong>{row.after!==row.before&&<span aria-label={`variation de ${row.after-row.before} points`}> ({row.after>row.before?"+":""}{row.after-row.before})</span>}</td></tr>)}</tbody>
        </table>
       </div>:events.some(event=>event.kind==="water")&&<p data-bed-water-no-pair>Pas de relevé avant/après pour le dernier arrosage. Les indices du bac montrent l’état actuel.</p>}
       <div className={css.journalContent} data-compared={comparisons.length>0||undefined}>
       {comparisons.length>0&&<div className={css.journalChanges} data-bed-timeline-changes>
        <strong>Depuis l’enregistrement du {checkpointDate}</strong>
        <ul>{comparisons.map(line=><li key={line}>{line}</li>)}</ul>
        <small>Heure du changement inconnue.</small>
       </div>}
       {(extended>0||newlyFlowering.length>0)&&<div className={css.journalChanges}>
         <strong>Depuis le relevé précédent sur cet appareil</strong>
         {extended>0&&<p>Galeries prolongées : {extended} {extended===1?"segment":"segments"}.</p>}
         {newlyFlowering.length>0&&<p>Floraison observée : {newlyFlowering.map(p=>KQ_BED_COMPANION_NAMES[p.species]).join(", ")}.</p>}
         <small>Heure de ces changements inconnue.</small>
       </div>}
       {events.length===0?<p>Aucun événement enregistré pour ce bac.</p>:<ol data-bed-timeline-events>
        {events.map((event,i)=><li key={event.at+event.kind+i}><time dateTime={event.at}>{event.from&&kqBedDate(event.from)?`${kqBedDate(event.from)} → `:""}{kqBedDate(event.at)}</time><span>{describeKqBedTimelineEvent(event)}</span></li>)}
       </ol>}
       </div>
       <small>Événements enregistrés dans la partie, sur tous les appareils · heures de Paris.</small>
      </div>
      <div className={css.noteActions}>
       <button type="button" onClick={openDeviceReadings}>Relevés de cet appareil</button>
       <button type="button" aria-label="Fermer le journal" onClick={()=>{setJournal(false);journalOpener.current?.focus();}}>Fermer</button>
      </div>
    </section>}
    {replay!==null&&<section aria-label="Rejouer les relevés" className={css.history}>
      <strong>{history.length<2?"Un seul relevé pour l’instant":`Relevé ${replay+1}/${history.length}`}</strong>
      {observedDate&&<span>{observedDate} · Paris</span>}
      <input type="range" min={0} max={Math.max(0,history.length-1)} value={replay} aria-label="Relevé du bac" onChange={e=>{setPlayingHistory(false);setReplay(+e.target.value);}}/>
      <button type="button" disabled={history.length<2} onClick={()=>{if(replay>=history.length-1)setReplay(0);setPlayingHistory(v=>!v);}}>{playingHistory?"Arrêter":"Rejouer"}</button>
      {timeline&&<button type="button" onClick={()=>{setReplay(null);setPlayingHistory(false);setJournal(true);}}>Retour au journal</button>}
      <small>Relevés du bac reçus par cet appareil. Aucun jour de jeu n’avance.</small>
    </section>}
    {interventions&&actionPanel&&renderActions&&<section hidden={!!locating} className={css.actionPanel} aria-label="Actions dans la coupe" data-cutaway-action-panel>
      <header><button type="button" disabled={actionLocked} aria-label="Retour au menu Agir" onClick={()=>{setActionPanel(null);setPin(null);}}>← Agir</button>
       <strong>{{life:"Habitants",mulch:"Paillage",reserve:"Réserve et apports",companions:"Plantes compagnes",mix:"Mélange et entretien"}[actionPanel]}</strong></header>
      <div className={css.noteBody} tabIndex={0}>{actionNotice&&<p role="status">{actionNotice}</p>}{renderActions(actionPanel,{locate})}</div>
    </section>}
    {locating&&<section className={css.placePanel} aria-label="Choisir le point de placement" data-cutaway-placement>
      <strong>{locating.surface?"Touche la surface pour planter.":"Touche la terre où déposer les habitants."}</strong>
      {locationError&&<span role="alert">{locationError}</span>}
      <details><summary>Choisir sans toucher la coupe</summary>
       <label>Depuis la gauche : {Math.round(keyboardX/10)} % <input ref={placementFocus} type="range" min={60} max={940} step={10} value={keyboardX} onChange={e=>setKeyboardX(+e.target.value)}/></label>
       {!locating.surface&&<label>Couche <select value={keyboardLayer} onChange={e=>setKeyboardLayer(+e.target.value as 0|1|2)}>
        <option value={0}>Surface</option><option value={1}>Milieu</option><option value={2}>Fond</option></select></label>}
       <button type="button" onClick={()=>acceptSite({x:keyboardX,layer:locating.surface?0:keyboardLayer})}>Choisir ce point</button>
      </details><button type="button" onClick={()=>{setLocating(null);setLocationError("");}}>Annuler le placement</button>
    </section>}
    {interventions&&!actionPanel&&<aside className={css.note} aria-label="Intervenir dans le bac">
      <div className={css.noteBody} tabIndex={0}><strong>Intervenir dans ce bac</strong><p>Vérifie le coût, le temps et les prérequis avant de confirmer.</p></div>
      <div className={css.noteActions}>
       {(onPanel||renderActions)&&<><button type="button" onClick={()=>direct("mulch")}>Paillage</button><button type="button" onClick={()=>direct("reserve")}>Nutrition</button><button type="button" onClick={()=>direct("life")}>Habitants</button>{companionActions&&<button type="button" onClick={()=>direct("companions")}>Plantes compagnes</button>}{renderActions&&<button type="button" onClick={()=>direct("mix")}>Entretien</button>}</>}
       {onWater&&running&&<button type="button" onClick={()=>{handoff.current=true;close();onWater();}}>Arroser</button>}{!running&&renderActions&&<button type="button" onClick={()=>direct("life")}>Arrosage au repos</button>}
       {onHealth&&running&&<button type="button" onClick={()=>{handoff.current=true;close();onHealth();}}>Soins</button>}
      </div>
    </aside>}
    <footer className={css.bottom}>
     <button className={css.motion} type="button" onClick={()=>{if(still){setAllowMotion(true);setPaused(false);}else setPaused(v=>!v);}} aria-pressed={paused||still}>{still?"Animer":paused?"Reprendre":"Pause"}</button>
     <button type="button" onClick={()=>{setOverlay(v=>!v);setJournal(false);setReplay(null);setPlayingHistory(false);setInterventions(false);setPicked(null);setTracked(null);}} aria-pressed={overlay} disabled={!!locating||!!actionLocked}>Indices</button>
     <label className={css.select}><span className={css.sr}>Observer un habitant ou une matière</span><select disabled={!!locating||!!actionLocked} value={(pickedActor?pickedActor.key:picked?.kind==="companion"||picked?.kind==="gallery"?picked.id:picked?.kind)??""} onChange={e=>{const value=e.target.value;const target=hits.current.find(h=>h.id===value||h.kind===value);
       const actor=namedOptions.find(a=>a.key===value);
       setPicked(target??(actor?{id:actor.key,kind:actor.kind,label:actor.label,x:W/2,y:H/2,action:"Observation en cours…",detail:""}:null));setInterventions(false);setTracked(null);setOverlay(false);setJournal(false);}}>
       <option value="">Observer…</option>{namedGroups.map(group=><optgroup key={group.id} label={group.label}>{group.actors.map(a=><option key={a.key} value={a.key}>{a.label} · nº {a.id}</option>)}</optgroup>)}
       {!!chosen.scene.companions?.length&&<optgroup label="Plantes compagnes">{chosen.scene.companions.map(p=><option key={p.id} value={"companion:"+p.id}>{KQ_BED_COMPANION_NAMES[p.species]} · {kqBedPlantPositionLabel(p)}</option>)}</optgroup>}
       {!!chosen.scene.gallerySegments?.length&&<optgroup label="Galeries">{chosen.scene.gallerySegments.map(g=><option key={g.id} value={"gallery:"+g.id}>Passage {g.id}{g.inherited?" · hérité":""}</option>)}</optgroup>}
       {Object.entries(labels).filter(([v])=>v!=="companion"&&v!=="gallery"&&!namedOptions.some(a=>a.kind===v)).map(([v,name])=><option key={v} value={v} disabled={v==="worms"?!chosen.scene.worms:v==="springtails"?!chosen.scene.springtails:v==="woodlice"?!chosen.scene.woodlice:v==="fungi"?!chosen.scene.fungi:v==="roots"?!chosen.scene.roots:!shownScene.mulch}>{name}</option>)}
     </select></label>
     {(renderActions||onPanel||onWater||onHealth)&&<button type="button" disabled={!!locating||!!actionLocked} aria-pressed={interventions} onClick={()=>{setActionPanel(null);setPin(null);setInterventions(v=>!v);setJournal(false);setReplay(null);setPlayingHistory(false);setOverlay(false);setPicked(null);setTracked(null);}}>Agir</button>}
     <button type="button" ref={journalOpener} disabled={!!locating||!!actionLocked} aria-pressed={journal||replay!==null} onClick={toggleJournal}>{timeline?"Journal":"Relevés"}</button>
    </footer>
    </div></div>}
    {clean&&<><h2 id={titleId} className={css.sr}>Le bac vivant</h2><button autoFocus className={css.restore} type="button" onClick={()=>setClean(false)}>Afficher les commandes</button></>}
   </>}
  </dialog>
 </>;
}
