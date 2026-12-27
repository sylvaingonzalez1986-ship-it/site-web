"use client";
import {useKqBedCare,type KqBedCareRenderer} from "./useKqBedCare";
import type {useWarehousePreparations} from "./useWarehousePreparations";
import {kqBedUptake,kqBedCompanionUptake} from "./kq-bed-uptake";
import {drawMineralisation} from "./kq-bed-meals";
import {kqBedArtHour} from "./kq-v3-lumiere";
import {drawZoneOlla} from "./drawZoneOlla";
import type {KqZoneOlla} from "@/lib/kq-medium-recipes";
import {getKqBedLitterActivity} from "@/lib/kq-bed-litter-activity";
import {getKqBedNutrientRoute,kqBedFlowPhases,KQ_BED_FLOW_PHASE_MS,type KqBedNutrientPhase,type KqBedNutrientReading,type KqBedNutrientRoute} from "@/lib/kq-bed-nutrient-route";
import {isKqBedFoodWeb,kqMicrobialActivity} from "@/lib/kq-bed-food-web";
import {kqBedFaunaSize,kqBedReleaseOrigin,kqBedReleasePoint} from "@/lib/kq-bed-fauna-visual";
import {useEffect,useId,useMemo,useRef,useState,type PointerEvent,type KeyboardEvent,type ReactNode} from "react";
import {KQ_BED_WORM_GUILDS,KQ_BED_WORM_LABELS,type KqBedColony,type KqBedPopulationGroup,type KqLivingBed,type KqBedWorm} from "@/lib/kq-medium-recipes";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {openingPlantFrame} from "./kq-plant-habit-frame";
import {KqBedPlantAge} from "./KqBedPlantAge";
import {KqPlantCare,usePlantCanopy} from "./KqPlantCare";
import {kqBedCanopyFrame,kqBedCanopyLayout} from "./kq-bed-canopy";
import {kqCutawayBounds,kqCutawayMinimum,kqCutawayPreset,kqCutawayScale,kqCutawayTrainingPreset,type KqCutawayCamera,type KqCutawayView} from "./kq-bed-cutaway-camera";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {kqBedLeafPattern,kqBedLeafCaption} from "@/lib/kq-bed-leaf-pattern";
import {kqBedFoliage} from "@/lib/kq-bed-foliage";
import {getKqBedRootDiagnosis,type KqRootDiagnosis} from "@/lib/kq-bed-root-diagnosis";
import {KqBedRootDiagnosis} from "./KqBedRootDiagnosis";
import {KQ_BED_WATER_LAYER_NAMES} from "@/lib/kq-bed-water-reading";
import {KqBedLayerReading} from "./KqBedLayerReading";
import {describeKqCompanionNeed,describeKqCompanionWater,kqBedPlantPositionLabel,KQ_BED_COMPANION_NAMES,KQ_BED_COMPANION_STAGES,type KqBedPlacement} from "@/lib/kq-bed-companions";
import {kqBedDisplayAge,kqBedObservationSeconds,kqBedRecentWater} from "@/lib/kq-bed-observation-clock";
import {kqBedSpatial} from "@/lib/kq-bed-spatial";
import {compareKqBedTimelineCheckpoint,getKqBedTimelineEvents,getKqBedWaterPassage,kqBedDate} from "@/lib/kq-bed-timeline-reading";
import {KQ_MULCH_LABELS,type KqMulchCode} from "@/lib/kq-bed-mulch";
import {createKqEcosystemRenderer,kqBedLayerAt,type KqEcosystemScene,type KqEcosystemHit} from "./kq-bed-ecosystem-render";
import {KqBedHealthBadge} from "./KqBedHealthBadge";
import {KqBedPbiPlacement} from "./KqBedPbiPlacement";
import type {KqPbiPlacement} from "@/lib/kq-pbi-placement";
import {KQ_PBI_STAGES} from "@/lib/kq-pbi-cohort";
import {KQ_PBI_FEEDING,describeKqPbiAction,describeKqBedPbiEnd,type KqBedPbiRelease,KQ_BED_PBI_SPECIES,KQ_BED_PBI_STATUS} from "@/lib/kq-bed-pbi-reading";
import {KqBedResourceReading,kqBedRootTransfer} from "./KqBedResourceReading";
import {ChevronLeft,ChevronRight,Pause,Play,Sprout} from "lucide-react";
import {KqBedLifeMenu} from "./KqBedLifeMenu";
import {KqBedAirPanel} from "./KqBedAirPanel";
import {KqBedDashboard} from "./KqBedInstruments";
import type {KqNutritionLinks} from "./KqBedNutritionPanel";
import {getKqDialReadings} from "@/lib/kq-bed-nutrient-dial";
import {KqBedJournalProgress} from "./KqBedJournalProgress";
import {KqBedJournalNutrition,getKqBedJournalNutrition} from "./KqBedJournalNutrition";
import {KqBedCycleMemory} from "./KqBedCycleMemory";
import {getKqBedJournalCounts} from "@/lib/kq-bed-observed-population";
import {watchKqBedPassiveRefresh} from "@/lib/kq-bed-passive-refresh";
import {EMPTY_KQ_BED_TRAINING,KQ_BED_TRAINING_LEAF_LIMIT,nearestBedTrainingTarget,reviseBedTraining,type KqBedTrainingMode,type KqBedTrainingTarget} from "./kq-bed-training";
import {initialLightTrial,observeTrialLight,removeTrialLeaf,trainingArtTop,trialArtTargets,trialLeaf,trialLightReading} from "./kq-bed-light-trial";
import {initialPlantCutState,litPlantShoots,previewPlantCut,previewPlantDefoliation,visiblePlant,type PlantCut} from "./kq-bed-cut-graph";
import {advanceTrialBranches,findFreeSpecimenCut,freeCutCamera,freeCutSpecimen,moveTrialBranch,trialBranchHandles,PRUNED_DEPARTURE_MS,stripLineBounds,trialLamp,type PrunedDeparture} from "./kq-bed-cut-specimen";
import css from "./KqBedEcosystem.module.css";

const W=1000,H=520;
const initial={x:W/2,y:H/2,zoom:1};
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
const labels={bacteria:"Bactéries",worms:"Vers",springtails:"Collemboles",woodlice:"Cloportes",fungi:"Mycélium",roots:"Racines",mulch:"Paillage",gallery:"Galerie",companion:"Plante compagne",pbi:"Auxiliaires PBI"};
const roles={bacteria:"La colonie transforme les débris en biomasse et rejette du CO₂ en respirant.",worms:"Ils mélangent les restes au sol. Leurs déjections, les turricules, rendent de la matière au sol ; leurs galeries laissent passer l’air et l’eau.",springtails:"Ils broutent des filaments ou des débris et laissent de minuscules pelotes organiques.",woodlice:"Ils râpent les feuilles mortes. Les microbes transforment ensuite les débris et les pelotes rejetées.",fungi:"Les champignons décomposent la litière et contribuent à libérer des nutriments dans le sol.",roots:"Les racines prélèvent l’eau et les nutriments accessibles. Le tracé suit le stade de la plante.",mulch:"Le couvert protège la surface du sol.",gallery:"Les contours restent visibles lorsque le passage se comble.",companion:"Le feuillage et les racines suivent les relevés de cette plante.",pbi:"Lâcher confirmé. La silhouette ne compte pas les individus."};
const populationStatus={steady:"En équilibre",low:"Population faible",excess:"Surpopulation",absent:"Absente"};
const fungalStatus={active:"Activité normale",forming:"En développement",slowed:"Activité ralentie",absent:"Absent"};
type Family="worms"|"springtails"|"woodlice";
const isFamily=(type:KqEcosystemHit["kind"]):type is Family=>type==="worms"||type==="springtails"||type==="woodlice";
type Point={x:number;y:number};
const maxZoom=18;
function nutrientCamera(el:HTMLCanvasElement,phase:KqBedNutrientPhase,carrier?:{x:number;y:number}){
 const portrait=el.height>el.width;
 if(phase==="matter"&&carrier)return {x:carrier.x,y:carrier.y+(portrait?24:12),zoom:portrait?6:3.6};
 return {x:500,y:phase==="release"?198:242,zoom:portrait?2.16:1.55};
}
type Camera=KqCutawayCamera;
export type KqBedActionPanel="life"|"mulch"|"reserve"|"companions"|"mix";
export type KqBedEntry=KqBedActionPanel|"shop"|"actions"|"water"|"air"|"health"|"release";
type InternalBedPanel="shop"|"olla"|KqBedActionPanel|"water"|"air";
import type {KqWarehouseNutritionCode} from "@/lib/kanab-quest-warehouse-care";
export type KqCutawayTools={open:(panel:InternalBedPanel)=>void;locate:(surface:boolean,apply:(point:KqBedPlacement)=>void)=>void;openMulch:()=>void;lifeShortcuts?:ReactNode;manual?:()=>void;liquid?:()=>void;nutrition?:KqNutritionLinks};
type BedCommand = "shop"|"indices"|"journal";
type BedProps={renderCare?:KqBedCareRenderer;pbiRegister?:ReturnType<typeof useWarehousePreparations>;olla?:KqZoneOlla|null;plantRunId?:string;visualFreeCutTrial?:boolean;visualLightTrial?:boolean;visualTrainingTrial?:boolean;onVisualTrainingObservation?:()=>void;onWithdrawPbi?:(releaseKey:string,label:string,day:number,total?:number)=>void; onRelocateIndividual?:(kind:KqBedPopulationGroup,id:number,last:boolean)=>void; canVacateFauna?:boolean; relocationWorkAvailable?:boolean; pbiPrevention?:ReactNode;nutritionAttention?:string;lowWater?:boolean;requestedPanel?:KqBedEntry|null;onPanelOpened?:()=>void;onNutrition?:(code?:KqWarehouseNutritionCode)=>void;pbiRunId?:string;renderActions?:(panel:Exclude<InternalBedPanel,"air">,tools:KqCutawayTools)=>ReactNode; actionLocked?:boolean; onCancelAction?:()=>void; actionNotice?:string; onCutawayExit?:()=>void;previewMulch?:KqMulchCode|null;animatePreview?:boolean;bed:KqLivingBed;zoneId:string;running:boolean;stage?:string;cycle?:KqCultureCycle;serverNow?:number;observedAt?:number;onRefresh?:()=>Promise<boolean>;observationOwner?:string;companionActions?:boolean;onPanel?:(name:"life"|"mulch"|"reserve"|"mix"|"companions")=>void;onWater?:()=>void;onResume?:()=>void;onHealth?:()=>void;disabled?:boolean};
type Actor=KqBedWorm&{key:string;kind:Family;group:KqBedPopulationGroup;label:string;role:string;activity?:string;refuge?:boolean};
type Reading={key:string;nutrients?:KqBedNutrientReading;foliageLabel:string|null;rootDiagnosis?:KqRootDiagnosis|null;actors:Actor[];populations?:Partial<Record<Family,KqBedColony>>;pressure?:string|null;scene:KqEcosystemScene;spatial:ReturnType<typeof kqBedSpatial>;cycleCount:number;reserve:number;pending:KqLivingBed["feedSource"];phase:string|null;observedAt:number;recentWater?:string;wetBands?:readonly number[];rootFlow?:{run:string;points:number};galleryLive?:boolean};
const pbiDensity=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
function perSquareMetre(total:number,area:number){
 const density=total/area;
 return density>0&&density<.01?"< 0,01/m²":pbiDensity.format(density)+"/m²";
}

function PbiBalance({count}:{count:NonNullable<KqBedPbiRelease["population"]>}){
 return <small className={css.pbiBalance}>Introduits {count.initial} · Naissances {count.births} · Pertes {count.deaths}{count.removed>0?` · Retirés ${count.removed}`:""}</small>;
}
function pbiStage(release:KqBedPbiRelease){
 const stage=release.life?.stage;
 if(!stage)return KQ_BED_PBI_STATUS[release.effect];
 if(release.population&&stage==="growing"){
  if(release.code==="CARE-APHIDIUS")return "Jeune Aphidius dans un puceron momifié";
  if(release.code==="CARE-CHRYSOPERLA")return "Larve de chrysope";
  if(release.code==="CARE-COCCINELLA")return "Larve de coccinelle";
 }
 return KQ_PBI_STAGES[stage];
}
function reading(props:BedProps):Reading{
 const {bed,zoneId,running,stage,cycle,serverNow,observedAt}=props;
 const spatial=kqBedSpatial(bed,zoneId);
 const growth=kqBedVisualGrowth(running,cycle,serverNow,stage);
 const foliage=kqBedFoliage(cycle,running);
 const habitat=bed.colonies?.habitat;
 const {actors:detritivores}=getKqBedLitterActivity(bed);
 const pressure=habitat?.active?(habitat.pressure==="dry"?"sol trop sec":habitat.pressure==="air"?"manque d’air":null):null;
 const populations=bed.colonies?{worms:bed.colonies.worms,springtails:bed.colonies.springtails,woodlice:bed.colonies.woodlice}:undefined;
 const observation=bed.colonies?.observation;
 const actors:Actor[]=[];
 for(const guild of KQ_BED_WORM_GUILDS){
  for(const a of habitat?.wormLife?.[guild]?.animals??[]){
   const state=observation?.[guild];
   if(state&&state!=="tracked"&&!(state==="introduced"&&a.release))continue;
   actors.push({...a,key:`${guild}:${a.id}`,kind:"worms",group:guild,label:KQ_BED_WORM_LABELS[guild].name,role:KQ_BED_WORM_LABELS[guild].role});
  }
 }
 for(const kind of ["springtails","woodlice"] as const){
  for(const a of habitat?.arthropodLife?.[kind]?.animals??[]){
   const state=observation?.[kind];
   if(state&&state!=="tracked"&&!(state==="introduced"&&a.release))continue;
   actors.push({...a,key:`${kind}:${a.id}`,kind,group:kind,label:labels[kind],role:roles[kind],refuge:a.activity==="refuge",activity:a.activity==="refuge"?"À l’abri dans le sol.":detritivores.some(obs=>obs.id===`${kind}:${a.id}`)&&spatial.decay!==null&&spatial.decay<1?"Fragmente la litière.":"Explore le sol."});
  }
 }
 const trackedIds=(kind:Family)=>actors.filter(a=>a.kind===kind).map(a=>a.key);
 const ids={worms:habitat?.wormLife||observation?trackedIds("worms"):undefined,springtails:habitat?.arthropodLife?.springtails||observation?.springtails?trackedIds("springtails"):undefined,woodlice:habitat?.arthropodLife?.woodlice||observation?.woodlice?trackedIds("woodlice"):undefined};
 const fungal=habitat?.mycelium?Math.max(...habitat.mycelium)/24:spatial.fungi==="active"?1:spatial.fungi==="forming"?.52:spatial.fungi==="slowed"?.28:0;
 const gallerySegments=habitat?.gallerySegments?.slice(0,24);
 const actorWater=Object.fromEntries(actors.filter(a=>a.kind==="worms").map(a=>[a.key,habitat?.pockets?.water?.[a.layer]]));
 const explicitGroups=new Set(actors.filter(a=>a.release).map(a=>a.group));
 const depositMarkers=Object.fromEntries(Object.entries(bed.faunaPlacements??{}).map(([group,p])=>[group,kqBedReleaseOrigin(p)]));
 const actorOrigins=Object.fromEntries(actors.flatMap(a=>a.release?[[a.key,kqBedReleaseOrigin(a.release)]]:
  a.id<=2&&!explicitGroups.has(a.group)&&depositMarkers[a.group]?[[a.key,depositMarkers[a.group]]]:[]));
 const web=habitat&&isKqBedFoodWeb(habitat.foodWeb)?habitat.foodWeb:undefined;
 const scene:KqEcosystemScene={seed:spatial.seed,artHour:running?kqBedArtHour(cycle,observedAt??serverNow):undefined,waterProfile:spatial.waterByLayer??undefined,moisture:spatial.water===null?undefined:spatial.water/100,roots:growth?.primary??0,branches:growth?.branch(3,30)??0,shoot:growth?.shoot??0,plant:growth?kqBedCanopyFrame(growth):undefined,
   foliageTone:foliage.tone,rootAssociation:running&&bed.mycorrhiza?.state!=="ended"?clamp((bed.mycorrhiza?.progress??0)/8,0,1):0,
   mulch:spatial.cover,decay:spatial.decay??undefined,topdress:bed.topdress?{code:bed.topdress.code,decay:bed.topdress.layer.decomposedPercent/100}:undefined,fungi:fungal,actorIds:ids,
   actorLayers:Object.fromEntries(actors.map(a=>[a.key,a.layer])),
   actorRefuge:Object.fromEntries(actors.filter(a=>a.refuge).map(a=>[a.key,true])),
   actorMotion:Object.fromEntries(actors.map(a=>[a.key,Math.max(.22,a.health/100)])),
   feeding:web?.feeding,bacteria:web?.bacteria,bacterialRespiration:web?.bacterialRespiration,
   gallerySegments,actorWater,companions:bed.companions,pbi:bed.pbi?.status==="current"?bed.pbi.releases:undefined,
   actorScale:Object.fromEntries(actors.map(a=>[a.key,kqBedFaunaSize(a.group,a.age)])),
   actorOrigins,depositMarkers,
   galleryDepths:habitat?.galleries?[habitat.galleries.top,habitat.galleries.mid,habitat.galleries.deep]:undefined,
   worms:ids.worms?.length??spatial.counts.worms,springtails:ids.springtails?.length??spatial.counts.spring,woodlice:ids.woodlice?.length??spatial.counts.wood,
   activity:spatial.activity,
   mix:bed.mix?.dosage,zones:spatial.cells.map(c=>({moisture:c.wet??undefined,activity:c.activity??undefined,food:c.food??undefined,gallery:c.gallery,compact:c.compact??undefined,mycelium:c.mycelium??undefined}))};
 const rootFlow=kqBedRootTransfer(bed,running);
 const rootDiagnosis=getKqBedRootDiagnosis(bed,growth);
 const n=getKqDialReadings(cycle,running).n;
 const crop=running?cycle?.plantedAt??null:null;
 const layer=bed.mulchNutrients?.layer;
 const cover=bed.mulch&&layer&&bed.mulch.code!=="jute"?JSON.stringify([bed.mulch.code,bed.mulch.since]):null;
 const nutrients:KqBedNutrientReading={at:observedAt??serverNow??0,crop,cover,released:cover&&layer?layer.released:null,decayed:cover?layer?.decomposedPercent:undefined,detritivores,
   topdress:bed.topdress?{id:JSON.stringify([bed.topdress.code,bed.topdress.since]),released:bed.topdress.layer.released,decayed:bed.topdress.layer.decomposedPercent}:undefined,
   uptake:n?.surfaceTaken!==undefined&&Date.parse(n.at)<=(observedAt??serverNow??0)?{at:Date.parse(n.at),points:n.surfaceTaken}:null};
 const key=JSON.stringify([crop,nutrients.uptake,bed.revision,bed.resources,bed.nitrogen,bed.pbi,bed.cycles,bed.reserve,bed.feedReadyAt,bed.mulch,bed.topdress,bed.mulchNutrients,bed.companions,bed.companionLitter,bed.mycorrhiza,bed.faunaPlacements,habitat,populations,observation,growth?.phase,rootDiagnosis,foliage]);
 return {key,scene,nutrients,foliageLabel:kqBedLeafCaption(cycle,running,foliage.label),rootFlow,rootDiagnosis,spatial,populations,pressure,actors,cycleCount:bed.cycles,reserve:bed.reserve,pending:bed.feedReadyAt?bed.feedSource:null,phase:growth?.label??null,observedAt:observedAt??serverNow??0,recentWater:kqBedRecentWater(bed.timeline,observedAt??serverNow??0)};
}
export function KqBedEcosystem(props:BedProps){
 const {lowWater,nutritionAttention,requestedPanel,onPanelOpened,onNutrition,pbiRunId,bed,zoneId,running,stage,cycle,serverNow,observedAt,onRefresh,companionActions,observationOwner,onPanel,onWater,onResume,onHealth,disabled,previewMulch,animatePreview,renderActions,actionLocked,onCancelAction,actionNotice,onCutawayExit}=props;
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
 const [training,setTraining]=useState(EMPTY_KQ_BED_TRAINING);
 const [lightTrial,setLightTrial]=useState(initialLightTrial);
 const [freeCutState,setFreeCutState]=useState(initialPlantCutState);
 const [freeCutPick,setFreeCutPick]=useState<PlantCut|null>(null);
 const [freeReads,setFreeReads]=useState(0);
 const [freeStripLine,setFreeStripLine]=useState<number|null>(null);
 const stripFinger=useRef<{id:number;previous:number|null}|null>(null);
 const [bendBefore,setBendBefore]=useState<typeof initialPlantCutState|null>(null);
 const [bendId,setBendId]=useState<string|null>(null);
 const [bendDraft,setBendDraft]=useState<number|null>(null);
 const bendFinger=useRef<{pointer:number;branch:string;base:Point;start:number;previous:number;angle:number}|null>(null);
 const cancelBend=()=>{bendFinger.current=null;setBendId(null);setBendDraft(null);setBendBefore(null);};
 const departingCut=useRef<PrunedDeparture|null>(null);
 const [trainingOpen,setTrainingOpen]=useState(false),[trainingMode,setTrainingMode]=useState<KqBedTrainingMode>(props.visualFreeCutTrial?"tip":"leaf");
 const [trainingPick,setTrainingPick]=useState<string|null>(null),[trainingNote,setTrainingNote]=useState("");
 const trainingRef=useRef<{mode:KqBedTrainingMode;pick:string|null;targets:KqBedTrainingTarget[]}|null>(null);
 const [active,setActive]=useState(false),[paused,setPaused]=useState(false),[clean,setClean]=useState(false),[overlay,setOverlay]=useState(false);
 const [freshness,setFreshness]=useState<"reading"|"unavailable"|null>(null);
 useEffect(()=>{
  if(!active||!onRefresh)return;
  const watcher=watchKqBedPassiveRefresh({
   now:()=>performance.now(),
   wallNow:Date.now,
   hidden:()=>document.hidden,
   random:()=>Math.random(),
   schedule:(callback,ms)=>{const timer=window.setTimeout(callback,ms);return ()=>window.clearTimeout(timer);},
  },onRefresh,setFreshness);
  window.addEventListener("focus",watcher.onFocus);
  document.addEventListener("visibilitychange",watcher.onVisibility);
  return ()=>{
   watcher.stop();
   window.removeEventListener("focus",watcher.onFocus);
   document.removeEventListener("visibilitychange",watcher.onVisibility);
  };
 },[active,onRefresh]);
 const openingView=useRef<Camera|null>(null);
 const [view,setView]=useState(initial),[previous,setPrevious]=useState<Camera|null>(null),[minimumZoom,setMinimumZoom]=useState(1);
 const [interventions,setInterventions]=useState(false);
 const [actionPanel,setActionPanel]=useState<InternalBedPanel|null>(null);
 const [locating,setLocating]=useState<{surface:boolean;apply:(point:KqBedPlacement)=>void}|null>(null);
 const [pbiView,setPbiView]=useState(false);
 const [fromAuxiliaries,setFromAuxiliaries]=useState(false);
 const [pbiOpen,setPbiOpen]=useState(false),[pbiBusy,setPbiBusy]=useState(false);
 const pbiEntry=useRef<HTMLButtonElement|null>(null);
 function openAuxiliaries(entry:HTMLButtonElement){
  pbiEntry.current=entry;setPbiOpen(true);setPin(null);
 }
 function closeAuxiliaries(){
  setPbiOpen(false);setPin(null);
  requestAnimationFrame(()=>pbiEntry.current?.focus({preventScroll:true}));
 }
 const care=useKqBedCare(zoneId,pbiOpen,onRefresh);
 const openTask=care.open;
 const [pbiPick,setPbiPick]=useState<{medium:KqPbiPlacement["medium"];pick:(point:KqPbiPlacement)=>void}|null>(null);
 const [pbiError,setPbiError]=useState("");
 const resolveOrigin=useRef<ReturnType<typeof createKqEcosystemRenderer>["pickPbiOrigin"]|null>(null);
 function beginPbi(medium:KqPbiPlacement["medium"],pick:(point:KqPbiPlacement)=>void){
  setPbiError("");setPin(null);setPbiPick({medium,pick});jump(medium==="soil"?"soil":"canopy");
 }
 function pickPbi(x:number,y:number,wide=false){
  if(!pbiPick)return;
  const point=resolveOrigin.current?.(x,y,pbiPick.medium,wide);
  if(!point){setPbiError(pbiPick.medium==="soil"?"Touche la terre entre les deux bords du bac.":"Touche une feuille visible de la plante.");return;}
  setPbiError("");setPin(point);setPbiPick(null);pbiPick.pick(point);
 }
 const [locationError,setLocationError]=useState("");
 const [keyboardX,setKeyboardX]=useState(500),[keyboardLayer,setKeyboardLayer]=useState<0|1|2>(1);
 const [pin,setPin]=useState<{x:number;y:number}|null>(null);
 const placementFocus=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(locating)placementFocus.current?.focus({preventScroll:true});},[locating]);
 const locate:KqCutawayTools["locate"]=(surface,apply)=>{
  setLocationError("");setPin(null);jump("soil");setLocating({surface,apply});
 };
 function acceptSite(point:KqBedPlacement){
  if(!locating)return;
  setPin(locating.surface?{x:point.x,y:122}:kqBedReleasePoint(point));setLocating(null);setLocationError("");locating.apply(point);
 }
 const [live,setLive]=useState<{id:string;action:string}|null>(null);
 const [picked,setPicked]=useState<KqEcosystemHit|null>(null),[tracked,setTracked]=useState<string|null>(null);
 const [journal,setJournal]=useState(false);
 const [nutrientView,setNutrientView]=useState<{key:string;phase:KqBedNutrientPhase;start:number}|null>(null);
 const routeHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(nutrientView?.key)routeHeading.current?.focus({preventScroll:true});},[nutrientView?.key]);
 const [cell,setCell]=useState<number|null>(null),[replay,setReplay]=useState<number|null>(null),[playingHistory,setPlayingHistory]=useState(false);
 const titleId=useId(), journalId=useId(),handoff=useRef(false);
 const journalOpener=useRef<HTMLButtonElement>(null),journalHeading=useRef<HTMLHeadingElement>(null);
 const [bedCommand,setBedCommand]=useState<BedCommand>("shop");
 const carouselCenter=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(journal)journalHeading.current?.focus();},[journal]);
 const dialog=useRef<HTMLDialogElement>(null), canvas=useRef<HTMLCanvasElement>(null), trigger=useRef<HTMLButtonElement>(null);
 const playedWater=useRef<string|undefined>(undefined);
 const wormFrame=useRef<KqEcosystemHit|null>(null);
 const noteBody=useRef<HTMLDivElement>(null);
 const soilNoteClose=useRef<HTMLButtonElement>(null);
 const soilNoteOpener=useRef<HTMLElement|null>(null);
 // Mobile browsers may synthesize a click on a newly mounted note after a
 // touch ended on the canvas. Never turn that touch into a second command.
 const soilNotePointer=useRef(false);
 const restoredPlacementPanel=useRef(false);
 const soilNoteVisible=active&&!clean&&overlay&&!picked&&replay===null;
 useEffect(()=>{if(soilNoteVisible)soilNoteClose.current?.focus({preventScroll:true});},[soilNoteVisible]);
 const uptakeTargets=useRef<Array<Point&{radius:number}>>([]);
 const hits=useRef<KqEcosystemHit[]>([]), moving=useRef<Map<number,Point>>(new Map()), transform=useRef({scale:1,x:0,y:0}), lastCam=useRef(initial);
 const gesture=useRef<{start:Point;cam:Camera;span:number;changed:boolean;mineral?:boolean}|null>(null);
 const clayRef=useRef<HTMLImageElement|null>(null);
 const moisture=bed.colonies?.habitat?.waterExact??bed.colonies?.habitat?.water;
 const diffusing=running&&!!bed.colonies?.habitat?.active&&moisture!=null&&moisture<72;
 const focused=useRef({diffusing,olla:props.olla,view,tracked,overlay,cell,picked,paused,clean,pin}), current=useRef(latest), requestDraw=useRef<()=>void>(()=>{});
 const chosen=replay===null?latest:history[replay]??latest;
 const [reduced,setReduced]=useState(false),[allowMotion,setAllowMotion]=useState(false);
 const still=reduced&&!allowMotion;
 useEffect(()=>{const m=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(m.matches);update();m.addEventListener("change",update);return ()=>m.removeEventListener("change",update);},[]);
 const [clay,setClay]=useState<HTMLImageElement|null>(null);
 const hasOlla=!!props.olla;
 useEffect(()=>{
  if(!hasOlla)return;
  const sprite=new window.Image();
  sprite.onload=()=>setClay(sprite);
  sprite.src="/materiel-bac/olla-argile.webp";
  return ()=>{sprite.onload=null;};
 },[hasOlla]);
 const pattern=useMemo(()=>kqBedLeafPattern(cycle,running),[cycle,running]);
 const {trained,onSaved,failed:canopyFailed,retry:retryCanopy}=usePlantCanopy(props.plantRunId,zoneId,active,pattern,observedAt);
 // Live growth uses the server drawing as its only source. Early stages
 // and archived readings still deliberately use their own illustrations.
 const growthOpens=cycle?.events[1]?.opensAt;
 const usesSavedCanopy=!!props.plantRunId&&!!growthOpens&&(serverNow??latest.observedAt)>=Date.parse(growthOpens);
 // Live illustration only. Never copy today's uptake into a saved observation or a mulch preview.
 const uptake=useMemo(()=>kqBedUptake(cycle,running,latest.observedAt),[cycle,running,latest.observedAt]);
 const companionUptake=useMemo(()=>kqBedCompanionUptake(bed,latest.observedAt),
  [bed,latest.observedAt]);
 const artHour=running?kqBedArtHour(cycle,serverNow??observedAt):undefined;
 const liveScene=useMemo(()=>({...latest.scene,trained,artHour,ollaX:props.olla?.x,
  ...(previewMulch?{mulch:previewMulch,decay:0}:{uptake:uptake.filter(r=>r.taken>0),companionUptake})}),
  [latest.scene,previewMulch,trained,props.olla?.x,uptake,companionUptake,artHour]);
 // The candidate cover is a paint-only preview. Recorded readings still use latest.scene.
 useEffect(()=>{
  const target=preview.current,ctx=target?.getContext("2d",{alpha:false});
  if(!target||!ctx)return;
  const renderPreview=()=>{
   const time=kqBedObservationSeconds(Date.now());
   renderer.draw(ctx,liveScene,time);
   if(props.olla)drawZoneOlla(ctx,props.olla,clay,diffusing,still||!animatePreview?0:performance.now()/1000,liveScene.artHour);
   renderer.drawUptake(ctx,liveScene,time);
   renderer.drawCompanionUptake(ctx,liveScene,time);
  };
  const renderer=createKqEcosystemRenderer(renderPreview);
  ctx.setTransform(target.width/W,0,0,target.height/H,0,0);
  renderPreview();
  if(!animatePreview||still||active){return ()=>renderer.dispose();}
  let frame=0,last=0;
  const tick=(t:number)=>{
   if(t-last>=50){renderPreview();last=t;}
   frame=requestAnimationFrame(tick);
  };
  const observer=new IntersectionObserver(([entry])=>{
   cancelAnimationFrame(frame);frame=0;
   if(entry?.isIntersecting){last=0;frame=requestAnimationFrame(tick);}
  });
  observer.observe(target);
  return ()=>{observer.disconnect();cancelAnimationFrame(frame);renderer.dispose();};
 },[liveScene,animatePreview,still,active,props.olla,clay,diffusing]);
 const canUseTraining=props.visualTrainingTrial&&running&&replay===null&&latest.scene.plant?.phase===2;
 const trainingVisible=Boolean(canUseTraining&&trainingOpen&&!clean&&!pbiPick&&!pbiOpen&&!locating&&!actionLocked&&!interventions&&!picked&&!journal);
 const renderTraining=props.visualTrainingTrial&&replay===null&&latest.scene.plant&&
   (trainingVisible||training!==EMPTY_KQ_BED_TRAINING||lightTrial.removed.length>0||props.visualLightTrial||props.visualFreeCutTrial) ? training : undefined;
 const freeGraph=useMemo(()=>freeCutSpecimen(freeCutState),[freeCutState]);
 const freePreview=useMemo(()=>freeCutPick?previewPlantCut(freeGraph,freeCutState,freeCutPick,trialLamp):null,[freeCutPick,freeCutState,freeGraph]);
 const stripPreview=useMemo(()=>freeStripLine===null?null:previewPlantDefoliation(freeGraph,freeCutState,freeStripLine,trialLamp),[freeGraph,freeCutState,freeStripLine]);
 const freeParts=useMemo(()=>visiblePlant(freeGraph,freeCutState),[freeGraph,freeCutState]);
 const keptFreeShoots=useMemo(()=>{
  if(!freeCutPick||freeCutPick.kind!=="stem"||!freePreview)return [];
  const selected=freeParts.stems.find(s=>s.id===freeCutPick.id);
  if(!selected)return [];
  return visiblePlant(freeGraph,freePreview.after).shoots.filter(s=>s.segment===selected.id).map(s=>s.id);
 },[freeCutPick,freePreview,freeParts,freeGraph]);
 const branchHandles=useMemo(()=>trialBranchHandles(freeCutState),[freeCutState]);
 const displayedPlant=useMemo(()=>bendId!==null&&bendDraft!==null?moveTrialBranch(freeCutState,bendId,bendDraft):freeCutState,[freeCutState,bendId,bendDraft]);
 const bendLight=useMemo(()=>{
  if(!trainingVisible||trainingMode!=="tie")return null;
  const previous=bendBefore??freeCutState;
  const before=new Set(litPlantShoots(freeCutSpecimen(previous),previous,trialLamp));
  const after=new Set(litPlantShoots(freeCutSpecimen(displayedPlant),displayedPlant,trialLamp));
  return {opened:[...after].filter(id=>!before.has(id)).length,shaded:[...before].filter(id=>!after.has(id)).length};
 },[trainingVisible,trainingMode,bendBefore,freeCutState,displayedPlant]);
 const shownScene=useMemo(()=>replay===null?(renderTraining?{...liveScene,visualTraining:renderTraining,
  visualFreeCut:props.visualFreeCutTrial?{state:displayedPlant,guides:trainingVisible&&trainingMode==="tie"?{selected:bendId,before:bendBefore??freeCutState}:undefined,preview:trainingVisible?freeCutPick:null,
   loss:trainingVisible?(trainingMode==="leaf"?stripPreview?.leafLoss??[]:freePreview?[...freePreview.leafLoss,...freePreview.stemLoss]:[]):[],gains:trainingVisible&&trainingMode==="leaf"?stripPreview?.gains??[]:[],retained:trainingVisible?keptFreeShoots:[],
   strip:trainingVisible&&trainingMode==="leaf"&&freeStripLine!==null&&stripPreview?{line:freeStripLine,after:stripPreview.after}:undefined}:undefined,
  visualLightTrial:props.visualLightTrial&&!props.visualFreeCutTrial?{state:lightTrial,pick:trainingPick,show:trainingVisible}:undefined}:usesSavedCanopy?{...liveScene,suppressPlantFallback:true}:liveScene):{...chosen.scene,waterProfile:chosen.spatial.waterByLayer??undefined},
  [replay,usesSavedCanopy,liveScene,chosen.scene,chosen.spatial.waterByLayer,renderTraining,props.visualLightTrial,lightTrial,trainingPick,trainingVisible,props.visualFreeCutTrial,displayedPlant,bendId,bendBefore,freeCutState,freeCutPick,freePreview,keptFreeShoots,freeStripLine,stripPreview,trainingMode]);
 const trainingOptions=useMemo(()=>{
   if(!trainingVisible||props.visualFreeCutTrial)return [];
   const marks=props.visualLightTrial?trialArtTargets(training,lightTrial):kqBedCanopyLayout(latest.scene.plant,latest.scene.shoot,training)?.targets;
   return (marks??[]).filter(point=>point.tool===trainingMode&&
    (point.tool!=="tie"||Boolean(training.stake&&!training.tied)));
 },[trainingVisible,latest.scene.plant,latest.scene.shoot,training,trainingMode,props.visualLightTrial,lightTrial,props.visualFreeCutTrial]);
 const chosenTraining=trainingOptions.find(point=>point.id===trainingPick);
 const trialReading=trialLightReading(lightTrial);
 useEffect(()=>{
   trainingRef.current=trainingVisible?{mode:trainingMode,pick:trainingPick,targets:trainingOptions}:null;
   requestDraw.current();
 },[trainingVisible,trainingMode,trainingPick,trainingOptions]);
 const earlier=history.filter(reading=>reading.key!==latest.key).at(-1);
 const nutrientRoute=useMemo(()=>previewMulch?null:getKqBedNutrientRoute(earlier?.nutrients,latest.nutrients),[earlier?.nutrients,latest.nutrients,previewMulch]);
 const routeKey=JSON.stringify([observationOwner,zoneId,earlier?.key,latest.key]);
 // A refreshed pair invalidates the selected phase. A hidden, stale
 // selection must not suppress all subsequent automatic flows.
 const currentNutrientView=nutrientView?.key===routeKey?nutrientView:null;
 const showingRoute=currentNutrientView&&!clean&&!overlay&&!picked&&!journal
   &&!interventions&&!pbiOpen&&replay===null?nutrientRoute:null;
 const [autoFlow,setAutoFlow]=useState<{key:string;route:KqBedNutrientRoute;phases:KqBedNutrientPhase[];index:number;start:number}|null>(null);
 const flowBaseline=useRef<{scope:string;key:string;reading:Reading["nutrients"];open:boolean}|null>(null);
 const activeScope=JSON.stringify([observationOwner,zoneId]);
 const autoAllowed=active&&!still&&!paused&&!clean&&!overlay&&!picked&&!journal&&!interventions&&!pbiOpen&&!locating
   &&!actionLocked&&replay===null&&!currentNutrientView&&!previewMulch;
 useEffect(()=>{
  const prior=flowBaseline.current;
  flowBaseline.current={scope:activeScope,key:latest.key,reading:latest.nutrients,open:active};
  if(!autoAllowed||document.hidden||!prior?.open||prior.scope!==activeScope||prior.key===latest.key)return;
  const route=getKqBedNutrientRoute(prior.reading,latest.nutrients);
  if(route)setAutoFlow({key:latest.key,route,phases:kqBedFlowPhases(route),index:0,start:performance.now()});
 },[active,activeScope,autoAllowed,latest.key,latest.nutrients]);
 const autoVisible=autoAllowed&&autoFlow?.key===latest.key?autoFlow:null;
 useEffect(()=>{
  if(!autoVisible)return;
  const timeout=window.setTimeout(()=>{
   setAutoFlow(prev=>prev!==autoVisible?prev:
    prev.index+1<prev.phases.length?{...prev,index:prev.index+1,start:performance.now()}:null);
  },KQ_BED_FLOW_PHASE_MS+300);
  return ()=>clearTimeout(timeout);
 },[autoVisible]);
 useEffect(()=>{
  if(autoFlow&&!autoAllowed)setAutoFlow(null);
 },[autoAllowed,autoFlow]);
 const routeDraw=useRef<{route:KqBedNutrientRoute;phase:KqBedNutrientPhase;start:number;automatic?:boolean}|null>(null);
 useEffect(()=>{
  routeDraw.current=showingRoute&&nutrientView?{route:showingRoute,phase:nutrientView.phase,start:nutrientView.start}:autoVisible
   ?{route:autoVisible.route,phase:autoVisible.phases[autoVisible.index],start:autoVisible.start,automatic:previous===null}:null;
  requestDraw.current();
 },[showingRoute,nutrientView,autoVisible,previous]);
 const timeline=bed.timeline;
 const events=useMemo(()=>getKqBedTimelineEvents(timeline),[timeline]);
 const incidentNotices=bed.incidentNotices??[];
 const activeIncidentNotices=incidentNotices.filter(x=>!x.controlled);
 const passage=useMemo(()=>getKqBedWaterPassage(events),[events]);
 const wetBands=useMemo(()=>passage?.at===latest.recentWater?
  passage?.rows.map(layer=>layer.after-layer.before):undefined,[latest.recentWater,passage]);
 const seenGallery=earlier?.scene.gallerySegments, latestGallery=latest.scene.gallerySegments;
 const extended=seenGallery&&latestGallery?latestGallery.filter(g=>{const old=seenGallery.find(segment=>segment.id===g.id);return old?g.progress>old.progress:!g.inherited&&g.progress>0;}).length:0;
 const newlyFlowering=latest.scene.companions?.filter(p=>p.stage==="flowering"&&earlier?.scene.companions?.some(old=>old.id===p.id&&old.stage!=="flowering"))??[];

 useEffect(()=>{
  if(picked?.id)noteBody.current?.focus({preventScroll:true});
 },[picked?.id]);
 useEffect(()=>{
  if(!picked||replay!==null)return;
  const departed=picked.kind==="companion"?!latest.scene.companions?.some(p=>"companion:"+p.id===picked.id):
   picked.kind==="bacteria"?!latest.scene.bacteria?.[Number(picked.id.slice(9))]:
   picked.kind==="fungi"?!bed.colonies?.habitat?.mycelium?.[Number(picked.id.slice(6))]&&!!bed.colonies?.habitat?.mycelium:
   picked.kind==="pbi"?!latest.scene.pbi?.some(p=>p.id===picked.id&&p.visible):
   isFamily(picked.kind)&&picked.id.includes(":")&&!latest.actors.some(a=>a.key===picked.id);
  if(!departed)return;
  const frame=requestAnimationFrame(()=>{setPicked(null);setTracked(null);});
  return ()=>cancelAnimationFrame(frame);
 },[latest,picked,replay,bed.colonies?.habitat?.mycelium]);
 useEffect(()=>{clayRef.current=clay;focused.current={diffusing,olla:replay===null?props.olla:null,view,tracked,overlay,cell,picked,paused,clean,pin:interventions&&(actionLocked||pbiOpen)?pin:null};current.current={...chosen,scene:shownScene,wetBands,galleryLive:replay===null&&!previewMulch&&!renderTraining,rootFlow:replay===null?chosen.rootFlow:undefined,recentWater:replay===null&&kqBedRecentWater(bed.timeline,Date.now())===chosen.recentWater?chosen.recentWater:undefined};requestDraw.current();},[diffusing,clay,props.olla,view,tracked,overlay,cell,picked,paused,chosen,shownScene,clean,replay,bed.timeline,wetBands,interventions,actionLocked,pbiOpen,pin,previewMulch,renderTraining]);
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
  resolveOrigin.current=renderer.pickPbiOrigin;
  let seconds:number|undefined,uptakeSeconds:number|undefined,last=0,raf=0,lastWetFrom=-Infinity,lastRootFrom=-Infinity,lastTextAt=0,lastText="";
  let previousRootFlow:Reading["rootFlow"],previousMinimum=-1;
  const wake=()=>{if(!raf&&!document.hidden)raf=requestAnimationFrame(loop);};
  const refresh=()=>{
   const r=el.getBoundingClientRect(), dpr=Math.min(devicePixelRatio,1.5);
   const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
   if(el.width!==w||el.height!==h){el.width=w;el.height=h;wake();}
  };
  const rect=new ResizeObserver(refresh);
  rect.observe(el);
  let followId:string|undefined,followX=0,followY=0,followTime=0;
  let framedPlant:KqEcosystemScene["plant"],frameHeight=0;
  let followStart:number|undefined,origin:Camera|undefined,focus:Camera|undefined,foundActor=false;
  const loop=(t:number)=>{
   raf=0;if(document.hidden)return;
   seconds??=kqBedObservationSeconds(Date.now());
   uptakeSeconds??=seconds;
   const f=focused.current,next=current.current;
   const recent=next.recentWater;
   const waterKey=recent?`${observationOwner??""}:${zoneId}:${recent}`:undefined;
   if(waterKey&&waterKey!==playedWater.current){playedWater.current=waterKey;lastWetFrom=seconds;}
   const root=next.rootFlow;
   if(root?.run===previousRootFlow?.run&&root&&previousRootFlow&&root.points>previousRootFlow.points&&!f.paused&&!still)lastRootFrom=seconds;
   if(!root||root.run!==previousRootFlow?.run||f.paused||still)lastRootFrom=-Infinity;
   previousRootFlow=root;
   if(last&&!f.paused&&!still){
    const elapsed=(t-last)/1000;
    seconds+=Math.min(.055,elapsed);
    // Keep the decorative uptake cycle readable even on a slow frame.
    // Pausing, reduced motion and tab visibility still stop this clock.
    uptakeSeconds+=Math.min(.25,elapsed);
   }
   last=t;
   // Only frame the first live position until the player takes over the camera.
   const target=f.tracked?hits.current.find(x=>x.id===f.tracked):f.picked?.kind==="worms"&&!f.clean&&wormFrame.current?.id===f.picked.id?wormFrame.current:null;
   const canopy=next.scene.plant?next.scene.plant.phase>0:!!next.scene.shoot;
   const minimum=kqCutawayMinimum(el,canopy);
   if(minimum!==previousMinimum){previousMinimum=minimum;setMinimumZoom(minimum);}
   const path=routeDraw.current;
   const actorId=path?.phase==="matter"?path.route.matter?.[0]?.id:undefined;
   const actor=actorId?(hits.current.find(a=>a.id===actorId)??next.scene.actorOrigins?.[actorId]):undefined;
   let routeView=f.view;
   // Refit on a new growth reading or rotation only until the first
   // player gesture. Explicit zoom, exploration and tracking take priority.
   if(f.view===openingView.current&&next.scene.trained&&next.scene.plant&&!target&&!path){
    if(framedPlant!==next.scene.plant){
     framedPlant=next.scene.plant;
     const shape=kqBedCanopyLayout(framedPlant,next.scene.shoot);
     frameHeight=shape?shape.base.y-shape.tip.y:0;
    }
    routeView=openingPlantFrame(el,frameHeight);
   }
   if(path?.automatic&&!gesture.current){
    if(!origin||!focus||followStart!==path.start){
     origin=lastCam.current;followStart=path.start;
     focus=nutrientCamera(el,path.phase,actor);
     foundActor=false;
    }
    if(!foundActor&&actorId&&actor&&hits.current.some(a=>a.id===actorId)){
     focus=nutrientCamera(el,path.phase,actor);foundActor=true;
    }
    const u=clamp((t-path.start)/520,0,1),blend=u*u*(3-2*u);
    routeView={x:origin.x+(focus.x-origin.x)*blend,y:origin.y+(focus.y-origin.y)*blend,zoom:origin.zoom+(focus.zoom-origin.zoom)*blend};
   }else followStart=undefined;
   const boundedView=kqCutawayBounds({...routeView,zoom:Math.max(routeView.zoom,minimum)},el,canopy);
   const s=kqCutawayScale(el)*boundedView.zoom;
   // The dossier sits beside the subject in landscape, below it in portrait.
   // Allow the existing matte under the cutaway rather than hiding deep fauna.
   const beside=el.width>el.height;
   const shift=beside&&!f.clean?(f.picked&&f.picked.x<W/2?1:-1)*.18*el.width/s:0;
   const focusAbove=(target?.kind==="pbi"&&next.scene.pbi?.some(p=>p.id===target.id&&p.population))||target?.kind==="worms"||target?.kind==="fungi"||target?.kind==="bacteria"||target?.meal;
   const lift=focusAbove?(el.clientHeight<590 ? .26 : .22):.10;
   const camera=target?{
    zoom:boundedView.zoom,x:kqCutawayBounds({...boundedView,x:target.x+shift},el,canopy).x,
    y:target.y+(!beside&&!f.clean ? lift*el.height/s : 0)
   }:boundedView;
   if(target&&f.tracked&&!gesture.current){
    const strong=followId!==f.tracked||still||f.paused||t-followTime>350;
    const ease=strong?1:1-Math.exp(-Math.max(0,t-followTime)/73);
    camera.x=followX+=(camera.x-followX)*ease;
    camera.y=followY+=(camera.y-followY)*ease;
    followId=f.tracked;followTime=t;
   }else followId=undefined;
   lastCam.current=camera;
   el.dataset.cutawayCenterY=String(Math.round(camera.y));
   const ox=el.width/2-s*camera.x,oy=el.height/2-s*camera.y;
   transform.current={scale:s,x:ox,y:oy};
   if(next.scene.visualFreeCut){el.dataset.cutScale=String(s);el.dataset.cutX=String(ox);el.dataset.cutY=String(oy);}
   ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#101b15";ctx.fillRect(0,0,el.width,el.height);
   ctx.setTransform(s,0,0,s,ox,oy);
   const waterMotion=seconds-lastWetFrom<2.8&&!f.paused&&!still;
   const rootMotion=seconds-lastRootFrom<2.4&&!f.paused&&!still;
   const visual=waterMotion||rootMotion?{...next.scene,wetPulse:waterMotion?clamp((seconds-lastWetFrom)/2.8,0,1):undefined,
    wetBands:waterMotion?next.wetBands:undefined,rootPulse:rootMotion?clamp((seconds-lastRootFrom)/2.4,0,1):undefined}:next.scene;
   hits.current=renderer.draw(ctx,visual,seconds,camera.zoom,f.picked?.id,path?{
    route:path.route,phase:path.phase,progress:still||f.paused?1:clamp((t-path.start)/KQ_BED_FLOW_PHASE_MS,0,1)
   }:undefined,!!next.galleryLive&&!still,!!gesture.current?.changed&&!still&&!f.paused);
   if(f.olla)drawZoneOlla(ctx,f.olla,clayRef.current,f.diffusing,seconds,visual.artHour);
   if(!path&&!f.overlay&&!f.pin&&(!f.picked||f.picked.kind==="roots"||f.picked.kind==="companion"))
    renderer.drawCompanionUptake(ctx,visual,uptakeSeconds,f.picked?.kind==="companion"?f.picked.id:undefined);
   uptakeTargets.current=!path&&!f.overlay&&!f.pin&&(!f.picked||f.picked.kind==="roots")
    ?renderer.drawUptake(ctx,visual,uptakeSeconds):[];
   const departure=departingCut.current;
   if(departure){
    if(t-departure.started>=PRUNED_DEPARTURE_MS){
     departingCut.current=null;delete el.dataset.prunedDeparture;delete el.dataset.prunedOffset;
    }else{
     if(next.scene.visualFreeCut)renderer.drawPruned(ctx,departure,t,Boolean(still||f.paused));
     wake();
    }
   }
   if(trainingRef.current&&!f.clean){
    for(const mark of trainingRef.current.targets){
     const selected=trainingRef.current.pick===mark.id;
     const radius=(selected?13:8)*(el.width/Math.max(1,el.clientWidth))/s;
     ctx.beginPath();ctx.arc(mark.x,mark.y,radius,0,Math.PI*2);ctx.strokeStyle=selected?"#fff1c1":"#eed174";
     ctx.fillStyle=selected?"#d39745bb":"#243d35ae";ctx.fill();
     ctx.lineWidth=1.6*(el.width/Math.max(1,el.clientWidth))/s;ctx.stroke();
    }
   }
   // A selected animal may enter the representative sample on this frame.
   if(!f.clean)for(const origin of Object.values(next.scene.depositMarkers??{})){
    if(!f.overlay&&(seconds<origin.seconds||seconds-origin.seconds>12))continue;
    ctx.save();ctx.translate(origin.x,origin.y);ctx.rotate(Math.PI/4);ctx.strokeStyle="#c7d7a2";ctx.lineWidth=2/camera.zoom;
    ctx.strokeRect(-5/camera.zoom,-5/camera.zoom,10/camera.zoom,10/camera.zoom);ctx.restore();
   }
   if(f.pin){
    const y=f.pin.y;
    ctx.save();ctx.beginPath();ctx.arc(f.pin.x,y,12/camera.zoom,0,Math.PI*2);
    ctx.strokeStyle="#f4d284";ctx.lineWidth=2/camera.zoom;ctx.stroke();
    ctx.beginPath();ctx.arc(f.pin.x,y,3/camera.zoom,0,Math.PI*2);ctx.fillStyle="#f4d284";ctx.fill();ctx.restore();
   }
   if(!target&&f.tracked&&hits.current.some(x=>x.id===f.tracked))wake();
   if(f.overlay&&f.cell!==null){
    const c=next.spatial.cells[f.cell];
    if(c){const y=125+Math.floor(f.cell/8)*(H-125)/3;ctx.save();ctx.fillStyle="#f1d78c18";ctx.fillRect(0,y,W,(H-125)/3);ctx.strokeStyle="#f1d78c";ctx.lineWidth=2/camera.zoom;ctx.setLineDash([6/camera.zoom,4/camera.zoom]);ctx.strokeRect(0,y,W,(H-125)/3);ctx.restore();}
   }
   if(f.picked){
    const hit=hits.current.find(a=>a.id===f.picked?.id);
    if(hit){
     if(hit.deposit&&f.tracked&&!f.clean){
      drawMineralisation(ctx,hit.deposit,s,ox,oy,el.width/Math.max(1,el.clientWidth),beside,f.picked.x<W/2);
     }else if(!f.clean){
      ctx.strokeStyle="#f4d284";ctx.lineWidth=2/camera.zoom;
      if(hit.body){
       const size=Math.max(9,17/camera.zoom);
       const a=hit.body[0],b=hit.body[hit.body.length-1];
       ctx.beginPath();ctx.ellipse(hit.x,hit.y,Math.hypot(a.x-b.x,a.y-b.y)/2+size,size+3,Math.atan2(a.y-b.y,a.x-b.x),0,Math.PI*2);ctx.stroke();
      }else{ctx.beginPath();ctx.arc(hit.x,hit.y,Math.max(9,17/camera.zoom),0,Math.PI*2);ctx.stroke();}
     }
    }
    const action=hit?.meal??hit?.action??"Hors de vue dans ce relevé.";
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
  return ()=>{requestDraw.current=()=>{};resolveOrigin.current=null;cancelAnimationFrame(raf);rect.disconnect();renderer.dispose();hits.current=[];uptakeTargets.current=[];document.removeEventListener("visibilitychange",visibility);};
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
 const canExplore=chosen.scene.plant?chosen.scene.plant.phase>0:!!chosen.scene.shoot;
 const open=()=>{
  const el=dialog.current;if(!el||el.open)return;
  el.showModal();
  setPrevious(null);setTracked(null);setPicked(null);
  openingView.current=kqCutawayPreset("surface",{width:el.clientWidth||window.innerWidth,height:el.clientHeight||window.innerHeight},canExplore);
  setView(openingView.current);
  setActive(true);
 };
 useEffect(()=>{
  if(!requestedPanel||disabled||actionLocked)return;
  const frame=requestAnimationFrame(()=>{
    const el=dialog.current;if(!el?.isConnected||!trigger.current?.getClientRects().length)return;
    if(!el.open){el.showModal();setActive(true);}
    setPrevious(null);setPicked(null);setTracked(null);setOverlay(false);setJournal(false);setReplay(null);
    setFromAuxiliaries(false);setPbiView(false);
    if(requestedPanel==="health"||requestedPanel==="water"&&!renderActions&&running&&props.renderCare){
      setActionPanel(null);setInterventions(false);
      openTask(requestedPanel==="health"?"health":"manual");
    }else if(requestedPanel==="release"){
      setActionPanel("life");setInterventions(true);setPbiOpen(true);setPin(null);
    }else{
      setInterventions(true);setActionPanel(requestedPanel==="actions"?(renderActions?"reserve":null):requestedPanel);
    }
    onPanelOpened?.();
  });
  return ()=>cancelAnimationFrame(frame);
 },[requestedPanel,onPanelOpened,disabled,actionLocked,renderActions,openTask,running,props.renderCare]);
 const close=()=>{if(!actionLocked&&!pbiBusy)dialog.current?.close();};
 const finish=()=>{soilNoteOpener.current=null;setOverlay(false);setCell(null);care.reset();cancelBend();departingCut.current=null;stripFinger.current=null;setFreeStripLine(null);setTrainingOpen(false);setTrainingPick(null);setAutoFlow(null);flowBaseline.current=null;setNutrientView(null);setPbiOpen(false);setFromAuxiliaries(false);setPbiView(false);setPbiPick(null);setPbiError("");setActionPanel(null);setLocating(null);setPin(null);if(!handoff.current)onCutawayExit?.();setActive(false);setJournal(false);setReplay(null);setInterventions(false);setPlayingHistory(false);setClean(false);if(!handoff.current)trigger.current?.focus();handoff.current=false;};
 function fromClient(x:number,y:number){const el=canvas.current!,rect=el.getBoundingClientRect();return {x:(x-rect.left)*el.width/rect.width,y:(y-rect.top)*el.height/rect.height};}
 function world(p:Point){const {scale,x,y}=transform.current;return {x:(p.x-x)/scale,y:(p.y-y)/scale};}
 function update(cam:Camera){
  wormFrame.current=null;
  const el=canvas.current;
  setView(el?kqCutawayBounds(cam,el,canExplore):cam);
  setTracked(null);
 }
 function jump(dest:KqCutawayView){
  const el=canvas.current;
  if(!el)return;
  setPrevious(lastCam.current);
  update(kqCutawayPreset(dest,el,canExplore,dest==="canopy"?kqBedCanopyLayout(chosen.scene.plant,chosen.scene.shoot)?.tip.y:undefined));
 }
 function zoom(factor:number, center?:Point){
  const before=lastCam.current;const next=clamp(before.zoom*factor,canvas.current?kqCutawayMinimum(canvas.current,canExplore):1,maxZoom);
  if(next===before.zoom)return;
  setPrevious(before);update({zoom:next,x:center?center.x+(before.x-center.x)*before.zoom/next:before.x,y:center?center.y+(before.y-center.y)*before.zoom/next:before.y});
 }
 function mineralAt({x,y}:Point){
  return uptakeTargets.current.some(p=>Math.hypot(p.x-x,p.y-y)<=p.radius);
 }
 function pointerStart(e:PointerEvent<HTMLCanvasElement>){
  if(e.pointerType==="mouse"&&e.button!==0)return;
  if(trainingVisible&&props.visualFreeCutTrial&&trainingMode==="tie"){
   if(bendFinger.current)return;
   const point=world(fromClient(e.clientX,e.clientY));
   const el=e.currentTarget,margin=25/(transform.current.scale*el.getBoundingClientRect().width/el.width);
   const target=branchHandles.map(h=>({...h,d:Math.hypot(point.x-h.tip.x,point.y-h.tip.y)})).filter(h=>h.d<=margin).sort((a,b)=>a.d-b.d)[0];
   if(!target)return;
   const angle=freeCutState.bends?.[target.id]??0;
   bendFinger.current={pointer:e.pointerId,branch:target.id,base:target.base,start:Math.atan2(point.y-target.base.y,point.x-target.base.x),previous:angle,angle};
   setBendBefore(freeCutState);setBendId(target.id);setBendDraft(null);el.setPointerCapture(e.pointerId);
   return;
  }
  if(trainingVisible&&props.visualFreeCutTrial&&trainingMode==="leaf"){
   if(stripFinger.current)return;
   const point=world(fromClient(e.clientX,e.clientY));
   if(point.x<stripLineBounds.left||point.x>stripLineBounds.right||point.y<stripLineBounds.top||point.y>stripLineBounds.bottom)return;
   e.currentTarget.setPointerCapture(e.pointerId);
   stripFinger.current={id:e.pointerId,previous:freeStripLine};
   setFreeStripLine(point.y);
   return;
  }
  e.currentTarget.setPointerCapture(e.pointerId);
  const p=fromClient(e.clientX,e.clientY);moving.current.set(e.pointerId,p);
  const [a,b]=moving.current.values();
  gesture.current=b?{start:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},cam:lastCam.current,span:Math.hypot(a.x-b.x,a.y-b.y),changed:true}:{start:p,cam:lastCam.current,span:0,changed:false,mineral:mineralAt(world(p))};
 }
 function pointerMove(e:PointerEvent<HTMLCanvasElement>){
  const finger=bendFinger.current;
  if(finger?.pointer===e.pointerId){
   const point=world(fromClient(e.clientX,e.clientY));
   if(Math.hypot(point.x-finger.base.x,point.y-finger.base.y)<4)return;
   const delta=Math.atan2(point.y-finger.base.y,point.x-finger.base.x)-finger.start;
   finger.angle=finger.previous+Math.atan2(Math.sin(delta),Math.cos(delta));
   setBendDraft(finger.angle);
   return;
  }
  if(stripFinger.current?.id===e.pointerId){
   const point=world(fromClient(e.clientX,e.clientY));
   setFreeStripLine(clamp(point.y,stripLineBounds.top,stripLineBounds.bottom));
   return;
  }
  const g=gesture.current;if(!g||!moving.current.has(e.pointerId))return;
  moving.current.set(e.pointerId,fromClient(e.clientX,e.clientY));const [a,b]=moving.current.values();
  const p=b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a;
  const scale=kqCutawayScale(canvas.current!)*g.cam.zoom;
  const dx=(p.x-g.start.x)/scale,dy=(p.y-g.start.y)/scale;
  if(!g.changed&&Math.hypot(dx,dy)<7/g.cam.zoom)return;
  if(!g.changed)setPrevious(g.cam);
  g.changed=true;
  const next=clamp(g.cam.zoom*(b&&g.span>0?Math.hypot(a.x-b.x,a.y-b.y)/g.span:1),kqCutawayMinimum(canvas.current!,canExplore),maxZoom);
  const anchor={x:g.cam.x+(g.start.x-canvas.current!.width/2)/scale,y:g.cam.y+(g.start.y-canvas.current!.height/2)/scale};
  const ratio=g.cam.zoom/next;
  update({zoom:next,x:anchor.x+(g.cam.x-dx-anchor.x)*ratio,y:anchor.y+(g.cam.y-dy-anchor.y)*ratio});
 }
 function pointerEnd(e:PointerEvent<HTMLCanvasElement>,cancelled=false){
  const finger=bendFinger.current;
  if(finger?.pointer===e.pointerId){
   bendFinger.current=null;setBendDraft(null);
   if(!cancelled&&Math.abs(finger.angle-finger.previous)>.02){
    setFreeCutState(s=>moveTrialBranch(s,finger.branch,finger.angle));
    setTrainingNote("Rameau orienté. Les autres restent en place.");
   }
   return;
  }
  if(stripFinger.current?.id===e.pointerId){
   const previous=stripFinger.current.previous;stripFinger.current=null;
   if(cancelled)setFreeStripLine(previous);
   return;
  }
  const g=gesture.current;moving.current.delete(e.pointerId);
  if(moving.current.size){const p=moving.current.values().next().value as Point;gesture.current={start:p,cam:lastCam.current,span:0,changed:true};return;}
  gesture.current=null;
  if(cancelled||!g||g.changed)return;
  if(actionLocked||pbiBusy)return;
  setJournal(false);
  const {x,y}=world(fromClient(e.clientX,e.clientY));
  if(pbiPick){pickPbi(x,y);return;}
  if(pbiOpen)return;
  if(locating){
   if(x<60||x>940||(locating.surface?(y<75||y>157):(y<125||y>=520))){
    setLocationError(locating.surface?"Touche la surface, entre les deux bords du bac.":"Touche l’intérieur de la terre, entre les deux bords du bac.");return;
   }
   restoredPlacementPanel.current=true;
   if(locating.surface)acceptSite({x:Math.round(x),layer:0});
   else{
    const depth=clamp(Math.floor((y-125)*1000/395),0,999);
    acceptSite({x:Math.round(x),layer:Math.floor(depth*3/1000) as 0|1|2,y:depth});
   }
   return;
  }
  if(replay===null&&props.olla&&Math.abs(props.olla.x-x)<54&&y>=80&&y<275){direct("olla");return;}
  if(trainingVisible&&y<125){
   const pixelRatio=canvas.current!.width/Math.max(1,canvas.current!.clientWidth);
   if(props.visualFreeCutTrial){
    const type=trainingMode==="tip"?"stem":"leaf";
    setFreeCutPick(findFreeSpecimenCut(freeGraph,freeCutState,type,{x,y},(type==="stem"?13:4)*pixelRatio/transform.current.scale));
    return;
   }
   const mark=nearestBedTrainingTarget(trainingOptions,trainingMode,x,y,25*pixelRatio/transform.current.scale);
   setTrainingPick(mark?.id??null);
   return;
  }
  const onMineral=replay===null&&!previewMulch&&(g.mineral||mineralAt({x,y}));
  const targets=hits.current.map(h=>({h,d:onMineral&&h.kind==="roots"?0:h.body||h.sample
   ?(h.body??h.sample!).reduce((best,p)=>Math.min(best,Math.hypot(p.x-x,p.y-y)),Infinity)
   :Math.hypot(h.x-x,h.y-y)})).sort((a,b)=>a.d-b.d);
  // Very small animals get a modest tap margin in overview, but nearby
  // material still wins unless the touch was actually on the inhabitant.
  const canvasScale=transform.current.scale;
  const pixels=canvas.current!.width/canvas.current!.getBoundingClientRect().width;
  const nearActor=targets.find(a=>(isFamily(a.h.kind)||a.h.kind==="pbi")&&a.d<Math.min(38,(12*pixels)/canvasScale));
  const nearest=(onMineral?targets.find(a=>a.h.kind==="roots"):nearActor)??targets[0];
  if(nearest&&(nearActor||nearest.d<28/lastCam.current.zoom)){wormFrame.current=nearest.h.kind==="worms"?nearest.h:null;setInterventions(false);setPicked(nearest.h);setTracked(null);setCell(null);return;}
  if(x>=0&&x<=W&&y>=125&&y<=H){soilNotePointer.current=false;soilNoteOpener.current=e.currentTarget;setInterventions(false);setCell(kqBedLayerAt(y)*8+clamp(Math.floor(x/W*8),0,7));setOverlay(true);setPicked(null);}
 }
 function keyboard(e:KeyboardEvent<HTMLCanvasElement>){
  if(e.key==="+"||e.key==="="||e.key==="-"){e.preventDefault();zoom(e.key==="-"?.70:1.43);return;}
  const offsets:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  const shift=offsets[e.key];if(!shift)return;
  e.preventDefault();const cam=lastCam.current;update({...cam,x:cam.x+shift[0]*80/cam.zoom,y:cam.y+shift[1]*80/cam.zoom});
 }
 const openWater=()=>{
  if(props.renderCare){care.open("manual");return;}
  if(onWater){handoff.current=true;close();onWater();}
 };
 const openHealth=()=>{
  if(props.renderCare){care.open("health");return;}
  if(onHealth){handoff.current=true;close();onHealth();}
 };
 const openLiquid=(code?:KqWarehouseNutritionCode)=>{
  if(props.renderCare){care.open("products",code);return;}
  if(onNutrition){handoff.current=true;close();onNutrition(code);}
 };
 const direct=(panel:InternalBedPanel)=>{
  if(panel==="companions"&&renderActions)requestAnimationFrame(()=>{
   dialog.current?.querySelector<HTMLButtonElement>('[data-cutaway-panel="companions"] [data-menu-back]')?.focus({preventScroll:true});
  });
  setNutrientView(null);
  if(renderActions){
   setFromAuxiliaries(false);setPbiView(false);setActionPanel(panel);setInterventions(true);setPicked(null);setTracked(null);setOverlay(false);setJournal(false);setReplay(null);setPlayingHistory(false);return;
  }
  if(panel==="water"){if(onWater){openWater();}return;}
  if(panel==="shop"||panel==="olla")return;
  handoff.current=true;close();onPanel?.(panel==="air"?"life":panel);
 };
 const microbes=kqMicrobialActivity(chosen.scene.feeding,chosen.scene.bacterialRespiration);
 const microLayer=Number(picked?.id.split("-")[1]);
 function focusLayer(i:number,group:"fungi"|"bacteria"){
  const hit=hits.current.find(h=>h.id===group+"-"+i);
  if(!hit)return;
  observe(hit.id);
  setPrevious(lastCam.current);
  setView({x:hit.x,y:hit.y,zoom:group==="bacteria"?10:7});
  setTracked(hit.id);
 }
 const pickedActor=picked?chosen.actors.find(a=>a.key===picked.id):null;
 const relocatable=pickedActor&&props.onRelocateIndividual&&replay===null&&pickedActor.health>0;
 const isLastActor=!!pickedActor&&latest.actors.filter(a=>a.group===pickedActor.group&&a.health>0).length<2;
 const preventVacating=isLastActor&&!props.canVacateFauna;
 const pickedCompanion=picked?.kind==="companion"?chosen.scene.companions?.find(p=>"companion:"+p.id===picked.id):null;
 const pickedPbi=picked?.kind==="pbi"?chosen.scene.pbi?.find(p=>p.id===picked.id):null;
 const visiblePbi=chosen.scene.pbi?.filter(p=>p.visible&&p.population?.total!==0)??[];
 const namedOptions=chosen.actors;
 const namedGroups=[
  ...KQ_BED_WORM_GUILDS.map(guild=>({id:guild,label:KQ_BED_WORM_LABELS[guild].name,actors:namedOptions.filter(actor=>actor.key.startsWith(guild+":"))})),
  ...(["springtails","woodlice"] as const).map(kind=>({id:kind,label:labels[kind],actors:namedOptions.filter(actor=>actor.kind===kind)})),
 ].filter(group=>group.actors.length);
 function observe(value:string){
  const target=hits.current.find(h=>h.id===value||h.kind===value);
  const actor=namedOptions.find(a=>a.key===value);
  const release=visiblePbi.find(p=>p.id===value);
  wormFrame.current=target?.kind==="worms"?target:null;
  setPicked(target??(actor?{id:actor.key,kind:actor.kind,label:actor.label,x:W/2,y:H/2,action:"Observation en cours…",detail:""}:release?{id:release.id,kind:"pbi",label:KQ_BED_PBI_SPECIES[release.code].label,x:W/2,y:H/2,action:KQ_BED_PBI_STATUS[release.effect],detail:""}:null));
  setInterventions(false);setTracked(null);setOverlay(false);setJournal(false);
 }
 const population=bed.pbi?.status==="current"?bed.pbi.population:undefined;
 const populationOpen=actionPanel==="life"&&pbiView&&!!population;
 const uncounted=population?visiblePbi.filter(p=>!p.population):visiblePbi;
 function switchPopulation(open:boolean){
  setFromAuxiliaries(!open);setPbiView(open);
  requestAnimationFrame(()=>dialog.current?.querySelector<HTMLButtonElement>(open?"[data-pbi-back]":"[data-pbi-open]")?.focus({preventScroll:true}));
 }
 function followPbi(id:string){
  const target=hits.current.find(h=>h.id===id);
  observe(id);
  setPrevious(lastCam.current);
  setView({x:target?.x??W/2,y:target?.y??H/2,zoom:Math.max(lastCam.current.zoom,10)});
  setTracked(id);
 }
 const pbiResidents=(bed.pbi||pbiRunId)&&<section className={css.pbiResidents} data-bed-pbi-residents aria-label="Auxiliaires PBI">
   {population?<div data-pbi-counts>
    <div className={css.pbiStats}><b>{population.partial?"Relevé partiel":"Effectif simulé"} · {population.area} m²</b>
     <strong>{population.total} · {perSquareMetre(population.total,population.area)}</strong></div>
    <div className={css.pbiStats}><span>Adultes <b>{population.adults}</b></span><span>Jeunes <b>{population.young}</b></span></div>
    {population.total>0&&<div className={css.pbiStages} aria-hidden="true"><i style={{width:100*population.adults/population.total+"%"}}/></div>}
    {population.species.map(count=>{
     const entries=visiblePbi.filter(p=>p.code===count.code&&p.population);
     const name=KQ_BED_PBI_SPECIES[count.code].label;
     const split=entries.length>1;
     return <div key={count.code} data-pbi-species={count.code} className={css.pbiSpecies}>
      {entries.length!==1&&<div className={css.pbiStats}><b>{name}</b><strong>{count.total}</strong></div>}
      {entries.map((p,i)=><button type="button" key={p.id} data-sylvain-target="living-inhabitant" data-bed-pbi-follow={p.code} data-bed-pbi-release={p.id}
       disabled={actionLocked} onClick={()=>followPbi(p.id)}>
       <span><b>{split?<><span className={css.sr}>{name} · </span>Lâcher J{p.day} · nº {i+1}</>:name}</b>
       <small>Adultes {p.population!.adults} · Jeunes {p.population!.young}{p.life?.foodLimited?" · Ration limitée":""}</small></span>
       <strong>{p.population!.total} <span aria-hidden="true">›</span></strong>
      </button>)}
      {!entries.length&&<PbiBalance count={count}/>}
     </div>;
    })}
    {uncounted.length>0&&<small>Autres lâchers · effectif inconnu</small>}
   </div>:<header><strong>Auxiliaires PBI</strong>{bed.pbi?.status==="current"&&<span>{visiblePbi.length} lâcher{visiblePbi.length===1?"":"s"} visible{visiblePbi.length===1?"":"s"}</span>}</header>}
   {bed.pbi?.status==="unavailable"&&<small>Relevé indisponible.</small>}
         {uncounted.length>0&&<ul>{uncounted.map(p=><li key={p.id}><button type="button" data-sylvain-target="living-inhabitant" data-bed-pbi-follow={p.code} data-bed-pbi-release={p.id} disabled={actionLocked} onClick={()=>observe(p.id)}>
          <span><b>{KQ_BED_PBI_SPECIES[p.code].label}</b><small>{p.life?KQ_PBI_STAGES[p.life.stage]:KQ_BED_PBI_STATUS[p.effect]}{props.onWithdrawPbi?` · Lâcher J${p.day}`:""}{p.life?.foodLimited?" · Nourriture limitée":""}</small></span><span aria-hidden="true">›</span>
         </button></li>)}</ul>}
         {populationOpen&&pbiRunId&&running&&<button type="button" data-bed-pbi-place disabled={actionLocked} onClick={()=>{setPbiOpen(true);setPin(null);}}>Lâcher un auxiliaire</button>}
         {props.pbiPrevention}
         {bed.pbi?.status==="current"&&bed.pbi.releases.some(p=>!p.visible)&&<details><summary>Lâchers terminés</summary>
          <ul>{bed.pbi.releases.filter(p=>!p.visible).map(p=><li key={p.id} data-bed-pbi-ended={p.life?.endReason}>{KQ_BED_PBI_SPECIES[p.code].label} · Lâcher J{p.day} · {describeKqBedPbiEnd(p)}</li>)}</ul>
         </details>}
  </section>;
 const observePicker=<label className={css.select}><span className={css.sr}>Observer un habitant ou une matière</span><select data-sylvain-target={namedOptions.length || visiblePbi.length || chosen.scene.worms || chosen.scene.springtails || chosen.scene.woodlice ? "living-inhabitant" : undefined} disabled={!!locating||!!actionLocked||pbiOpen} value={(pickedActor?pickedActor.key:picked?.kind==="companion"||picked?.kind==="gallery"||picked?.kind==="pbi"?picked.id:picked?.kind)??""} onChange={e=>observe(e.target.value)}>
       <option value="">{props.onRelocateIndividual?"Choisir un habitant…":"Observer…"}</option>{namedGroups.map(group=><optgroup key={group.id} label={group.label}>{group.actors.map(a=><option key={a.key} value={a.key}>{a.label} · nº {a.id}</option>)}</optgroup>)}
       {!!chosen.scene.companions?.length&&<optgroup label="Plantes compagnes">{chosen.scene.companions.map(p=><option key={p.id} value={"companion:"+p.id}>{KQ_BED_COMPANION_NAMES[p.species]} · {kqBedPlantPositionLabel(p)}</option>)}</optgroup>}
       {!!visiblePbi.length&&<optgroup label="Auxiliaires lâchés">{visiblePbi.map(p=><option key={p.id} value={p.id}>{KQ_BED_PBI_SPECIES[p.code].label} · {p.elapsedDays===0?"aujourd’hui":`${p.elapsedDays} j`}</option>)}</optgroup>}
       {!!chosen.scene.gallerySegments?.length&&<optgroup label="Galeries">{chosen.scene.gallerySegments.map(g=><option key={g.id} value={"gallery:"+g.id}>Passage {g.id}{g.inherited?" · hérité":""}</option>)}</optgroup>}
       {Object.entries(labels).filter(([v])=>v!=="companion"&&v!=="gallery"&&v!=="pbi"&&!namedOptions.some(a=>a.kind===v)).map(([v,name])=><option key={v} value={v} disabled={v==="worms"?!chosen.scene.worms:v==="springtails"?!chosen.scene.springtails:v==="woodlice"?!chosen.scene.woodlice:v==="bacteria"?!chosen.scene.bacteria?.some(Boolean):v==="fungi"?!chosen.scene.fungi:v==="roots"?!chosen.scene.roots:!shownScene.mulch}>{name}</option>)}
     </select></label>;
 const pickedPopulation=picked&&isFamily(picked.kind)?chosen.populations?.[picked.kind]:null;
 const habitat=bed.colonies?.habitat;
 const comparisons=compareKqBedTimelineCheckpoint(timeline?.checkpoint,{
  water:habitat?.waterExact??habitat?.water??undefined,
  ...getKqBedJournalCounts(bed.colonies),
 });
 const checkpointDate=kqBedDate(timeline?.checkpoint?.at);
 const openDeviceReadings=()=>{setJournal(false);setReplay(0);setPlayingHistory(false);};
 const closeSoilNote=()=>{
  setOverlay(false);setCell(null);
  (soilNoteOpener.current?.isConnected?soilNoteOpener.current:canvas.current)?.focus({preventScroll:true});
  soilNoteOpener.current=null;
 };
 const toggleIndices=(event:React.MouseEvent<HTMLButtonElement>)=>{
  if(soilNoteVisible){closeSoilNote();return;}
  soilNotePointer.current=false;soilNoteOpener.current=event.currentTarget;
  setOverlay(true);setCell(null);setJournal(false);setReplay(null);setPlayingHistory(false);
  setInterventions(false);setPicked(null);setTracked(null);
 };
 const hasNutritionJournal=getKqBedJournalNutrition(props.cycle).length>0;
 const toggleJournal=()=>{
  setNutrientView(null);
  setPicked(null);setTracked(null);setOverlay(false);setInterventions(false);setPlayingHistory(false);
  if(!timeline&&!incidentNotices.length&&!nutrientRoute&&!hasNutritionJournal){setReplay(replay===null?0:null);return;}
  if(journal||replay!==null){setJournal(false);setReplay(null);return;}
  setReplay(null);setJournal(true);
 };

 function playNutrients(phase:KqBedNutrientPhase,start:number){
  setActionPanel(null);setInterventions(false);setJournal(false);setOverlay(false);setReplay(null);setPicked(null);
  setNutrientView({key:routeKey,phase,start});
  const el=canvas.current;
  const actorId=phase==="matter"?nutrientRoute?.matter?.[0]?.id:undefined;
  const carrier=actorId?(hits.current.find(a=>a.id===actorId)??latest.scene.actorOrigins?.[actorId]):undefined;
  if(el){setPrevious(lastCam.current);update(kqCutawayBounds(nutrientCamera(el,phase,carrier),el,canExplore));}
 }
 const startNutrients=()=>{if(nutrientRoute)playNutrients(kqBedFlowPhases(nutrientRoute)[0],performance.now());};
 const species=(route:KqBedNutrientRoute)=>[
  ...(route.matter?.some(a=>a.kind==="worms")?["Vers"]:[]),
  ...(route.matter?.some(a=>a.kind==="woodlice")?["Cloportes"]:[]),
 ].join(" + ");
 const phaseLabel=(phase:KqBedNutrientPhase)=>phase==="matter"?"Matière":phase==="release"?"Libérés":"Prélevés";
 const airOpen=interventions&&actionPanel==="air"&&!!renderActions&&!locating&&!pbiOpen;
 const menuTitle=actionPanel==="companions"?"Plantes compagnes":actionPanel==="water"?"Eau":actionPanel==="life"?"Habitants":actionPanel==="reserve"?"Nutrition":null;
 const paperPanel=!!renderActions&&!populationOpen&&!!menuTitle;
 const dashboardOpen=airOpen||(interventions&&paperPanel&&!locating&&!pbiOpen);
 const firstWorm=dashboardOpen?namedOptions.find(a=>a.kind==="worms"):null;
 const closeActionPanel=()=>{
  const button=dialog.current?.querySelector<HTMLButtonElement>('[data-cutaway-dashboard] button[aria-expanded="true"]');
  setActionPanel(null);setPin(null);setInterventions(false);button?.focus({preventScroll:true});
 };
 const bedCommands:readonly BedCommand[]=replay===null?["shop","indices","journal"]:["indices","journal"];
 const activeBedCommand=bedCommands.includes(bedCommand)?bedCommand:bedCommands[0];
 const changeBedCommand=(direction:-1|1)=>setBedCommand(current=>{
  const index=Math.max(0,bedCommands.indexOf(current));
  return bedCommands[(index+direction+bedCommands.length)%bedCommands.length];
 });
 const commandsLocked=!!locating||!!actionLocked||pbiOpen;
 const currentCommandLabel=activeBedCommand==="shop"?"Aménager":activeBedCommand==="indices"?"Indices":"Journal";
 const motionStopped=paused||still;
 const motionLabel=motionStopped?"Reprendre l’animation":"Mettre l’animation en pause";
 const toggleMotion=()=>{if(still){setAllowMotion(true);setPaused(false);}else setPaused(value=>!value);};
 const showBedFooter=!((props.visualLightTrial||props.visualFreeCutTrial)&&trainingVisible);
 const observedDate=chosen.observedAt>0 ? new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Paris"}).format(chosen.observedAt):null;
 return <>
  <button ref={trigger} className={css.open} type="button" onClick={open} aria-label="Ouvrir Mon bac en plein écran" disabled={disabled} data-sylvain-target="living-bed" data-bed-ecosystem-open><canvas ref={preview} width={480} height={250} aria-hidden="true" data-bed-cover={liveScene.mulch??"bare"} data-bed-cover-preview={!!previewMulch||undefined}/><span>Voir de près</span></button>
  {previewMulch&&<small role="status" data-bed-mulch-preview>Aperçu non posé · {KQ_MULCH_LABELS[previewMulch]}</small>}
  <dialog ref={dialog} onClose={finish} onCancel={e=>{e.preventDefault();e.stopPropagation();if(pbiBusy)return;if(pbiPick){setPbiPick(null);return;}if(pbiOpen){closeAuxiliaries();return;}if(care.visible){care.back();return;}if(locating){setLocating(null);return;}if(actionLocked){onCancelAction?.();return;}if(dashboardOpen){closeActionPanel();return;}if(showingRoute){setNutrientView(null);setJournal(true);return;}if(trainingOpen){setTrainingOpen(false);setTrainingPick(null);return;}if(soilNoteVisible){closeSoilNote();return;}close();}} className={css.dialog} aria-labelledby={care.visible?titleId+"-care":titleId} data-bed-ecosystem data-loic-lot-zone={zoneId} data-loic-lot-run={props.plantRunId} data-clean={clean||undefined} data-training-active={trainingVisible||undefined}>
   {active&&<>
    <canvas inert={care.visible||dashboardOpen} className={css.canvas} ref={canvas} tabIndex={0} role="img" data-plant-saved={shownScene.trained?.revision} data-plant-tick={shownScene.trained?.tick} data-plant-display={shownScene.trained?"saved":shownScene.suppressPlantFallback?"waiting":"illustration"} data-bed-extra-deposit={bed.topdress?.code} aria-label="Coupe animée : de la plante aux racines. Glisse ou utilise les flèches pour explorer ; plus et moins règlent le zoom."
     // The touch ends on the canvas after pointerUp restores the menu.
     // Suppress its synthetic click so it cannot activate the control now under the finger.
     onTouchEnd={event=>{if(actionPanel==="companions"&&event.cancelable)event.preventDefault();}}
     onPointerDown={pointerStart} onPointerMove={pointerMove} onPointerUp={e=>pointerEnd(e)} onPointerCancel={e=>pointerEnd(e,true)} onLostPointerCapture={e=>{if(bendFinger.current?.pointer===e.pointerId)pointerEnd(e,true);}} onKeyDown={keyboard}
     onWheel={e=>{if(e.ctrlKey||!e.deltaY||actionLocked)return;const cam=lastCam.current;const ratio=e.deltaMode===1?17:e.deltaMode===2?180:1;update({...cam,y:cam.y+clamp(e.deltaY*ratio,-200,200)*canvas.current!.width/canvas.current!.clientWidth/transform.current.scale});}}/>
    {!clean&&<div inert={care.visible} className={css.chrome} data-air-menu={airOpen||undefined} data-bed-menu={dashboardOpen||undefined}>
    <header className={css.top}>
     <div><h2 id={titleId}>Mon bac{replay===null&&running&&<> <KqBedPlantAge cycle={cycle} now={serverNow??observedAt}/></>}</h2><p>{replay===null?(chosen.phase??"Sol en repos"):"Relevé passé"}{replay===null&&previewMulch?` · Aperçu non posé : ${KQ_MULCH_LABELS[previewMulch]}`:chosen.spatial.cover? ` · ${KQ_MULCH_LABELS[chosen.spatial.cover]}`:""}</p>{replay===null&&activeIncidentNotices.length>0&&<p data-bed-incident-clue>{activeIncidentNotices.length} signe{activeIncidentNotices.length>1?"s":""} à surveiller · Relevés</p>}{canExplore&&chosen.foliageLabel&&<p data-bed-foliage={chosen.scene.foliageTone}>{chosen.foliageLabel}</p>}{active&&running&&replay===null&&pbiRunId&&props.renderCare&&onHealth&&<KqBedHealthBadge runId={pbiRunId} zoneId={zoneId} refreshKey={`${bed.revision}:${Math.floor((observedAt??0)/60000)}`} onOpen={openHealth} disabled={disabled||commandsLocked} paused={care.visible}/>}</div>
     {shownScene.suppressPlantFallback&&!trained&&<div className={css.canopyLoading} data-plant-error={canopyFailed}>
      <p role="status">{canopyFailed==="read"?"Plante indisponible pour le moment. Relevé non reçu.":canopyFailed==="draw"?"Plante indisponible pour le moment. Dessin non chargé.":"Chargement de ta plante…"}</p>
      {canopyFailed&&<button type="button" onClick={retryCanopy}>Réessayer</button>}
     </div>}
    <div className={css.topActions} data-bed-playback-actions={!!renderActions&&showBedFooter||undefined}>
      <button type="button" onClick={()=>setClean(true)} disabled={!!locating||!!actionLocked||pbiOpen} aria-label="Masquer les commandes">Vue seule</button>
      <button type="button" onClick={close} disabled={actionLocked||pbiBusy} className={css.exit}>Fermer <span aria-hidden="true">×</span></button>
      {renderActions&&showBedFooter&&<button type="button" className={css.playback} data-bed-playback={motionStopped?"paused":"playing"}
       aria-label={motionLabel} title={motionLabel} onClick={toggleMotion}>
       {motionStopped?<Play size={22} fill="currentColor" aria-hidden="true"/>:<Pause size={22} fill="currentColor" aria-hidden="true"/>}
      </button>}
     </div>
    </header>
    {shownScene.suppressPlantFallback&&trained&&canopyFailed&&<p className={css.freshness} role="status" data-plant-error={canopyFailed}>Dernière forme confirmée · actualisation indisponible.</p>}
    {freshness==="unavailable"&&replay===null&&<p className={css.freshness} role="status">Dernier relevé conservé. Nouvelle tentative automatique.</p>}
    <div className={css.viewTools}>{canExplore&&<div className={css.cutawayJumps} role="group" data-kq-palette="choices" aria-label="Explorer la coupe">
     <button type="button" onClick={()=>jump("whole")} disabled={!!locating||!!actionLocked} title="Voir la plante et le bac">Ensemble</button>
     <button type="button" onClick={()=>jump("canopy")} disabled={!!locating||!!actionLocked}>Cime</button>
     {props.plantRunId&&running&&replay===null&&!pbiPick&&!pbiOpen&&<KqPlantCare pattern={pattern} foliageLabel={latest.foliageLabel} onSaved={onSaved} key={props.plantRunId} runId={props.plantRunId} zoneId={props.zoneId} disabled={!!disabled||!!locating||!!actionLocked}/>}
     {canUseTraining&&<button type="button" data-bed-training-open aria-expanded={trainingVisible}
        disabled={!!locating||!!actionLocked||pbiOpen} onClick={()=>{
         setTrainingOpen(!trainingOpen);setTrainingPick(null);setFreeCutPick(null);
         if(!trainingOpen){setInterventions(false);setOverlay(false);setJournal(false);setPicked(null);setTracked(null);
          const el=canvas.current;
          if(el){setPrevious(lastCam.current);update(props.visualFreeCutTrial?freeCutCamera(el):kqCutawayTrainingPreset(el,props.visualLightTrial?trainingArtTop:kqBedCanopyLayout(latest.scene.plant,latest.scene.shoot)?.tip.y));}}
        }}>Conduire</button>}

     <button type="button" onClick={()=>jump("surface")} disabled={!!locating||!!actionLocked}>Surface</button>
     <button type="button" onClick={()=>jump("soil")} disabled={!!locating||!!actionLocked}>Racines</button>
    </div>}<div className={css.zoom} role="group" aria-label="Cadrage">
     <button type="button" aria-label="Zoom avant" onClick={()=>zoom(1.48)} disabled={view.zoom>=maxZoom}>+</button>
     <button type="button" aria-label="Zoom arrière" onClick={()=>zoom(1/1.48)} disabled={view.zoom<=minimumZoom+.0001}>−</button>
     <button type="button" aria-label="Retour au cadrage précédent" disabled={!previous} onClick={()=>{if(previous){const cam=lastCam.current;update(previous);setPrevious(cam);}}}>↶</button>
    </div></div>
    <div className={css.dock}>
    <div data-farm-guide-host />
    {trainingVisible&&props.visualFreeCutTrial&&<section className={css.training} aria-label="Taille libre de la plante" data-bed-free-cut
      data-free-leaves={freeParts.leaves.length} data-free-stems={freeParts.stems.length} data-free-pick={freeCutPick?.id}
      data-free-height={freeCutPick?.kind==="stem"?freeCutPick.at.toFixed(3):undefined} data-free-kept={keptFreeShoots.length} data-strip-line={freeStripLine??undefined} data-strip-count={stripPreview?.leafLoss.length} data-strip-work={stripPreview?.workMinutes} data-free-readings={freeReads} data-bend-handles={JSON.stringify(branchHandles)} data-branch-tiers={JSON.stringify(branchHandles.map(h=>freeParts.stems.filter(stem=>freeParts.leaves.some(leaf=>leaf.segment===stem.id&&leaf.ownerShoot===h.id)).length))} data-bend-positions={JSON.stringify(freeCutState.bends??{})} data-bend-preview={bendDraft??undefined} data-bend-light={bendLight?JSON.stringify(bendLight):undefined}>
      <header><div><strong>Conduire la plante</strong><small>Essai privé</small></div>
       <button type="button" aria-label="Quitter la taille" onClick={()=>{cancelBend();setTrainingOpen(false);setFreeCutPick(null);}}>×</button></header>
      <div className={css.trainingTools} role="group" data-kq-palette="choices" aria-label="Choisir le geste">
       <button type="button" data-free-mode="leaf" aria-pressed={trainingMode==="leaf"} onClick={()=>{cancelBend();setTrainingMode("leaf");setFreeCutPick(null);setFreeStripLine(null);setTrainingNote("");}}>Effeuiller</button>
       <button type="button" data-free-mode="stem" aria-pressed={trainingMode==="tip"} onClick={()=>{cancelBend();setTrainingMode("tip");setFreeCutPick(null);setFreeStripLine(null);setTrainingNote("");}}>Tailler</button>
       <button type="button" data-free-mode="bend" aria-pressed={trainingMode==="tie"} onClick={()=>{cancelBend();setTrainingMode("tie");setFreeCutPick(null);setFreeStripLine(null);setTrainingNote("");}}>Palisser</button>
      </div>
      {trainingMode==="tie"?<div className={css.trainingTools}>
       {branchHandles.length>0&&<select aria-label="Choisir le rameau au clavier" value={bendId??""} onChange={e=>{setBendBefore(freeCutState);setBendId(e.target.value||null);setBendDraft(null);}}>
       <option value="">Choisir un rameau</option>{branchHandles.map((h,i)=><option key={h.id} value={h.id}>Rameau {i+1}</option>)}</select>}
       {bendId&&<label className={css.stripHeight}>Orientation <input aria-label="Orientation du rameau" type="range" min={-60} max={60} step={2}
         value={Math.round((freeCutState.bends?.[bendId]??0)*180/Math.PI)}
         onChange={e=>{const a=Number(e.target.value)*Math.PI/180;setFreeCutState(s=>moveTrialBranch(s,bendId,a));}}/></label>}
      </div>:<div className={css.trainingTools}>
       {trainingMode==="leaf"
       ?<label className={css.stripHeight}>Hauteur du trait <input type="range" min={stripLineBounds.top} max={stripLineBounds.bottom} step="1"
         value={Math.round(freeStripLine??stripLineBounds.bottom)} onChange={e=>setFreeStripLine(Number(e.target.value))}/></label>
       :<select aria-label="Choisir une partie au clavier" value={freeCutPick?.id??""} onChange={e=>{
        const id=e.target.value;setFreeCutPick(id?{kind:"stem",id,at:(freeParts.stems.find(s=>s.id===id)?.limit??1)*.5}:null);
       }}><option value="">Choisir une partie</option>
       {freeParts.stems.filter(s=>s.id!=="tronc1"&&s.limit>=.08).map(s=><option key={s.id} value={s.id}>{s.id.startsWith("tronc")?`Étages ${Number(s.id.at(-1))-1} à ${s.id.at(-1)}`:s.id==="cime"?"Cime":`Rameau ${(Number(s.id.match(/\d+$/)?.[0])||0)+1}`}</option>)}</select>}
       <button type="button" data-free-confirm disabled={trainingMode==="leaf"?!stripPreview?.leafLoss.length:!freePreview||freePreview.after===freeCutState} onClick={()=>{
        if(trainingMode==="leaf"){
         if(!stripPreview?.leafLoss.length)return;
         setFreeCutState(stripPreview.after);setFreeStripLine(null);
         setTrainingNote(`${stripPreview.leafLoss.length} feuille${stripPreview.leafLoss.length===1?" retirée":"s retirées"} · ${stripPreview.workMinutes} min de travail (essai).`);
         return;
        }
        if(!freePreview)return;
        if(freeCutPick?.kind==="stem"&&freePreview.after!==freeCutState){
         departingCut.current={cut:freeCutPick,before:freeCutState,after:freePreview.after,started:performance.now()};
         requestDraw.current();
        }
        setFreeCutState(freePreview.after);setFreeCutPick(null);setTrainingNote("Tige sectionnée. Observe les départs sous la coupe.");}}>
        {trainingMode==="tip"?"Sectionner":"Effeuiller sous le trait"}</button>
      </div>}
      <p role="status">{trainingMode==="tie"
       ? (branchHandles.length?(bendBefore&&bendLight
        ? (bendLight.opened||bendLight.shaded?`Lumière : +${bendLight.opened} éclairé(s) · ${bendLight.shaded} passé(s) à l’ombre.`:"Lumière inchangée sur les départs.")
        :"Glisse une poignée dorée. Points pleins : lumière ; points creux : ombre."):"Passe un relevé pour voir les rameaux repousser.")
       : trainingMode==="leaf"
       ? (stripPreview?`${stripPreview.leafLoss.length} feuille${stripPreview.leafLoss.length===1?"":"s"} sous le trait · ${stripPreview.workMinutes} min de travail`:trainingNote||"Trace un trait à la hauteur voulue.")
       : freePreview&&freeCutPick?.kind==="stem"
         ? (keptFreeShoots.length?`${keptFreeShoots.length} départ${keptFreeShoots.length===1?" conservé":"s conservés"} juste sous la coupe.`:"Section visible. Les feuilles sous la coupe restent attachées.")
         :trainingNote||"Touche la tige entre deux étages."}</p>
      <button type="button" data-free-observe onClick={()=>{setFreeCutState(advanceTrialBranches);setFreeReads(s=>s+1);setFreeCutPick(null);setFreeStripLine(null);cancelBend();setTrainingNote("");}}>Relevé suivant</button>
    </section>}
    {trainingVisible&&!props.visualFreeCutTrial&&<section className={css.training} aria-label="Conduite de la plante" data-bed-training
       data-bed-training-apex={training.apex} data-bed-training-leaves={props.visualLightTrial?lightTrial.removed.length:training.leaves.length}
       data-bed-light={props.visualLightTrial?(trialReading.newLight?"ouvert":"ombre"):undefined} data-bed-light-reports={props.visualLightTrial?lightTrial.observations:undefined}
       data-bed-training-stake={training.stake} data-bed-training-tie={training.tied??""}>
     <header><div><strong>Conduire la plante</strong><small>Essai sans sauvegarde</small></div>
      <button type="button" aria-label="Quitter la conduite" onClick={()=>{setTrainingOpen(false);setTrainingPick(null);}}>×</button></header>
     <div className={css.trainingTools} role="group" data-kq-palette="choices" aria-label="Choisir le geste">
      {([["leaf","Feuille"],["tip","Pointe"],["tie","Tuteur"]] as const).map(([mode,label])=><button type="button" key={mode}
        data-bed-training-tool={mode} aria-pressed={trainingMode===mode} onClick={()=>{setTrainingMode(mode);setTrainingPick(null);setTrainingNote("");}}>{label}</button>)}
     </div>
     {trainingMode==="tie"&&!training.stake?<div className={css.trainingTools}>
      {([-1,1] as const).map(side=><button type="button" key={side} data-bed-training-stake-side={side}
       onClick={()=>{setTraining(s=>reviseBedTraining(s,{kind:"stake",side}));setTrainingNote("Tuteur posé. Choisis un rameau du même côté.");}}>
       Tuteur à {side===-1?"gauche":"droite"}</button>)}
     </div>:trainingOptions.length>0?<div className={css.trainingTools}>
      <select aria-label="Cible sur la plante" value={chosenTraining?.id??""}
       onChange={event=>setTrainingPick(event.target.value||null)}>
       <option value="">Choisir un point</option>
       {trainingOptions.map(mark=><option key={mark.id} value={mark.id}>{mark.label}</option>)}
      </select>
      <button type="button" data-bed-training-apply disabled={!chosenTraining} onClick={()=>{
        if(!chosenTraining)return;
        const leaf=props.visualLightTrial&&trainingMode==="leaf"?trialLeaf(chosenTraining.id):null;
        if(leaf){
          const next=removeTrialLeaf(lightTrial,leaf);
          if(next===lightTrial){setTrainingPick(null);setTrainingNote("Cette feuille a déjà été retirée.");return;}
          setLightTrial(next);
          setTrainingPick(null);
          setTrainingNote(leaf==="cover"?"Le départ reçoit de la lumière. Regarde au prochain relevé.":"Feuille retirée. Le départ reste dans la même lumière.");
          return;
        }
        const next=reviseBedTraining(training,{kind:"gesture",tool:trainingMode,id:chosenTraining.id});
        if(next===training){setTrainingPick(null);setTrainingNote("Geste indisponible. Aucun changement.");return;}
        setTraining(next);
        setTrainingPick(null);
        setTrainingNote(trainingMode==="leaf"?"Feuille retirée. Pas de nouvelle branche ici.":trainingMode==="tip"?
          "Pointe coupée. La reprise n’est pas immédiate.":"Rameau attaché au tuteur.");
       }}>{trainingMode==="tie"?"Attacher":"Couper"}</button>
     </div>:null}
     {(training.apex===1||training.apex===2||(props.visualLightTrial&&trialReading.newLight&&lightTrial.observations<2))&&<button type="button" data-bed-training-next
       onClick={()=>{
        const cut=training.apex===1||training.apex===2;
        if(cut)setTraining(s=>reviseBedTraining(s,{kind:"observation"}));
        if(props.visualLightTrial&&trialReading.newLight)setLightTrial(observeTrialLight);
        props.onVisualTrainingObservation?.();
        setTrainingNote(cut?(training.apex===1?"Deux départs latéraux reprennent près de la cime.":"La cime se partage en deux axes."):
          (lightTrial.observations===0?"Le petit départ éclairé s’allonge.":"Le départ devient un rameau visible."));
       }}>Relevé suivant</button>}
     <p role="status">{trainingMode==="leaf"&&training.leaves.length>=KQ_BED_TRAINING_LEAF_LIMIT
       ? `${KQ_BED_TRAINING_LEAF_LIMIT} feuilles retirées · limite de cet essai atteinte.`
       : props.visualLightTrial&&trainingMode==="leaf"&&chosenTraining
       ? (chosenTraining.id==="cover"?"Aperçu : 1 départ éclairé · 1 feuille retirée":"Aperçu : lumière inchangée · 1 feuille retirée")
       :trainingNote||"Choisis un geste, puis touche la plante."}</p>
    </section>}

    {!renderActions&&running&&lowWater&&onWater&&!interventions&&!pbiOpen&&replay===null&&
      <button className={css.nutritionSignal} type="button" data-cutaway-water-alert disabled={disabled||!!locating||!!actionLocked}
       onClick={()=>{openWater();}}>Eau basse · Voir l’arrosage</button>}
    {picked&&replay===null&&<aside className={css.note} data-opposite={picked.x<(tracked?W/2:view.x)||undefined} data-loic-inhabitant={isFamily(picked.kind) || picked.kind === "pbi" ? picked.id : undefined} aria-label="Fiche de l’habitant">
      <div ref={noteBody} className={css.noteBody} key={picked.id} tabIndex={0}>
       {pickedActor?<article data-kq-individual={pickedActor.key}>
        <div className={css.dossierTitle}><strong>{pickedActor.label} · nº {pickedActor.id}</strong>
         <span data-kq-habitat-layer={pickedActor.layer}>Couche : {["Surface","Intermédiaire","Profonde"][pickedActor.layer]}.</span></div>
        {tracked&&chosen.scene.feeding?.groups?.[pickedActor.group]&&live?.id===picked.id&&<p className={css.meal} data-bed-meal><small>Exemple accéléré ·</small> {live.action}</p>}
        <dl className={css.dossierFacts}>
         <div><dt>Âge et stade</dt><dd data-kq-individual-age>{kqBedDisplayAge(pickedActor.age)} · {pickedActor.stage==="adult"?"Adulte":"Juvénile"}</dd></div>
         <div><dt>Santé</dt><dd data-kq-individual-health>{pickedActor.health}/100</dd></div>
        </dl>
        {pickedActor.release&&<p data-bed-individual-origin><b>Dépôt :</b> {KQ_BED_WATER_LAYER_NAMES[pickedActor.release.layer]}, à {Math.round(pickedActor.release.x/10)} % depuis la gauche.</p>}
        {!(tracked&&chosen.scene.feeding?.groups?.[pickedActor.group])&&<p data-kq-habitat-live><b>{pickedActor.activity?"Activité relevée":"Mouvement illustré"} :</b> {pickedActor.activity??(live?.id===picked.id?live.action:picked.action)}</p>}
        <p>{pickedActor.role}</p>
        {pickedActor.kind==="worms"&&<p>Les turricules mêlent débris et microbes. Les microbes retiennent une partie des nutriments. Le reste peut nourrir les racines.</p>}
       </article>:pickedCompanion?<article data-kq-companion-observed={pickedCompanion.id}>
         <strong>{KQ_BED_COMPANION_NAMES[pickedCompanion.species]}</strong>
         <p>{KQ_BED_COMPANION_STAGES[pickedCompanion.stage]} · {pickedCompanion.container==="pot"?"Pot séparé":"Bac partagé"}</p>
         <p>Couvert : {pickedCompanion.cover}/100 · Racines : {pickedCompanion.roots}/100</p>
         <p>{describeKqCompanionWater(pickedCompanion)}</p>
         {describeKqCompanionNeed(pickedCompanion)&&<p data-bed-companion-need>{describeKqCompanionNeed(pickedCompanion)}</p>}
       </article>:pickedPbi?<article data-bed-pbi-observed={pickedPbi.code}>
         <div className={css.pbiStats}><strong>{KQ_BED_PBI_SPECIES[pickedPbi.code].label}</strong>{pickedPbi.population&&<b>{pickedPbi.population.total} en vie</b>}</div>
         {pickedPbi.population&&<div data-pbi-release-counts>
           <b>Adultes {pickedPbi.population.adults} · Jeunes {pickedPbi.population.young}</b>
           <PbiBalance count={pickedPbi.population}/>
         </div>}
         <p>{describeKqPbiAction(pickedPbi)} · {pickedPbi.elapsedDays===0?"Aujourd’hui":`Lâcher il y a ${pickedPbi.elapsedDays} j de jeu`}</p>
         {pickedPbi.life&&<p data-bed-pbi-stage={pickedPbi.life.stage}><b>{pbiStage(pickedPbi)}</b>{pickedPbi.life.broodDay!==undefined?` · Apparue à J${pickedPbi.life.broodDay}`:""}</p>}
         {props.onWithdrawPbi&&pickedPbi.life?.version===2&&pickedPbi.effect==="pending"&&<p>Retrait possible après le bilan.</p>}
         {pickedPbi.life?.foodLimited&&<p data-bed-pbi-food-limited><b>Nourriture limitée</b></p>}
         {pickedPbi.life?.flowerSupportUntil!==undefined&&<p data-bed-pbi-flower-support>
           <b>Compagnes fleuries au lâcher</b> · Soutien alimentaire {pickedPbi.day+pickedPbi.elapsedDays>pickedPbi.life.flowerSupportUntil?"terminé à":"jusqu’à"} J{pickedPbi.life.flowerSupportUntil}
         </p>}
         {pickedPbi.life?.lastPursuitDay!==undefined&&<p data-bed-pbi-pursuit>
           <b>Chasse après le lâcher</b> · Dernière action à J{pickedPbi.life.lastPursuitDay}
         </p>}
         {pickedPbi.life?.lastRelayDay!==undefined&&<p data-bed-pbi-relay><b>Descendance en renfort</b> · Dernier effet à J{pickedPbi.life.lastRelayDay}</p>}
         {pickedPbi.life?.vitality!==undefined&&<div className={css.pbiVitality}>
          <span>{pickedPbi.life.vitality<35?"Présence en recul":"Vitalité du groupe"} <b>{pickedPbi.life.vitality}/100</b></span>
          <meter min={0} max={100} value={pickedPbi.life.vitality} aria-label="Vitalité simulée du groupe"/>
          {pickedPbi.life.parentPresent&&<small>Génération d’origine encore présente</small>}
         </div>}
         {pickedPbi.origin&&<p data-bed-pbi-origin={pickedPbi.origin.medium} data-origin-x={pickedPbi.origin.x} data-origin-y={pickedPbi.origin.y}>Point de départ {pickedPbi.origin.medium==="soil"?"dans le sol":"sur le feuillage"} · {Math.round(pickedPbi.origin.x/10)} % depuis la gauche.</p>}
         <p>{KQ_PBI_FEEDING[pickedPbi.code]}</p>
         <small>{pickedPbi.population?"Échantillon visuel du lâcher.":"Effectif non relevé."}</small>
       </article>:<>
        <strong>{picked.label}</strong>
        {picked.kind==="fungi"&&microbes&&<p data-bed-microbial-focus>{["Surface","Milieu","Fond"][microLayer]} · Activité {(microbes.fungal??microbes.layers)[microLayer]}/100</p>}
        {picked.kind==="bacteria"&&microbes?.bacterial&&<p data-bed-microbial-focus>{["Surface","Milieu","Fond"][microLayer]} · Activité {microbes.bacterial[microLayer]}/100<br/>Biomasse {chosen.scene.bacteria?.[microLayer]} C/m² · CO₂ rejeté {chosen.scene.bacterialRespiration?.[microLayer]} C/m²</p>}
        {picked.kind!=="fungi"&&picked.kind!=="bacteria"&&<p data-kq-habitat-live><b>{paused||still?"À l’arrêt":"En ce moment"} :</b> {live?.id===picked.id?live.action:picked.action}</p>}
        {pickedPopulation&&<p data-kq-population><b>{populationStatus[pickedPopulation.status]}.</b> {pickedPopulation.points} / {pickedPopulation.capacity} points de colonie, pas un nombre d’individus.</p>}
        {isFamily(picked.kind)&&!pickedPopulation&&<p>Population non renseignée dans ce relevé.</p>}
        {picked.kind==="roots"&&replay===null&&!previewMulch&&uptake.length>0&&<p data-bed-root-uptake>
         <b>Prélèvement du stade, en points de jeu</b><br/>
         {uptake.map(r=>r.symbol+" "+r.taken+"/"+r.demand).join(" · ")}
        </p>}
        {picked.kind==="roots"&&(chosen.scene.rootAssociation??0)>0&&<p data-bed-root-network>Les filaments turquoise montrent l’installation des mycorhizes, pas ce que la plante a absorbé. Les points en mouvement signalent un prélèvement de phosphore dans la réserve lente.</p>}
        {picked.kind==="fungi"&&Number(chosen.scene.feeding?.fungi?.[Number(picked.id.slice(6))])>0&&<p>Les filaments éclairés absorbent la matière décomposée.</p>}
        {picked.kind==="fungi"&&<p><b>{chosen.spatial.fungi?fungalStatus[chosen.spatial.fungi]:"Activité non renseignée"}.</b></p>}
        {chosen.pressure&&<p>Habitat : {chosen.pressure}.</p>}
        <p>{picked.kind==="mulch"&&previewMulch&&replay===null?"Aperçu visuel : aucun effet tant que ce paillage n’est pas posé.":roles[picked.kind]}</p>
        {picked.kind==="roots"&&chosen.rootDiagnosis&&<KqBedRootDiagnosis reading={chosen.rootDiagnosis}
          onWater={replay===null&&running&&onWater?()=>{openWater();}:undefined}/>}
        {isFamily(picked.kind)&&<small>Comportement illustré. Pas de fiche individuelle dans ce relevé.</small>}
       </>}
      </div>
      <div className={css.noteActions}>
      {props.onWithdrawPbi&&pickedPbi?.withdrawalKey&&<button type="button" data-bed-pbi-withdraw={pickedPbi.withdrawalKey}
       disabled={disabled||actionLocked||props.relocationWorkAvailable===false}
       onClick={()=>{direct("life");props.onWithdrawPbi?.(pickedPbi.withdrawalKey!,KQ_BED_PBI_SPECIES[pickedPbi.code].label,pickedPbi.day,pickedPbi.population?.total);}}>
        {props.relocationWorkAvailable===false?"30 min nécessaires":pickedPbi.population?"Retirer · 30 min":"Retirer ce groupe · 30 min"}
      </button>}
      {relocatable&&pickedActor&&<button type="button" data-bed-relocate-one={pickedActor.key} disabled={disabled||actionLocked||preventVacating||props.relocationWorkAvailable===false}
       onClick={()=>{direct("life");props.onRelocateIndividual?.(pickedActor.group,pickedActor.id,isLastActor);}}>
        {preventVacating?"Dernier de sa famille":props.relocationWorkAvailable===false?"30 min nécessaires":"Déplacer · 30 min"}
      </button>}
      {!tracked&&<button type="button" onClick={()=>{const target=hits.current.find(a=>a.id===picked.id)??picked;setPrevious(lastCam.current);setView({x:target.x,y:target.y,zoom:Math.max(picked.kind==="springtails"||picked.kind==="pbi"?10:picked.kind==="bacteria"?10:picked.kind==="worms"?6:3,lastCam.current.zoom)});wormFrame.current=null;setTracked(picked.id);}}>Voir de près</button>}
      {tracked&&<button type="button" onClick={()=>{setView(lastCam.current);setTracked(null);}}>Arrêter le suivi</button>}
      {onPanel&&replay===null&&(picked.kind!=="companion"||companionActions)&&<button type="button" onClick={()=>direct(picked.kind==="companion"?"companions":picked.kind==="mulch"?"mulch":picked.kind==="roots"?"reserve":"life")}>Actions<span className={css.longLabel}> du bac</span></button>}
      <button type="button" aria-label="Fermer l’observation" onClick={()=>{setPicked(null);setView(lastCam.current);setTracked(null);}}>×</button></div>
    </aside>}
    {soilNoteVisible&&<aside className={`${css.note} ${css.soilNote}`} aria-label="Indices du sol"
      onPointerDownCapture={()=>{soilNotePointer.current=true;}}
      onPointerCancelCapture={()=>{soilNotePointer.current=false;}}
      onClickCapture={event=>{
       if(event.detail!==0&&!soilNotePointer.current){event.preventDefault();event.stopPropagation();}
       soilNotePointer.current=false;
      }}>
      <header><strong>{cell===null?"Indices du bac":`Couche : ${KQ_BED_WATER_LAYER_NAMES[Math.floor(cell/8)]}`}</strong>
       <button ref={soilNoteClose} type="button" aria-label="Fermer le relevé du sol" onClick={closeSoilNote}>Fermer <span aria-hidden="true">×</span></button>
      </header><div className={css.noteBody} tabIndex={0}>
      <KqBedLayerReading profile={chosen.spatial.waterByLayer} water={chosen.spatial.waterReading??chosen.spatial.water}
       air={chosen.spatial.air} layer={cell===null?null:Math.floor(cell/8)}
       selectLayer={layer=>setCell(layer*8+(cell===null?4:cell%8))}/>
      {chosen.spatial.remainingPercent!=null?<p>Paillage restant · {chosen.spatial.remainingPercent} % d’une couche.</p>
       :chosen.spatial.decay!==null&&<p>Paillage transformé : {Math.round(chosen.spatial.decay*100)} % · indice de jeu.</p>}
      {chosen.scene.galleryDepths&&<p data-bed-observed-galleries>Galeries (surface · milieu · fond) : {chosen.scene.galleryDepths.join(" · ")} · indices de jeu.</p>}
      <p>Réserve : {chosen.reserve}/4{chosen.pending?` · ${chosen.pending==="residues"?"Résidus":"Lombricompost"} en transformation`:""}</p>
      {(Object.entries(bed.faunaPlacements??{}).length>0||bed.companionLitter?.fragments!==undefined||chosen.scene.gallerySegments)&&
       <details className={css.dossierDetails} data-bed-soil-details><summary>Détails du relevé</summary>
        {Object.entries(bed.faunaPlacements??{}).length>0&&<p data-bed-release-sites>Dépôts enregistrés : {Object.entries(bed.faunaPlacements??{}).map(([kind,p])=>
       `${kind==="springtails"?"Collemboles":kind==="woodlice"?"Cloportes":KQ_BED_WORM_LABELS[kind as typeof KQ_BED_WORM_GUILDS[number]].name} · ${KQ_BED_WATER_LAYER_NAMES[p.layer]} à ${Math.round(p.x/10)} %`).join(" ; ")}.</p>}
      {bed.companionLitter?.fragments!==undefined&&<p data-bed-food-chain>Litière des compagnes : {bed.companionLitter.fresh} fraîche · {bed.companionLitter.fragments} fragmentée · {bed.companionLitter.processed} transformée. <small>Seule la matière transformée peut restituer de l’azote.</small></p>}
      {chosen.scene.gallerySegments&&<p data-bed-gallery-segments>{chosen.scene.gallerySegments.length} segments relevés · {chosen.scene.gallerySegments.filter(g=>g.open>0).length} ouverts au moins en partie.</p>}
       </details>}
      </div><div className={css.noteActions}>
      {replay===null&&running&&onWater&&<button type="button" onClick={()=>{openWater();}}>Arrosage</button>}
      {replay===null&&onPanel&&<button type="button" onClick={()=>direct("mulch")}>Paillage</button>}</div>
    </aside>}
    {autoVisible&&<div className={css.nutrientNotice} data-bed-auto-flow={autoVisible.phases[autoVisible.index]}>
      <span role="status">{autoVisible.phases[autoVisible.index]==="matter"?species(autoVisible.route)+" · litière fragmentée":
        autoVisible.phases[autoVisible.index]==="release"?([["n","Azote"],["p","Phosphore"],["k","Potassium"]] as const).filter(([k])=>autoVisible.route.release?.[k]).map(([k,name])=>name+" +"+autoVisible.route.release![k]).join(" · ")+" → sol":"Racines · "+autoVisible.route.absorbed+" N absorbés"}</span>
      {nutrientRoute&&<button type="button" onClick={startNutrients}>Revoir</button>}
    </div>}
    {showingRoute&&nutrientView&&<section className={css.nutrientRoute} aria-labelledby={journalId+"-nutrients"} data-bed-nutrient-route={nutrientView.phase}>
      <h3 ref={routeHeading} tabIndex={-1} id={journalId+"-nutrients"}>Trajet des nutriments</h3>
      <div className={css.noteActions}>
       {kqBedFlowPhases(showingRoute).map(phase=><button key={phase} type="button" data-bed-flow-phase={phase}
        aria-pressed={nutrientView.phase===phase} onClick={()=>playNutrients(phase,performance.now())}>{phaseLabel(phase)}</button>)}
       <button type="button" aria-label="Retour au journal" onClick={()=>{setNutrientView(null);setJournal(true);}}>×</button>
      </div>
      <div role="status" data-bed-nutrient-summary>{nutrientView.phase==="matter"?<><b>{species(showingRoute)}</b> · fragments de litière.</>:
       nutrientView.phase==="release"&&showingRoute.release
       ? <><b>{(["n","p","k"] as const).filter(k=>showingRoute.release![k]>0).map(k=>"+"+showingRoute.release![k]+" "+k.toUpperCase()).join(" · ")}</b> {showingRoute.includesTopdress?"des dépôts":"du paillage"} vers le sol.</>
       : <><b>{showingRoute.absorbed} N</b> du sol vers les racines.</>}</div>
      <small>{nutrientView.phase==="matter"?"Activité relevée · geste illustré":"Entre deux relevés · points de jeu"}</small>
    </section>}
    {journal&&<section id={journalId} aria-labelledby={journalId+"-title"} className={css.journal} data-bed-timeline>
      <div className={css.noteBody} tabIndex={0}>
       <h3 id={journalId+"-title"} ref={journalHeading} tabIndex={-1}>Journal du bac</h3>
       <KqBedJournalProgress timeline={timeline}/>
       <KqBedCycleMemory bed={bed}/>
       <KqBedJournalNutrition cycle={props.cycle}/>
       {nutrientRoute&&<button type="button" data-bed-nutrient-open onClick={startNutrients}>Voir le trajet des nutriments</button>}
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
       {incidentNotices.length>0&&<div className={css.journalChanges} data-bed-incident-notices>
        <strong>Signes observés dans la zone</strong>
        <ul>{incidentNotices.map(n=><li key={n.id}>Jour {n.day} · {n.sign}{n.controlled?" · Incident maîtrisé":""}</li>)}</ul>
       </div>}

       </div>
       <small>Événements enregistrés dans la partie, sur tous les appareils · heures de Paris.</small>
      </div>
      <div className={css.noteActions}>
       <button type="button" onClick={openDeviceReadings}>Relevés de cet appareil</button>
       <button type="button" aria-label="Fermer le journal" onClick={()=>{setJournal(false);(journalOpener.current??carouselCenter.current)?.focus();}}>Fermer</button>
      </div>
    </section>}
    {replay!==null&&<section aria-label="Rejouer les relevés" className={css.history}>
      <strong>{history.length<2?"Un seul relevé pour l’instant":`Relevé ${replay+1}/${history.length}`}</strong>
      {observedDate&&<span>{observedDate} · Paris</span>}
      <input type="range" min={0} max={Math.max(0,history.length-1)} value={replay} aria-label="Relevé du bac" onChange={e=>{setPlayingHistory(false);setReplay(+e.target.value);}}/>
      <button type="button" disabled={history.length<2} onClick={()=>{if(replay>=history.length-1)setReplay(0);setPlayingHistory(v=>!v);}}>{playingHistory?"Arrêter":"Rejouer"}</button>
      {(timeline||incidentNotices.length>0||hasNutritionJournal)&&<button type="button" onClick={()=>{setReplay(null);setPlayingHistory(false);setJournal(true);}}>Retour au journal</button>}
      <small>Relevés du bac reçus par cet appareil. Aucun jour de jeu n’avance.</small>
    </section>}
    {airOpen&&<KqBedAirPanel bed={bed} notice={actionNotice} onBack={closeActionPanel} onMix={()=>direct("mix")}
     onWorms={firstWorm?()=>observe(firstWorm.key):undefined}/>}
    {interventions&&actionPanel&&actionPanel!=="air"&&renderActions&&<section hidden={!!locating||pbiOpen} key={populationOpen?"pbi":actionPanel} className={paperPanel?css.menuPanel:css.actionPanel} aria-label={paperPanel?menuTitle:"Actions dans la coupe"} data-cutaway-action-panel data-cutaway-panel={actionPanel}
      onPointerDownCapture={()=>{restoredPlacementPanel.current=false;}}
      onClickCapture={event=>{
       if(restoredPlacementPanel.current&&event.detail!==0){event.preventDefault();event.stopPropagation();}
       restoredPlacementPanel.current=false;
      }}>
      {paperPanel?<header>
       <h2>{menuTitle}</h2>
       <button type="button" data-menu-back data-water-back={actionPanel==="water"||undefined} disabled={actionLocked} onClick={closeActionPanel}><Sprout size={19} aria-hidden="true"/>Voir le bac</button>
      </header>:<header>{populationOpen?<button data-pbi-back type="button" aria-label="Retour aux habitants" onClick={()=>switchPopulation(false)}>‹</button>:<button type="button" disabled={actionLocked} aria-label="Fermer ce panneau" onClick={closeActionPanel}>×</button>}
       <strong>{populationOpen?"Auxiliaires":{shop:"Aménager cette zone",olla:"Ollas",life:"Habitants",water:"Eau",mulch:"Dépôt en surface",reserve:"Nutrition",companions:"Plantes compagnes",mix:"Mélange et entretien"}[actionPanel]}</strong>
       {actionPanel==="reserve"&&<span className={css.reserveCount}>Réserve <b>{bed.reserve}/4</b></span>}</header>}
      <div className={css.noteBody} tabIndex={0}>{actionNotice&&<p role="status">{actionNotice}</p>}
       {populationOpen?pbiResidents:actionPanel==="life"?<KqBedLifeMenu bed={bed} locked={!!actionLocked} initialTab={fromAuxiliaries?"auxiliaries":"fauna"}
        onObserve={firstWorm?()=>observe(firstWorm.key):undefined}
        auxiliaries={<>
       {pbiRunId&&running&&<button className={css.releaseLink} type="button" data-bed-pbi-place disabled={actionLocked} onClick={e=>openAuxiliaries(e.currentTarget)}>Commander ou placer <span aria-hidden="true">›</span></button>}
       {pbiRunId&&running&&<p className={css.pbiHelp}>Auxiliaires vivants : consulte le stock, commande des doses ou place-les dans ce bac.</p>}
       {population&&<button type="button" data-pbi-open className={css.pbiOverview} disabled={actionLocked} onClick={()=>switchPopulation(true)}>
        <span>Auxiliaires{population.partial&&<small> · relevé partiel</small>}</span>
        <strong>{population.total} · {perSquareMetre(population.total,population.area)} <span aria-hidden="true">›</span></strong>
       </button>}
        {!population&&pbiResidents}
        </>}
        microbes={
       <section className={css.microbes} data-bed-microbes>
        <div><b>Activité microbienne</b><strong>{microbes?microbes.score+"/100":"Non relevée"}</strong></div>
        {microbes&&<div className={css.microHead} aria-hidden="true"><span>{microbes.bacterial?"Sur 100":"Champignons seuls"}</span><span>Surface</span><span>Milieu</span><span>Fond</span></div>}
        {microbes&&(["bacteria","fungi"] as const).map(group=>{
         const bacterial=group==="bacteria";
         const scores=bacterial?microbes.bacterial:microbes.fungal??microbes.layers;
         if(!scores)return null;
         return <section key={group} data-bed-guild={group}>
          <small>{bacterial?"Bactéries":"Champignons"}</small>
          {scores.map((v,i)=>{
           const present=bacterial?chosen.scene.bacteria?.[i]:bed.colonies?.habitat?.mycelium?.[i];
           return <button type="button" key={i} data-bed-layer={i} disabled={!present||actionLocked}
            aria-label={`${bacterial?"Bactéries":"Champignons"} · ${["Surface","Milieu","Fond"][i]} · ${v} sur 100`}
            onClick={()=>focusLayer(i,group)}>
            <span>{v}{present?" ›":""}</span>
            <span className={css.microTrack} aria-hidden="true"><i style={{width:v+"%"}}/></span>
           </button>;
          })}
         </section>;
        })}
       </section>
        }
        extras={<>
       {<KqBedResourceReading bed={bed} panel={actionPanel}/>}
       {props.onRelocateIndividual&&!actionLocked&&<div className={css.panelShortcuts} data-bed-individual-picker>
        <strong>Observer un habitant</strong>{observePicker}<small>Touche un habitant dans le bac ou choisis-le ici.</small>
       </div>}
        </>}
        companions={companionActions?renderActions("companions",{open:direct,locate,openMulch:()=>direct("mulch")}):undefined}
        fauna={renderActions("life",{open:direct,locate,openMulch:()=>direct("mulch"),lifeShortcuts:
        !props.onRelocateIndividual?<div className={css.panelShortcuts}>{observePicker}</div>:undefined})}
       />:
       renderActions(actionPanel,{open:direct,locate,
        manual:running&&(props.renderCare||onWater)?openWater:undefined,
        liquid:running&&(props.renderCare||onNutrition)?()=>openLiquid():undefined,
        nutrition:actionPanel==="reserve"?{
        air:()=>direct("air"),
        route:nutrientRoute?startNutrients:undefined,
        examine:onHealth&&running?()=>{openHealth();}:undefined,
        liquid:onNutrition&&running?code=>{openLiquid(code);}:undefined,
       }:undefined,openMulch:()=>{
       if(actionLocked)return;direct("mulch");requestAnimationFrame(()=>dialog.current?.querySelector<HTMLElement>('[data-cutaway-action-panel] [data-bed-mulch]')?.focus());
      }})}</div>
    </section>}
    {locating&&<section className={css.placePanel} aria-label="Choisir le point de placement" data-cutaway-placement>
      <strong>{actionPanel==="olla"?"Touche la surface. Évite les bords pour mieux diffuser.":locating.surface?"Touche la surface pour planter.":"Touche la terre où déposer les habitants."}</strong>
      {locationError&&<span role="alert">{locationError}</span>}
      <details><summary>Choisir sans toucher la coupe</summary>
       <label>Depuis la gauche : {Math.round(keyboardX/10)} % <input ref={placementFocus} type="range" min={60} max={940} step={10} value={keyboardX} onChange={e=>setKeyboardX(+e.target.value)}/></label>
       {!locating.surface&&<label>Couche <select value={keyboardLayer} onChange={e=>setKeyboardLayer(+e.target.value as 0|1|2)}>
        <option value={0}>Surface</option><option value={1}>Milieu</option><option value={2}>Fond</option></select></label>}
       <button type="button" onClick={()=>acceptSite({x:keyboardX,layer:locating.surface?0:keyboardLayer})}>Choisir ce point</button>
      </details><button type="button" onClick={()=>{setLocating(null);setLocationError("");}}>Annuler le placement</button>
    </section>}
    {pbiPick&&<section className={css.note} data-bed-pbi-pick aria-label="Choisir le point de lâcher">
      <div className={css.noteBody}><strong>{pbiPick.medium==="soil"?"Choisis un point dans la terre":"Choisis une feuille"}</strong>
       <p>Le repère reste au point de départ. La dose est utilisée seulement à la confirmation.</p>
       {pbiError&&<p role="status">{pbiError}</p>}
      </div>
      <div className={css.noteActions}>
       <button type="button" onClick={()=>pickPbi(500,pbiPick.medium==="soil"?183:35,true)}>Choisir un point près du centre</button>
       <button type="button" onClick={()=>{setPbiPick(null);setPbiError("");}}>Annuler le placement</button>
      </div>
    </section>}
    {pbiRunId&&pbiOpen&&<KqBedPbiPlacement pbiRegister={props.pbiRegister} runId={pbiRunId} zoneId={zoneId} begin={beginPbi} placing={!!pbiPick} onBusy={setPbiBusy}
      onClose={closeAuxiliaries}
      onApplied={()=>{setPin(null);if(onRefresh)void onRefresh();}}/>}
    {!renderActions&&interventions&&!actionPanel&&!pbiOpen&&<aside className={css.note} aria-label="Intervenir dans le bac">
      <div className={css.noteBody} tabIndex={0}><strong>Intervenir dans ce bac</strong><p>Vérifie le coût, le temps et les prérequis avant de confirmer.</p></div>
      <div className={css.noteActions}>
       {(onPanel||renderActions)&&<><button type="button" data-bed-surface-deposit onClick={()=>direct("mulch")}>Déposer en surface</button><button type="button" onClick={()=>direct("reserve")}>Produits du sol</button><button type="button" onClick={()=>direct("life")}>Habitants</button>{companionActions&&<button type="button" onClick={()=>direct("companions")}>Plantes compagnes</button>}{renderActions&&<button type="button" onClick={()=>direct("mix")}>Entretien</button>}</>}
       {onWater&&running&&<button type="button" onClick={()=>{openWater();}}>Arroser</button>}{!running&&renderActions&&<button type="button" onClick={()=>direct("life")}>Arrosage au repos</button>}
       {pbiRunId&&running&&<button type="button" data-bed-pbi-place onClick={()=>{setPbiOpen(true);setPin(null);}}>Lâcher un auxiliaire</button>}
       {onNutrition&&running&&<button type="button" onClick={()=>{openLiquid();}}>Apports liquides</button>}
       {onHealth&&running&&<button type="button" data-cutaway-examine data-sylvain-target="cutaway-examine" onClick={()=>{openHealth();}}>{onNutrition?"Examiner la plante":"Soins"}</button>}
      </div>
    </aside>}
    {!renderActions&&replay===null&&!picked&&interventions&&!actionPanel&&!pbiOpen&&bed.pbi&&<details className={css.history} data-bed-pbi-journal>
      <summary>Lâchers PBI</summary>
      {bed.pbi.status==="unavailable"?<p>Relevé PBI indisponible.</p>:bed.pbi.releases.length?
       <ul>{bed.pbi.releases.map(p=><li key={p.id}>{KQ_BED_PBI_SPECIES[p.code].label} : {KQ_BED_PBI_STATUS[p.effect]}{p.life&&p.visible?` · ${KQ_PBI_STAGES[p.life.stage]}`:p.visible?"":` · ${describeKqBedPbiEnd(p)}`}</li>)}</ul>:
       <p>Aucun lâcher enregistré pour cette culture.</p>}
    </details>}
    {showBedFooter&&<footer className={css.bottom} data-bed-carousel-footer={!!renderActions||undefined}>
     {props.renderCare&&onHealth&&running&&replay===null&&!pbiRunId&&<button type="button" data-bed-open-care disabled={disabled||commandsLocked} onClick={openHealth}>Soins</button>}
     {!renderActions&&<button className={css.motion} type="button" data-bed-playback={motionStopped?"paused":"playing"} onClick={toggleMotion} aria-pressed={motionStopped}>{still?"Animer":paused?"Reprendre":"Pause"}</button>}
     {renderActions?<div className={css.commandCarousel} role="group" aria-label="Commandes du bac" data-bed-command-carousel
      data-bed-command={activeBedCommand}
      onKeyDown={e=>{if(commandsLocked||(e.key!=="ArrowLeft"&&e.key!=="ArrowRight"))return;e.preventDefault();changeBedCommand(e.key==="ArrowLeft"?-1:1);}}>
      <button type="button" data-bed-command-prev aria-label="Commande précédente" disabled={commandsLocked} onClick={()=>changeBedCommand(-1)}><ChevronLeft size={18} aria-hidden="true"/></button>
      <button type="button" ref={carouselCenter} data-bed-command-action data-zone-open={activeBedCommand==="shop"||undefined}
       data-bed-open-readings={activeBedCommand==="journal"||undefined} disabled={commandsLocked}
       aria-label={activeBedCommand==="shop"?"Aménager cette zone":undefined}
       aria-pressed={activeBedCommand==="indices"?overlay:activeBedCommand==="journal"?journal||replay!==null:undefined}
       onClick={activeBedCommand==="shop"?()=>direct("shop"):activeBedCommand==="indices"?toggleIndices:toggleJournal}>{currentCommandLabel}</button>
      <button type="button" data-bed-command-next aria-label="Commande suivante" disabled={commandsLocked} onClick={()=>changeBedCommand(1)}><ChevronRight size={18} aria-hidden="true"/></button>
      <span className={css.sr} aria-live="polite">{currentCommandLabel}</span>
     </div>:<>
      <button type="button" onClick={toggleIndices} aria-pressed={overlay} disabled={commandsLocked}>Indices</button>
      {observePicker}
      {(onPanel||onWater||onHealth)&&<button type="button" data-sylvain-target={running&&onHealth&&!interventions?"cutaway-care-menu":undefined} disabled={commandsLocked} aria-pressed={interventions} onClick={()=>{setActionPanel(null);setPin(null);setInterventions(v=>!v);setJournal(false);setReplay(null);setPlayingHistory(false);setOverlay(false);setPicked(null);setTracked(null);}}>Agir</button>}
      <button type="button" ref={journalOpener} data-bed-open-readings disabled={!!locating||!!actionLocked} aria-pressed={journal||replay!==null} onClick={toggleJournal}>{timeline||nutrientRoute||hasNutritionJournal?"Journal":"Relevés"}</button>
     </>}
    </footer>}
    {renderActions&&<div className={css.cutawayDashboard} data-cutaway-dashboard>
      <KqBedDashboard water={habitat?.water} air={habitat?.airIndex} waterAlert={lowWater||habitat?.dryNow}
       airAlert={habitat?.airNow} colonies={bed.colonies} readings={getKqDialReadings(props.cycle,running)} resources={bed.resources}
       lifeAlert={!!bed.colonies&&[bed.colonies.worms,bed.colonies.springtails,bed.colonies.woodlice].some(c=>c?.status==="low"||c?.status==="excess")}
       nutritionAlert={!!nutritionAttention} notice={replay!==null?"Cadrans : état actuel du bac":nutritionAttention}
       controls={{
        water:{onClick:()=>{direct("water");},expanded:interventions&&actionPanel==="water",disabled:disabled||!!locating||!!actionLocked||pbiOpen},
        air:{onClick:()=>direct("air"),expanded:interventions&&actionPanel==="air"||interventions&&actionPanel==="mix",disabled:disabled||!!locating||!!actionLocked||pbiOpen},
        life:{onClick:()=>direct("life"),tutorial:actionPanel!=="life"&&(namedOptions.length || visiblePbi.length || chosen.scene.worms || chosen.scene.springtails || chosen.scene.woodlice)?"living-picker":undefined,expanded:interventions&&actionPanel==="life"||interventions&&actionPanel==="companions",disabled:disabled||!!locating||!!actionLocked||pbiOpen},
        reserve:{onClick:()=>direct("reserve"),expanded:interventions&&actionPanel==="reserve"||interventions&&actionPanel==="mulch",disabled:disabled||!!locating||!!actionLocked||pbiOpen,tutorial:actionPanel!=="reserve"?(running&&onHealth?"nutrition-open cutaway-care-menu":"nutrition-open"):undefined}
       }}/>
    </div>}
    </div></div>}
    {care.visible&&care.view&&<section className={css.carePane} data-bed-care={care.view.page} aria-labelledby={titleId+"-care"}>
     <header>
      <button type="button" onClick={care.back} disabled={care.busy} data-bed-care-back>
       ‹ {care.view.previous?"Retour":interventions&&actionPanel==="water"?"Eau":"Mon bac"}
      </button>
      <h2 id={titleId+"-care"} tabIndex={-1} ref={care.heading}>
       {care.view.page==="health"?"Soins de la plante":care.view.page==="manual"?"Arrosage":"Apports liquides"}
      </h2>
     </header>
     <div key={care.view.page} className={css.careContent} data-bed-care-content>
      {props.renderCare?props.renderCare({
       page:care.view.page,target:care.view.target,inspect:care.inspect,back:care.back,onBusy:care.setBusy,
       release:pbiRunId&&running?()=>{if(!care.busy){setPin(null);setPbiOpen(true);}}:undefined,
      }):<p role="status">Suivi indisponible pour cette culture.</p>}
     </div>
    </section>}
    {clean&&<><h2 id={titleId} className={css.sr}>Mon bac</h2><button autoFocus className={css.restore} type="button" onClick={()=>setClean(false)}>Afficher les commandes</button></>}
   </>}
  </dialog>
 </>;
}
