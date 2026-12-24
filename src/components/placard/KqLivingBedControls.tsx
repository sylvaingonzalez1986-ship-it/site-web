"use client";
import {KqBedDecisionBudget} from "./KqBedDecisionBudget";
import {getKqBedDecisionQuote} from "@/lib/kq-bed-decision-budget";
import {KqBedWaterPanel} from "./KqBedWaterPanel";
import { KqGameLoading } from "./KqGameLoading";
import {KQ_BED_WORM_GUILDS,KQ_BED_WORM_LABELS} from "@/lib/kq-medium-recipes";
import {useCallback,useEffect,useId,useRef,useState,type ReactNode} from "react";
import {createClientRequestKey} from "@/lib/client-request-key";
import Image from "next/image";
import {Bug, Network, Package, Shell, Worm} from "lucide-react";
import {estimateBedWithKits} from "@/lib/kq-bed-kit-budget";
import {KQ_WOOD_BED} from "@/lib/kq-wood-bed";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {KQ_MEDIUM_ACCOUNT,KQ_MEDIUM_ROUTE,formatKqMediumIngredientQuantity,getKqMediumPackQuantity,getKqSowingSoilStatus,getKqBedReservePanel,getKqBedMixVolume,isKqSameBedDosage,type KqMediumCommand,type KqMediumSnapshot,type KqBedDosage,type KqBedMixQuote,type KqBedPopulationGroup} from "@/lib/kq-medium-recipes";
import board from "./KqWarehousePilotage.module.css";
import styles from "./KqTcoWorkbench.module.css";
import mixStyles from "./KqLivingBedControls.module.css";
import {KqWarehouseInputPurchase} from "./KqWarehouseInputCatalog";
import type {KqBedCareRenderer} from "./useKqBedCare";
import type {useWarehousePreparations} from "./useWarehousePreparations";
import {KqContextCourse} from "./KqContextCourse";
import {KQ_SUBSTRATE_COURSE,KQ_SUBSTRATE_SOURCES} from "@/lib/kq-substrate-course";
import {getKqBedNitrogenReading} from "@/lib/kq-bed-nitrogen-reading";
import {getKqBedWormGroupCount,getKqBedWormReadings} from "@/lib/kq-bed-observed-population";
import {KqBedCompanions} from "./KqBedCompanions";
import {KqZoneShop} from "./KqZoneShop";
import {KqBedEcosystem,type KqCutawayTools,type KqBedEntry} from "./KqBedEcosystem";
import {KqBedLiveCutaway} from "./KqBedLiveCutaway";
import {KqBedPbiPrevention} from "./KqBedPbiPrevention";
import {KqBedFaunaOverview} from "./KqBedFaunaOverview";
import type {KqFaunaFamily} from "@/lib/kq-bed-fauna-overview";
import {KqBedNutritionPanel} from "./KqBedNutritionPanel";
import {KqBedDashboard} from "./KqBedInstruments";
import {getKqDialReadings,getKqDialAttention} from "@/lib/kq-bed-nutrient-dial";
import {getKqBedRootDiagnosis} from "@/lib/kq-bed-root-diagnosis";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {KqBedHabitatPanel} from "./KqBedHabitatPanel";
import {KqBedMulchPanel} from "./KqBedMulchPanel";
import type {KqWarehouseCareNeed,KqWarehouseNutritionCode} from "@/lib/kanab-quest-warehouse-care";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {KQ_BED_WATER_LAYER_NAMES} from "@/lib/kq-bed-water-reading";
import {KQ_MULCH_LABELS,type KqMulchCode} from "@/lib/kq-bed-mulch";
import {KqBedConsumedValue,KqBedMixComparison,KqBedMixResults,KqBedWaterDetails} from "./KqBedMixComparison";

function WormPopulation({colonies,area}:{area:number;colonies:Parameters<typeof getKqBedWormReadings>[0]}) {
 const readings=getKqBedWormReadings(colonies);
 const observed=readings.filter(entry=>entry.count!==null);
 const max=Math.max(1,...observed.map(entry=>entry.count??0));
 return <figure className={mixStyles.wormPopulation} data-bed-worm-population>
  <figcaption><Worm size={17} aria-hidden="true"/> Vers de terre</figcaption>
  <ul>{readings.map(({guild,count,label})=><li key={guild} data-worm-population={guild}>
   <div><strong>{KQ_BED_WORM_LABELS[guild].name}</strong><small>{count&&area>1?count+" / m² · ≈ "+count*area+" sur la zone":label}</small></div>
   <span className={mixStyles.wormPopulationTrack} data-unmeasured={count===null||undefined} aria-hidden="true">
    {count!==null&&<span style={{width:`${count/max*100}%`}}/>}
   </span>
  </li>)}</ul>
  <small>{observed.length? `Suivis par m² · 0 à ${max}.` : "Aucun comptage disponible pour l’instant."}</small>
 </figure>;
}

const litres=(ml:number)=>`${(ml/1000).toLocaleString("fr-FR")} L`;
const ingredientLabels:Record<string,string>={TERREAUH10:"Terreau",VERMICULITE5:"Vermiculite",BIOCHAR1:"Biochar composté","KIT-STRUCTURE":"Mélange perlite / vermiculite","KIT-COMPOST":"Lombricompost du kit"};
const shelfCodes=["TERREAUH10","VERMICULITE5","BIOCHAR1"] as const;
const shelfNotes={TERREAUH10:"La base du mélange",VERMICULITE5:"Retient l’eau",BIOCHAR1:"Modifie la rétention"} as const;
const blank:KqBedDosage={verm:0,structure:0,compost:0,biochar:0};
const fields:[keyof KqBedDosage,string,string,string][]=[
 ["verm","Vermiculite","L/m²","Retient l’eau ; trop de vermiculite réduit l’air aux racines."],
 ["structure","Mélange perlite / vermiculite","L/m²","Aère le sol ; un bac très drainant sèche plus vite."],
 ["compost","Lombricompost du kit","L/m²","Renforce la réserve ; un excès déséquilibre le mélange."],
 ["biochar","Biochar composté","g/m²","Modifie la rétention. Sa place dans le bac est incluse dans le total."],
];
type Offer={ command:KqMediumCommand; label:string; result:string; inCutaway?:boolean; reprice?:{action:"bed-mix-quote";zoneId:string;expectedArea:number;dosage:KqBedDosage} };

export function KqLivingBedControls({liquidNeed,lastNutritionAt,renderCare,careInsideCutaway=false,onOpenNutrition,pbiRunId,zoneId,disabled,onPaid,onLegacy,onContinue,onSnapshot,compactSowing,onFollow,onOpenHealth,onOpenWater,onResumeCutaway,onCutawayExit,cultureStage,cultureCycle,cultureServerNow,refreshRevision,preparations}:{
 liquidNeed?:KqWarehouseCareNeed;lastNutritionAt?:string|null;renderCare?:KqBedCareRenderer;careInsideCutaway?:boolean;onOpenNutrition?:(code?:KqWarehouseNutritionCode)=>void;preparations?:ReturnType<typeof useWarehousePreparations>;pbiRunId?:string;zoneId:string;disabled:boolean;refreshRevision?:number;onPaid:(cash:number)=>void;onLegacy?:()=>void;
 onContinue?:()=>void;onFollow?:()=>void;onOpenHealth?:()=>void;onOpenWater?:(origin?:"cutaway")=>void;onResumeCutaway?:()=>void;onCutawayExit?:()=>void;cultureStage?:string;cultureCycle?:KqCultureCycle;cultureServerNow?:number;onSnapshot?:(snapshot:KqMediumSnapshot|null)=>void;compactSowing?:boolean;
}){
 const [view,setView]=useState<KqMediumSnapshot|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const [dosage,setDosage]=useState<KqBedDosage>(blank),[mixQuote,setMixQuote]=useState<KqBedMixQuote|null>(null);
 const [reference,setReference]=useState<KqBedMixQuote|null>(null);
 const [pour,setPour]=useState<{key:keyof KqBedDosage;id:number}|null>(null);
 const pourId=useRef(0);
 const [dashboard,setDashboard]=useState<"life"|"mulch"|"reserve"|"mix"|"companions"|null>(null);
 const [faunaFocus,setFaunaFocus]=useState<KqFaunaFamily|null>(null);
 const [requestedPanel,setRequestedPanel]=useState<KqBedEntry|null>(null);
 const panelOpened=useCallback(()=>setRequestedPanel(null),[]);
 const [previewMulch,setPreviewMulch]=useState<KqMulchCode|null>(null);
 const cutawayEntry=useRef<HTMLDivElement>(null);
 const showCutaway=()=>{
  cutawayEntry.current?.querySelector<HTMLButtonElement>("[data-bed-ecosystem-open]")?.focus({preventScroll:true});
  cutawayEntry.current?.scrollIntoView({block:"start",behavior:"instant"});
 };

 const dashboardId=useId();
 const [offer,setOffer]=useState<Offer|null>(null);
 const draftKey=useRef<string|null>(null);
 const quickFill=useRef<HTMLDetailsElement>(null);
 const quotePanel=useRef<HTMLElement>(null);
 const lifeHeading=useRef<HTMLHeadingElement>(null);
 const opener=useRef<HTMLElement|null>(null), confirmHeading=useRef<HTMLParagraphElement>(null), nextAction=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{
  if(!offer)return;
  const heading=confirmHeading.current;
  heading?.focus({preventScroll:true});
  heading?.parentElement?.scrollIntoView?.({block:"nearest"});
 },[offer]);
 const readingSequence=useRef(0);
 const [observedAt,setObservedAt]=useState<number>();
 const account=useRef<string|null>(null),pending=useRef<{fingerprint:string;key:string}|null>(null),working=useRef(false);
 useEffect(()=>{
  if(!mixQuote)return;
  quotePanel.current?.focus({preventScroll:true});
  quotePanel.current?.scrollIntoView?.({block:"start"});
 },[mixQuote]);
 function changeDraft(next:KqBedDosage){
  setDosage(next);setMixQuote(null);setNotice("");
  try{
   if(draftKey.current)sessionStorage.setItem(draftKey.current,JSON.stringify(next));
  }catch{/* Storage is optional; the current form still works. */}
 }
 const onPaidRef=useRef(onPaid), snapshotRef=useRef(onSnapshot);
 useEffect(()=>{snapshotRef.current=onSnapshot;},[onSnapshot]);
 useEffect(()=>{onPaidRef.current=onPaid;},[onPaid]);
 const load=useCallback(async({cmd,signal,refreshDue=false,silent=false}:{cmd?:KqMediumCommand;signal?:AbortSignal;refreshDue?:boolean;silent?:boolean}={})=>{
  if(working.current)return false;
  const requestId=++readingSequence.current;
  if(cmd){working.current=true;setBusy(true);}
  if(!silent)setError("");
  try{
   const headers:Record<string,string>={};let body:string|undefined;
   if(cmd){
    if(!account.current)throw new Error("Actualise le bac avant de confirmer.");
    const fingerprint=JSON.stringify(cmd);
    if(pending.current?.fingerprint!==fingerprint)pending.current={fingerprint,key:createClientRequestKey()};
    headers[KQ_MEDIUM_ACCOUNT]=account.current;headers["Content-Type"]="application/json";
    body=JSON.stringify({...cmd,requestKey:pending.current.key});
   }
   // Entering the bed, including from another device, only reads the snapshot.
   // An explicit refresh may settle already authorized irrigation; opening the journal may not.
   const url=!cmd&&!compactSowing&&refreshDue?`${KQ_MEDIUM_ROUTE}?habitat=1&zone=${encodeURIComponent(zoneId)}`:KQ_MEDIUM_ROUTE;
   const response=await fetch(url,{method:cmd?"POST":"GET",headers,body,cache:"no-store",signal:signal??AbortSignal.timeout(15000)});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Le bac n’a pas pu être actualisé.");
   if(signal?.aborted||requestId!==readingSequence.current)return false;
   account.current=response.headers.get(KQ_MEDIUM_ACCOUNT);
   if(cmd?.action==="bed-mix-quote"){setMixQuote(data.mixQuote);pending.current=null;return true;}
   if(!cmd&&!silent){
    // A draft is only four quantities. Never restore a price, receipt or pending order.
    const snapshot:KqMediumSnapshot=data;
    const target=snapshot.zones.find(z=>z.id===zoneId),rules=snapshot.livingSoil?.mixCapacity;
    draftKey.current=account.current&&target&&rules
     ? JSON.stringify(["kq-bed-v1",account.current,zoneId,target.area]):null;
    let restored=blank;
    try{
     if(draftKey.current&&rules&&!snapshot.livingSoil?.beds[zoneId]){
      const raw=JSON.parse(sessionStorage.getItem(draftKey.current)??"null");
      if(raw){
       const candidate={verm:raw.verm,structure:raw.structure,compost:raw.compost,biochar:raw.biochar};
       if(getKqBedMixVolume(candidate,rules).valid)restored=candidate;
      }
     }
    }catch{/* Ignore malformed or unavailable drafts. */}
    setDosage(restored);setMixQuote(null);
   }
   if(data.livingSoil?.beds?.[zoneId]&&draftKey.current){
    try{sessionStorage.removeItem(draftKey.current);}catch{/* Storage unavailable. */}
   }
   const serverDate=Date.parse(response.headers.get("Date")??"");
   setObservedAt(Number.isFinite(serverDate)?serverDate:Date.now());
   setView(data);snapshotRef.current?.(data);
   if(cmd){pending.current=null;onPaidRef.current(data.cashCents);}
   return true;
  }catch(reason){
   if(!silent&&!signal?.aborted&&requestId===readingSequence.current){if(!cmd)snapshotRef.current?.(null);setError(reason instanceof Error?reason.message:"Impossible de vérifier le bac.");}
   return false;
  }finally{if(cmd){working.current=false;setBusy(false);}}
 },[compactSowing,zoneId]);
 useEffect(()=>{const ctl=new AbortController();void load({signal:ctl.signal});return()=>ctl.abort();},[zoneId,load,refreshRevision]);
 const refreshObservation=useCallback(()=>load({refreshDue:true,silent:true}),[load]);
 const compostPurchase=preparations?.lastPackPurchase;
 const lastCompostPurchase=useRef(compostPurchase);
 useEffect(()=>{
  if(compostPurchase===lastCompostPurchase.current)return;
  lastCompostPurchase.current=compostPurchase;
  if(compostPurchase?.code==="CARE-TERRALBA-LC1")void load();
 },[compostPurchase,load]);
 const zone=view?.zones.find(z=>z.id===zoneId),living=view?.livingSoil,bed=living?.beds[zoneId];
 const readiness=zone&&bed&&living?getKqBedReservePanel(bed,zone.running,living.compostFree>=bed.area):null;
 const faunaArea=living?.faunaPricesPerM2 ? bed?.area??1 : 1;
 const wormPrice=living?.wormPriceCents===undefined?undefined:living.wormPriceCents*faunaArea;
 const springtailPrice=(living?.springtailPriceCents??0)*faunaArea;
 const residues=bed?.residueUnits??0;
 const mayIntroduce=wormPrice!==undefined&&!!bed&&!bed.worms&&!bed.careDue;
 const colonies=bed?.colonies;
 const decomposers=colonies?.decomposers;
 const woodlice=colonies?.woodlice;
 const colonyLabel={absent:"Absents",low:"Population faible",steady:"En équilibre",excess:"Surpopulation"} as const;
 const fungiLabel={absent:"Sans litière active",forming:"Se développent",active:"Actifs dans le paillage",slowed:"Activité ralentie"} as const;
 const savedReserve=getKqBedNitrogenReading(bed?.nitrogen)?.lastSaved===true;
 const mayRecycle=(colonies?.recycleSteady??true)&&!!bed?.worms&&!!bed.wormHabitatReady&&residues>=2&&!bed.careDue&&!bed.feedReadyAt&&bed.reserve<=2;
 const mixParts=bed?.mix ? [`${bed.mix.base*bed.area} L de terreau`, ...([
  ["verm"," L de vermiculite"],["structure"," L de perlite / vermiculite"],["compost"," L de lombricompost"],["biochar"," g de biochar composté"],
 ] as const).flatMap(([key,label])=>bed.mix!.dosage[key]>0?[`${bed.mix!.dosage[key]*bed.area}${label}`]:[])].join(" · ") : bed?"Terreau seul":"";
 const population=colonies?([["Vers",colonies.worms],["Collemboles",colonies.springtails],["Cloportes",woodlice]] as const).filter(([,colony])=>!!colony):[];
 const habitat=colonies?.habitat;
 const recordedCycle=zone?.running?bed?.cultureObservation:undefined;
 const liveCycle=recordedCycle?.cycle??cultureCycle;
 const liveClock=recordedCycle?Date.parse(recordedCycle.at):cultureServerNow;
 const dialReadings=getKqDialReadings(liveCycle,!!zone?.running);
 const nutritionAttention=getKqDialAttention(dialReadings);
 const faunaLife=habitat?.arthropodLife;
 const observation=colonies?.observation;
 const faunaGroup=(label:string)=>label==="Collemboles"?faunaLife?.springtails:label==="Cloportes"?faunaLife?.woodlice:undefined;
 const faunaCount=(group:{animals:{health:number}[]})=>{const n=group.animals.filter(a=>a.health>0).length;return n===0?"Colonie éteinte":`${n} / m² · ≈ ${n*(bed?.area??1)} sur la zone`;};
 const describeArthropod=(kind:"springtails"|"woodlice")=>{
  const state=observation?.[kind],group=faunaLife?.[kind];
  if(state==="introduced")return "Colonie installée · premier relevé en attente";
  if(state==="unknown")return "Présence non confirmée · aucun relevé";
  if(state==="extinct")return "Colonie éteinte";
  if(state==="vacated")return "Déplacés hors du bac";
  return group&&state!=="absent"?faunaCount(group):null;
 };
 const lifeAlerts=population.flatMap(([label,colony])=>{
  const kind=label==="Collemboles"?"springtails":label==="Cloportes"?"woodlice":null;
  const tracked=faunaGroup(label), state=kind?observation?.[kind]:undefined;
  if(state==="extinct"||!state&&tracked?.animals.length===0)return [label+" : colonie éteinte"];
  if(state==="absent"||state==="vacated"||state==="unknown"||state==="introduced")return [];
  return colony?.status==="low"||colony?.status==="excess"?[label+" : "+colonyLabel[colony.status].toLocaleLowerCase("fr-FR")]:[];
 });
 if(decomposers?.fungi==="slowed")lifeAlerts.push("Champignons : activité ralentie");
 if(habitat?.active){
  if(habitat.dryNow)lifeAlerts.push("Eau moyenne basse");
  if(habitat.airNow)lifeAlerts.push("Manque d’air");
  if(habitat.pressure!=="none"&&!habitat.dryNow&&!habitat.airNow)lifeAlerts.push(habitat.balanced===1?"Faune en rétablissement":"Habitat sous pression");
 }
 const coverLabel=bed?.mulch?KQ_MULCH_LABELS[bed.mulch.code]+(bed.mulch.active?"":" · à retirer"):bed?.covered?"Couvert de résidus":"Sol nu";
 const canRelocate=colonies?.canRelocate===true;
 const legacyRelocate=canRelocate&&(!living?.individualFaunaRelocation||[
  [colonies?.worms,habitat?.wormLife?.epigeic], [woodlice,habitat?.arthropodLife?.woodlice],
  [colonies?.springtails,habitat?.arthropodLife?.springtails],
 ].some(([index,roster])=>index&&"status" in index&&index.status==="excess"&&
  (!roster||!("animals" in roster)||roster.animals.filter(a=>a.health>0).length<(living?.canVacateFauna?1:2))));
 const showWater=!!onOpenWater&&!!zone?.running&&habitat?.active===true&&habitat.dryNow===true;
 const dashboardAlerts=[...lifeAlerts,...(canRelocate&&!lifeAlerts.some(alert=>alert.endsWith("surpopulation"))?["Excédent à retirer"]:[]),...(bed?.mulch?.active===false?["Paillage à retirer"]:[]),...(readiness?.available===0?["Réserve épuisée"]:[])];
 const toggleDashboard=(key:NonNullable<typeof dashboard>)=>{if(careInsideCutaway){setRequestedPanel(key);return;}setDashboard(current=>current===key?null:key);};
 const item=view?.rules.ingredients.TERREAUH10;
 const volume=zone&&living?zone.area*living.mlPerM2:0,stock=view?.inventory.TERREAUH10??0;
 const packs=item?.packMl?Math.ceil(Math.max(0,volume-stock)/item.packMl):0;
 const cost=packs*(item?.priceCents??0);
 const pot=view?.pots?.zones[zoneId];
 const capacity=living?.mixCapacity;
 const composition=capacity?getKqBedMixVolume(dosage,capacity):null;
 const missingKit=mixQuote?.rows.filter(row=>row.packSize===null&&row.required>row.onHand)??[];
 const kit=view?.rules.seedKit;
 const estimate=mixQuote&&!mixQuote.available?estimateBedWithKits(mixQuote.rows,kit):null;
 const shortfall=estimate&&view?Math.max(0,estimate.totalCents-view.cashCents):0;
 const kitLabel=estimate?estimate.quantity+(estimate.quantity===1?" kit":" kits"):"";
 const packsFor=(row:KqBedMixQuote["rows"][number])=>estimate?(estimate.packs[row.code]??0):row.packs;
 const showBoth=reference&&mixQuote&&reference.zoneId===mixQuote.zoneId&&reference.area===mixQuote.area
  &&!isKqSameBedDosage(reference.dosage,mixQuote.dosage);
 const sowingStatus=getKqSowingSoilStatus(living,zoneId);
 const unavailable=disabled||busy||!zone||zone.running;
 const faunaUnavailable=disabled||busy||!zone||(zone.running&&!living?.activeFaunaPlacement);
 function choose(command:KqMediumCommand,label:string,result:string,reprice?:Offer["reprice"],inCutaway=false){
  opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setNotice("");setError("");setOffer({command,label,result,reprice,inCutaway});
 }
 function cancelOffer(){
  setOffer(null);
  requestAnimationFrame(()=>opener.current?.focus());
 }
 function reseedFauna(kind:KqBedPopulationGroup,chooseAction=choose,inside=false){
  if(!zone||!view||!bed||!living)return null;
  if(bed.careDue)return <small>Remets d’abord le bac en état.</small>;
  if(zone.running&&!living.activeFaunaReseed)return <small>Réintroduction possible entre deux cultures.</small>;
  if(zone.running&&!inside)return <small>Réintroduis cette famille depuis la coupe.</small>;
  const arthropod=kind==="springtails"||kind==="woodlice";
  const covered=bed.mulch?.active??bed.covered;
  if(arthropod&&(!covered||(kind==="woodlice"&&(woodlice?.capacity??0)<3)))return <small>Pose d’abord un paillage adapté.</small>;
  const moisture=habitat?.water;
  if(arthropod&&moisture==null)return <small>Actualise le relevé d’eau avant le dépôt.</small>;
  if(arthropod&&moisture!==null&&moisture!==undefined&&moisture<42)return <small>Arrose d’abord ce bac.</small>;
  if(arthropod&&moisture!==null&&moisture!==undefined&&moisture>88)return <small>Attends que le sol se ressuye.</small>;
  const expectedCents=kind==="springtails"?springtailPrice:kind==="woodlice"?0:wormPrice;
  if(expectedCents===undefined)return null;
  const expectedMinutes=kind==="woodlice"?30:0;
  const price=expectedMinutes?`${expectedMinutes} min`:formatKqCash(expectedCents);
  const title=kind==="springtails"?"les collemboles":kind==="woodlice"?"les cloportes":`les vers ${KQ_BED_WORM_LABELS[kind].name.toLowerCase()}`;
  const base={zoneId,expectedRevision:bed.revision,expectedCents};
  const command:KqMediumCommand=zone.running?{action:"bed-fauna-reseed",...base,kind,expectedMinutes}
    :kind==="springtails"||kind==="woodlice"?{action:"bed-arthropod-reseed",...base,kind,expectedMinutes}
    :{action:"bed-worms",...base,guild:kind};
  return <button type="button" className={board.control} data-bed-arthropod-reseed={arthropod?kind:undefined} data-bed-reseed={kind}
    disabled={disabled||busy||!!offer||view.cashCents<expectedCents||(expectedMinutes>0&&(living.mulchWorkMinutes??0)<expectedMinutes)}
    onClick={()=>chooseAction(command,`Réintroduire ${title} dans ce bac pour ${price} de jeu ? Les anciens individus restent dans l’historique.`,"Nouvelle colonie introduite.")}>
    Réintroduire · {price}
  </button>;
 }
 const kitPurchase=estimate&&view&&zone&&mixQuote&&<button type="button" className={board.control} data-primary={shortfall===0||undefined} data-bed-buy-kit disabled={unavailable||!!offer||estimate.kitCents>view.cashCents}
        onClick={()=>choose({action:"buy-seed-kit",quantity:estimate.quantity,expectedCents:estimate.kitCents},
         `Acheter uniquement ${kitLabel} pour ${formatKqCash(estimate.kitCents)} ? Il restera ${formatKqCash(view.cashCents-estimate.kitCents)}. ${zone.name} restera vide. Remplissage estimé : ${formatKqCash(estimate.fillCents)}.${shortfall?` Il manquera ${formatKqCash(shortfall)} pour terminer.`:""}`,
         "Kits en stock. Vérifie le devis actualisé avant de remplir.",{action:"bed-mix-quote",zoneId,expectedArea:zone.area,dosage:mixQuote.dosage})}>
        Acheter {kitLabel} seulement · {formatKqCash(estimate.kitCents)}</button>;
 const decisionQuote=offer?getKqBedDecisionQuote(offer.command):null;
 const offerCard=offer&&<div className={styles.confirm} data-bed-confirmation role="group" aria-label="Confirmation du bac">
   <p tabIndex={-1} ref={confirmHeading}>{offer.label}</p>
   {decisionQuote&&<KqBedDecisionBudget cash={view?.cashCents} work={living?.mulchWorkMinutes} cents={decisionQuote.cents} minutes={decisionQuote.minutes}/>}
   {error&&<p role="alert">{error}</p>}
   <div className={mixStyles.bedActions}>
    <button type="button" className={board.control} data-primary data-sylvain-target={offer.command.action==="bed-mix"||offer.command.action==="bed-fill"?"prepare-bed-confirm":undefined} disabled={busy} onClick={async()=>{
      const mulch=offer.command.action==="bed-mulch-topup"?confirmHeading.current?.closest<HTMLElement>("[data-bed-mulch]"):null;
      const companions=confirmHeading.current?.closest<HTMLElement>("[data-bed-companions]");
      if(await load({cmd:offer.command})){
       setNotice(offer.result);setOffer(null);
       if(offer.command.action==="bed-mycorrhiza-inoculate")preparations?.refresh();
       if(offer.command.action==="buy"||offer.command.action==="buy-seed-kit")setMixQuote(null);
       if(offer.reprice){await load({cmd:offer.reprice});return;}
       const filled=offer.command.action==="bed-fill"||offer.command.action==="bed-mix";
       requestAnimationFrame(()=>{
        if(mulch?.isConnected){
         const current=mulch.querySelector<HTMLElement>("[data-mulch-current]");
         current?.focus({preventScroll:true});
         current?.scrollIntoView({block:"nearest"});
         return;
        }
        if(companions?.isConnected){
         const command=offer.command;
         const rows=Array.from(companions.querySelectorAll<HTMLElement>("[data-bed-companion]"));
         const previous=bed?.companions??[];
         const row=rows.find(item=>command.action==="bed-companion-plant"
          ? !previous.some(p=>p.id===item.dataset.bedCompanion)
          : "companionId" in command&&command.companionId===item.dataset.bedCompanion);
         const target=row?.querySelector<HTMLElement>("button[aria-expanded]")??
           companions.querySelector<HTMLElement>("[data-companion-sowing]>summary");
         target?.focus({preventScroll:true});
         (row??target)?.scrollIntoView({block:"nearest"});
         return;
        }
        if(offer.inCutaway&&offer.command.action==="bed-fauna-relocate-one"){
         const family=cutawayEntry.current?.querySelector<HTMLElement>(
          `[data-cutaway-panel="life"] [data-bed-vacated-family="${offer.command.kind}"]`);
         if(family){
          const button=family.querySelector<HTMLButtonElement>("[data-bed-reseed]:not(:disabled)");
          const target=button??family;
          target.focus({preventScroll:true});
          target.scrollIntoView({block:"nearest"});
          return;
         }
        }
        const nutritionBack=offer.inCutaway?cutawayEntry.current?.querySelector<HTMLButtonElement>("[data-nutrition-back]"):null;
        const next=filled?(lifeHeading.current??nextAction.current):opener.current?.isConnected?opener.current:nutritionBack??lifeHeading.current??nextAction.current;
        next?.focus({preventScroll:true});
        if(filled||offer.command.action==="bed-relocate-fauna")next?.scrollIntoView?.({block:"nearest"});
       });
      }
    }}>{offer.reprice?"Confirmer les kits seuls":offer.command.action==="buy-seed-kit"||offer.command.action==="buy"?"Confirmer l’achat":"Confirmer"}</button>
    <button type="button" className={board.control} disabled={busy} onClick={cancelOffer}>Annuler</button>
   </div>
  </div>;
 // Avoid mounting a second copy of the focused confirmation in a hidden dashboard.
 const confirmation=offer?.inCutaway||offer?.command.action.startsWith("bed-companion-")?null:offerCard;
 const chooseInside=(tools:KqCutawayTools):typeof choose=>(cmd,label,result,reprice)=>{
  if(cmd.action==="bed-worms"||cmd.action==="bed-fauna"||cmd.action==="bed-woodlice"||cmd.action==="bed-fauna-reseed"||cmd.action==="bed-arthropod-reseed"||cmd.action==="bed-fauna-reinforce"){
   tools.locate(false,point=>choose({...cmd,placement:point},label+` Départ : ${["surface","milieu","fond"][point.layer]}, à ${Math.round(point.x/10)} % du bord gauche.`,result,reprice,true));
  }else choose(cmd,label,result,reprice,true);
 };
 function reinforce(kind:KqBedPopulationGroup,label:string,chooseAction:typeof choose,inside:boolean){
  if(!inside||!bed||!view||!living||!zone?.running)return null;
  if((kind==="epigeic"?colonies?.worms:kind==="springtails"||kind==="woodlice"?colonies?.[kind]:undefined)?.status==="excess")return null;
  const rate=living.faunaReinforcementCentsPerM2?.[kind],cap=living.faunaReinforcementCaps?.[kind];
  if(rate===undefined||cap===undefined)return null;
  const animals=(kind==="springtails"||kind==="woodlice"?faunaLife?.[kind]:habitat?.wormLife?.[kind])?.animals;
  if(!animals?.length||observation?.[kind]==="extinct"||observation?.[kind]==="vacated"||observation?.[kind]==="unknown"||observation?.[kind]==="absent")return null;
  if(animals.length>=cap)return <small>Colonie au complet : {animals.length}/{cap} suivis.</small>;
  if(bed.careDue)return <small>Remets d’abord le bac en état.</small>;
  if((kind==="springtails"||kind==="woodlice")&&!(bed.mulch?.active??bed.covered))
   return <small>Pose d’abord un paillage actif.</small>;
  if(kind==="woodlice"&&woodlice?.capacity!==undefined&&woodlice.capacity<3)
   return <small>Il faut un paillage organique adapté aux cloportes.</small>;
  const total=rate*bed.area,unit=formatKqCash(rate),cost=formatKqCash(total);
  return <>
   <small>{unit}/m² · {bed.area} m² · +1 suivi par m²</small>
   <button type="button" className={board.control} data-bed-reinforce={kind}
    aria-label={`Renforcer : ${label} · ${cost}`} disabled={disabled||busy||!!offer||view.cashCents<total}
    onClick={()=>chooseAction({action:"bed-fauna-reinforce",zoneId,expectedRevision:bed.revision,kind,expectedCents:total},
     `Renforcer la colonie « ${label} » ? +1 suivi par m² pour ${cost} de jeu (${unit}/m² × ${bed.area} m²). Les habitants déjà présents restent sur place.`,
     "Renfort confirmé : un nouvel habitant rejoint la colonie.")}>
    {view.cashCents<total?`Budget insuffisant · ${cost}`:`Renforcer · ${cost}`}
   </button>
  </>;
 }
 function removeExcess(kind:"epigeic"|"springtails"|"woodlice",chooseAction:typeof choose){
  if(!living?.faunaBulkRemoval||!bed||!colonies||bed.careDue)return null;
  const colony=kind==="epigeic"?colonies.worms:colonies[kind];
  const roster=kind==="epigeic"?habitat?.wormLife?.epigeic:faunaLife?.[kind];
  const n=roster?.animals.filter(a=>a.health>0).length??0;
  if(colony?.status!=="excess"||n<1||colony.points<=colony.capacity)return null;
  const remaining=Math.max(1,Math.min(n-1,Math.floor(n*colony.capacity/colony.points)));
  const work=(living.mulchWorkMinutes??0)>=60;
  const name={epigeic:"vers épigés",springtails:"collemboles",woodlice:"cloportes"}[kind];
  return <><small>{n>1?`${n-remaining} / m² en excédent · ≈ ${(n-remaining)*bed.area} à déplacer`:"Indice en excédent · un seul individu suivi à conserver."}</small>
   <button type="button" className={board.control} data-bed-remove-excess={kind}
    disabled={disabled||busy||!!offer||!work}
    onClick={()=>chooseAction({action:"bed-fauna-remove-excess",zoneId,expectedRevision:bed.revision,kind,expectedRemoval:n-remaining},
    n>1?`Retirer l’excédent de ${name} ? Environ ${(n-remaining)*bed.area} habitants déplacés hors du bac, 1 h de travail, 0 €. La colonie restante et les autres familles sont conservées.`:
    `Rééquilibrer l’indice des ${name} ? 1 h de travail, 0 €. L’unique habitant suivi et les autres familles sont conservés.`,
    n>1?"Excédent retiré. La colonie restante est conservée.":"Indice rééquilibré. L’habitant est conservé.")}>{work?(n>1?"Retirer l’excédent · 1 h":"Rééquilibrer l’indice · 1 h"):"Temps de travail insuffisant · 1 h"}</button></>;
 }
 function renderLife(chooseAction:typeof choose,confirm:ReactNode,inside=false,shortcuts?:ReactNode){
  if(!zone||!living||!view||!bed||!readiness)return null;
  const arrival=living.activeFaunaPlacement&&zone.running&&inside
   ?"Le lieu du dépôt est visible dans la coupe."
   :"Les individus seront visibles après le premier relevé de leur colonie.";
  const choicesId=dashboardId+"-fauna";
  return <>
   {inside&&colonies&&<KqBedFaunaOverview springtailPrice={springtailPrice} colonies={colonies} selected={faunaFocus} controls={choicesId}
     disabled={disabled||busy||!!offer} change={family=>setFaunaFocus(current=>current===family?null:family)}/>}
   {colonies?<section className={mixStyles.colonyPanel} data-visual-fauna={inside||undefined}>
    <ul className={mixStyles.faunaChoices} id={inside?choicesId:undefined} data-fauna-selected={inside?faunaFocus??"none":undefined}>
     {living.faunaPricesPerM2&&<li data-fauna-choice="common"><small>Les doses payantes sont calculées pour {bed.area} m², la surface de ce bac.</small></li>}
    {(colonies.wormGuilds||habitat?.wormLife)&&<li data-fauna-choice="worms"><WormPopulation colonies={colonies} area={bed.area}/></li>}
    {colonies.wormGuilds && wormPrice!==undefined ? <li data-fauna-choice="worms" data-bed-worm-guilds>
      <details open={inside||undefined}>
       <summary>Rôle et introduction des vers</summary>
       <ul className={mixStyles.faunaChoices}>{KQ_BED_WORM_GUILDS.map(guild=>{
        const {name,role}=KQ_BED_WORM_LABELS[guild],present=colonies.wormGuilds?.[guild],layers=habitat?.samples ? habitat.pockets?.wormLayers?.[guild]:undefined;
        const life=habitat?.wormLife?.[guild];
        const state=observation?.[guild];
        const extinct=state?state==="extinct":!!life&&life.animals.length===0&&life.deaths>0;
        const vacated=state==="vacated";
        const canReseed=vacated||extinct;
        const places=["surface","milieu","profondeur"];
        const position=layers?.map((n,i)=>n>0?places[i]:null).filter(Boolean).join(" et ");
        return <li key={guild} data-worm-guild={guild} data-bed-vacated-family={vacated?guild:undefined} tabIndex={vacated?-1:undefined}><strong>{name}</strong>{!vacated&&<small>{role}</small>}
         {extinct&&<small>Colonie éteinte.</small>}
         {vacated&&<small>Déplacés hors du bac.</small>}
         {present&&!canReseed?<small>{state==="introduced"?"Colonie installée · premier relevé en attente":state==="unknown"?"Présence non confirmée · aucun relevé":position?`Présents · dernier relevé : ${position}`:"Colonie introduite"}</small>
         :bed.careDue?<small>Remets le bac en état avant d’en introduire.</small>
         :canReseed?reseedFauna(guild,chooseAction,inside)
         :<button type="button" className={board.control} data-bed-worms disabled={disabled||busy||!!offer||view.cashCents<wormPrice}
          onClick={()=>chooseAction({action:"bed-worms",zoneId,expectedRevision:bed.revision,expectedCents:wormPrice,guild},
           `${extinct?"Réintroduire":"Introduire"} les vers ${name.toLowerCase()} dans ce bac pour ${formatKqCash(wormPrice)} de jeu ? ${role}`,
           `${name} : ajout confirmé. ${arrival}`)}>
          {view.cashCents<wormPrice?`Budget insuffisant · ${formatKqCash(wormPrice)}`:`${extinct?"Réintroduire":"Introduire"} · ${formatKqCash(wormPrice)}`}
         </button>}
         {guild==="epigeic"&&removeExcess(guild,chooseAction)}
         {present&&!canReseed&&reinforce(guild,name,chooseAction,inside)}
        </li>;
       })}</ul>
      </details>
     </li> : <li data-fauna-choice="worms" data-colony={colonies.worms.status}>
      <strong><Worm size={18} aria-hidden="true"/> Vers de compost</strong>
      {bed.worms?<small>{colonyLabel[colonies.worms.status]} · Les galeries aèrent le sol progressivement.</small>
       :bed.careDue?<small>Remets d’abord le bac en état.</small>
       :mayIntroduce&&wormPrice!==undefined?<button type="button" className={board.control} data-bed-worms
        disabled={disabled||busy||!!offer||view.cashCents<wormPrice}
        onClick={()=>chooseAction({action:"bed-worms",zoneId,expectedRevision:bed.revision,expectedCents:wormPrice},`Introduire des vers dans ce bac pour ${formatKqCash(wormPrice)} de jeu ? Leurs galeries aéreront le sol progressivement. Un paillage organique aide la colonie à se maintenir.`,"Vers installés dans le bac. Tu peux les voir dans la coupe.")}>
        {view.cashCents<wormPrice?`Budget insuffisant · ${formatKqCash(wormPrice)}`:`Introduire des vers · ${formatKqCash(wormPrice)}`}</button>:null}
     </li>}
     <li data-fauna-choice="springtails" data-bed-vacated-family={observation?.springtails==="vacated"?"springtails":undefined} tabIndex={observation?.springtails==="vacated"?-1:undefined} data-colony={colonies.springtails.status}>
      <strong><Bug size={18} aria-hidden="true"/> Collemboles</strong>
      {describeArthropod("springtails")?<><small>{describeArthropod("springtails")}</small>{(observation?.springtails==="extinct"||observation?.springtails==="vacated"||!observation?.springtails&&faunaLife?.springtails?.animals.length===0)&&reseedFauna("springtails",chooseAction,inside)}</>:bed.springtails?<small>{colonyLabel[colonies.springtails.status]}</small>:zone.running&&!living.activeFaunaPlacement?<small>Introduction au repos.</small>
       :bed.careDue?<small>Remets d’abord le bac en état.</small>
       :!bed.covered?<small>Disponibles une fois le paillage posé.</small>
       :<button type="button" data-bed-springtails className={board.control}
        disabled={faunaUnavailable||!!offer||view.cashCents<springtailPrice}
        onClick={()=>chooseAction({action:"bed-fauna",zoneId,expectedRevision:bed.revision,expectedCents:springtailPrice},`Introduire des collemboles dans ce bac pour ${formatKqCash(springtailPrice)} de jeu ?`,`Collemboles : dépôt confirmé. ${arrival}`)}>
        {view.cashCents<springtailPrice?`Budget insuffisant · ${formatKqCash(springtailPrice)}`:`Introduire des collemboles · ${formatKqCash(springtailPrice)}`}</button>}
      {removeExcess("springtails",chooseAction)}
      {reinforce("springtails","Collemboles",chooseAction,inside)}
     </li>
     {woodlice&&<li data-fauna-choice="woodlice" data-bed-vacated-family={observation?.woodlice==="vacated"?"woodlice":undefined} tabIndex={observation?.woodlice==="vacated"?-1:undefined} data-woodlice={woodlice.status}>
      <strong><Shell size={18} aria-hidden="true"/> Cloportes</strong>
      {describeArthropod("woodlice")?<><small>{describeArthropod("woodlice")}</small>{(observation?.woodlice==="extinct"||observation?.woodlice==="vacated"||!observation?.woodlice&&faunaLife?.woodlice?.animals.length===0)&&reseedFauna("woodlice",chooseAction,inside)}</>:woodlice.points>0?<small>{colonyLabel[woodlice.status]}</small>:zone.running&&!living.activeFaunaPlacement?<small>Installation au repos.</small>
       :bed.careDue?<small>Remets d’abord le bac en état.</small>
       :!decomposers?.canIntroduce?<small>En attente d’un paillage organique actif.</small>
       :<button type="button" className={board.control} data-bed-woodlice disabled={disabled||busy||!!offer||(living.mulchWorkMinutes??0)<30}
        onClick={()=>chooseAction({action:"bed-woodlice",zoneId,expectedRevision:bed.revision},"Installer des cloportes dans ce bac ? 30 min de travail, 0 €.", `Cloportes : dépôt confirmé. ${arrival}`)}>
        {(living.mulchWorkMinutes??0)<30?"Temps de travail insuffisant":"Installer des cloportes · 30 min"}</button>}
      {removeExcess("woodlice",chooseAction)}
      {reinforce("woodlice","Cloportes",chooseAction,inside)}
     </li>}
     {decomposers&&<li data-fauna-choice="fungi" data-fungi={decomposers.fungi}>
      <strong><Network size={18} aria-hidden="true"/> Champignons décomposeurs</strong>
      <small>{decomposers.fungi==="absent"?"Le réseau se développe avec un paillage organique adapté. Rien à acheter pour le lancer.":fungiLabel[decomposers.fungi]}</small>
      <details data-bed-mycelium>
       <summary>Mycélium par couche</summary>
       {habitat?.mycelium?<dl aria-label="Réseau décomposeur par couche">{KQ_BED_WATER_LAYER_NAMES.map((name,i)=>
        <div key={name}><dt>{name}</dt><dd>{habitat.mycelium![i]}/24</dd></div>)}</dl>:<p>Pas encore de relevé pour ce bac.</p>}
       <small>Indice de jeu : ces champignons décomposent la litière. Ce réseau n’est pas une mycorhize sur les racines.</small>
      </details>
     </li>}
     {inside&&faunaFocus==="woodlice"&&!woodlice&&<li data-fauna-choice="woodlice"><small>Pas de relevé des cloportes pour ce bac.</small></li>}
     {inside&&faunaFocus==="fungi"&&!decomposers&&<li data-fauna-choice="fungi"><small>Pas de relevé du mycélium pour ce bac.</small></li>}
    </ul>
    {offer&&["bed-worms","bed-fauna","bed-woodlice","bed-arthropod-reseed","bed-fauna-reseed","bed-fauna-reinforce"].includes(offer.command.action)&&confirm}
    {!inside&&(bed.worms||bed.springtails||(woodlice?.points??0)>0||observation)&&<details><summary>Détail des populations</summary>
     <dl>{([["Vers de terre",colonies.worms,null],["Collemboles",colonies.springtails,"springtails"],["Cloportes",woodlice,"woodlice"]] as const).map(([label,colony,kind])=>{
      const record=kind?describeArthropod(kind):observation?`${getKqBedWormGroupCount(colonies)}/3 catégories présentes ou en attente de relevé`:null;
      const detail=record??(colony&&colony.points>0?`${colony.points} / ${colony.capacity} (indice de jeu)`:null);
      return detail?<div key={label}><dt>{label}</dt><dd>{detail}</dd></div>:null;
     })}</dl>
    </details>}
    {!inside&&colonies.habitat&&<KqBedHabitatPanel habitat={colonies.habitat}/>}
    {!inside&&renderRestWater(chooseAction,confirm)}
    {!inside&&<p>{habitat?.restSamples!=null?"Les vers vivants restent dans le bac. Arroser ne ramène pas une colonie éteinte.":colonies.habitat&&colonies.habitat.pressure!=="none"?"Les colonies encore vivantes peuvent se rétablir si le milieu s’améliore. Les apports habituels restent possibles.":colonies.canRelocate?"Les ressources du bac ne suffisent plus à toute la faune. Le déséquilibre suspend ses bénéfices, pas la croissance d’un coup.":
     colonies.worms.status==="low"||colonies.springtails.status==="low"||woodlice?.status==="low"?"Colonie faible : préserve le couvert et les résidus. Si l’habitat convient, laisse-la se rétablir avant de compter sur son effet.":
     colonies.recycleSteady||colonies.fastCompost?(colonies.recycleSteady?"Les vers peuvent recycler les résidus. ":"")+(colonies.fastCompost?"Les collemboles accélèrent le prochain apport de lombricompost sous couvert.":""):
     "Les apports et les soins habituels restent disponibles."}</p>}
    {!inside&&!readiness.pending&&<small>Prochain apport de lombricompost : prêt en {bed.covered&&colonies.fastCompost?12:24} h de jeu.</small>}
    {!inside&&zone.running&&onOpenHealth&&<button type="button" className={board.control} disabled={disabled||busy||!!offer} onClick={onOpenHealth}>Signes de ravageurs et soins</button>}
   </section>:<p>{bed.worms||bed.springtails?"Les habitants installés sont visibles dans la coupe.":"Aucun habitant n’est renseigné dans ce bac."} Les indices de population ne sont pas disponibles pour ce relevé.</p>}
  {inside&&shortcuts}
</>;
 }
 function renderRestWater(chooseAction:typeof choose,confirm:ReactNode){
  if(!zone||!living||!bed)return null;
  return <>
    {!zone.running&&habitat?.restWaterMinutes!=null&&habitat.water!=null&&
     <div className={mixStyles.bedActions}>
      {habitat.water>=72?<small>L’eau du bac est suffisante pour l’instant.</small>:
       <button type="button" className={board.control} data-bed-water-rest
        disabled={disabled||busy||!!offer||habitat.restWaterMinutes>720||(living.mulchWorkMinutes??0)<habitat.restWaterMinutes}
        onClick={()=>chooseAction({action:"bed-water-rest",zoneId,expectedRevision:bed.revision,expectedMinutes:habitat.restWaterMinutes!},
         `Arroser ce bac au repos ? ${habitat.restWaterMinutes} min de travail, 0 €. L’indice d’eau gagne jusqu’à 24 points, sans dépasser 72 %.`,
         "Bac arrosé. Les galeries restent en place.")}>
        {(living.mulchWorkMinutes??0)<habitat.restWaterMinutes?"Temps de travail insuffisant":`Arroser le bac · ${habitat.restWaterMinutes} min`}</button>}
     </div>}
    {offer?.command.action==="bed-water-rest"&&confirm}
  </>;
 }
 function renderReserve(chooseAction:typeof choose,confirm:ReactNode,inside=false,tools?:KqCutawayTools){
  if(!zone||!living||!view||!bed||!readiness)return null;
  const reserveActions=<div className={mixStyles.bedActions}>
   {!inside&&zone.running&&onFollow&&<button type="button" className={board.control} onClick={onFollow}>Voir le suivi de la culture</button>}
   {mayRecycle&&!zone.running&&<button type="button" className={board.control} disabled={unavailable||!!offer} data-bed-recycle data-primary
     onClick={()=>chooseAction({action:"bed-recycle",zoneId,expectedRevision:bed.revision},"Lancer le recyclage de 2 unités de résidus ? La réserve augmentera de 1 après leur transformation.","Recyclage en cours.")}>Recycler les résidus</button>}
   {!colonies&&mayIntroduce&&<button type="button" className={board.control} disabled={disabled||busy||!!offer||view!.cashCents<wormPrice} data-bed-worms data-primary={sowingStatus!=="ready"||undefined}
     onClick={()=>chooseAction({action:"bed-worms",zoneId,expectedRevision:bed.revision,expectedCents:wormPrice},`Introduire des vers de compost dans ce bac pour ${formatKqCash(wormPrice)} de jeu ? Leurs galeries aéreront le sol progressivement.`,"Vers installés dans le bac.")}>Introduire des vers · {formatKqCash(wormPrice)}</button>}
   {readiness.action==="tidy"&&bed.recyclingV3?.awaiting&&<>
    <button type="button" className={board.control} disabled={unavailable||!!offer} data-bed-residue-keep data-primary
     onClick={()=>chooseAction({action:"bed-tidy",zoneId,expectedRevision:bed.revision,cover:true},"Laisser les résidus dans le bac ? Les points déjà prélevés pourront revenir progressivement si le milieu le permet. Aucun achat.","Résidus conservés.")}>Conserver les résidus</button>
    <button type="button" className={board.control} disabled={unavailable||!!offer} data-bed-residue-outside
     onClick={()=>chooseAction({action:"bed-tidy",zoneId,expectedRevision:bed.revision,cover:false},"Retirer définitivement les résidus de ce bac ? Ils ne seront pas ajoutés au stock réutilisable du pilote. Aucun achat.","Résidus retirés.")}>Retirer les résidus</button>
   </>}
   {readiness.action==="tidy"&&!bed.recyclingV3?.awaiting&&<button type="button" className={board.control} disabled={unavailable||!!offer} data-primary onClick={()=>chooseAction({action:"bed-tidy",zoneId,expectedRevision:bed.revision,cover:!living.mulchOptions&&bed.cycles>0},living.mulchOptions?"Remettre le bac en état ? Les résidus récupérables rejoindront la réserve. Aucun achat.":"Retirer les résidus encombrants et couvrir le sol avec les résidus disponibles ? Aucun achat.","Bac remis en état.")}>Remettre le bac en état</button>}
   {readiness.action==="feed"&&<button type="button" className={board.control} disabled={unavailable||!!offer} data-primary={!mayRecycle&&sowingStatus!=="ready"||undefined} onClick={()=>chooseAction({action:"bed-feed",zoneId,expectedRevision:bed.revision},`Utiliser ${bed.area} dose(s) de lombricompost du stock ? La réserve n’augmentera qu’à la fin de la décomposition.`,"Apport en décomposition.")}>Utiliser {bed.area} dose{bed.area===1?"":"s"} de lombricompost</button>}
   {preparations&&!inside&&!zone.running&&readiness.action==="restock"&&<section data-bed-buy-compost>
    <strong>Lombricompost</strong>
    <KqWarehouseInputPurchase register={preparations} code="CARE-TERRALBA-LC1" disabled={disabled||busy||!!offer} compact bedSheet/>
   </section>}
   {readiness.pending&&!error&&<button type="button" className={board.control} disabled={busy||disabled||!!offer} onClick={()=>void load({refreshDue:true})}>Actualiser la réserve</button>}
   </div>;
  if(inside&&tools?.nutrition)return <KqBedNutritionPanel need={liquidNeed} lastNutritionAt={lastNutritionAt}
   bed={bed} living={living} zoneId={zoneId} cash={view.cashCents} running={zone.running}
   readings={dialReadings} stage={zone.running?cultureStage:undefined} cycle={liveCycle} serverNow={liveClock}
   rootDiagnosis={getKqBedRootDiagnosis(bed,kqBedVisualGrowth(zone.running,liveCycle,liveClock,cultureStage))}
   links={tools.nutrition} openMulch={tools.openMulch} preparations={preparations}
   blocked={disabled||busy||!!offer} choose={chooseAction} confirmation={confirm}
   reserveActions={reserveActions} savedReserve={savedReserve}/>;
  return <>
  <dl className={mixStyles.bedReadout} aria-label="Réserves du bac" aria-live="polite">
    <div><dt>Réserve nutritive</dt><dd><strong>{readiness.available}/4</strong>
     <span className={mixStyles.reserveMarks} aria-hidden="true">{[1,2,3,4].map(i=><i key={i} data-full={i<=readiness.available}/>)}</span></dd></div>
    {(readiness.pending||!bed.topdress)&&<div><dt>Recharge de réserve</dt><dd>{readiness.pending?(bed.feedSource==="residues"?"Résidus":"Lombricompost"):"Aucune recharge"}
     {readiness.pending&&<small>+{bed.feedCredit??2} en réserve · prêt {new Date(readiness.pending).toLocaleString("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"})} (Paris)</small>}</dd></div>}
   </dl>
   <div className={mixStyles.bedDecision}>
   {savedReserve&&<p data-bed-reserve-saved>À la dernière culture, l’azote du paillage a préservé 1 point de réserve.</p>}
   <p ref={inside?undefined:nextAction} tabIndex={-1} role="status" data-bed-next>{mayRecycle&&!zone.running?"Recycle les résidus pour remonter la réserve sans lombricompost.":{
    running:cultureStage?`Culture en cours · ${cultureStage}.`:"Culture en cours.",tidy:"Remets le bac en état avant de repartir.",wait:"Réserve épuisée : attends que l’apport se libère avant de semer.",
    feed:bed.reserve===0?"Réserve épuisée : prépare un apport avant de semer.":mayIntroduce?"Tu peux ressemer ou introduire des vers pour aérer le sol.":"Tu peux semer ou enrichir le sol.",
    restock:bed.reserve===0?"Réserve épuisée : prends du lombricompost avant de semer.":mayIntroduce?"Tu peux semer ou introduire des vers pour aérer le sol.":"Réserve basse. Prépare un apport de lombricompost avant la prochaine culture.",
    sow:"Le bac est prêt pour le semis.",
   }[readiness.action]}</p>
   {reserveActions}
   {offer&&(!colonies||!["bed-worms","bed-fauna","bed-woodlice","bed-relocate-fauna","bed-water-rest","bed-arthropod-reseed","bed-fauna-reseed","bed-fauna-reinforce","bed-mycorrhiza-inoculate"].includes(offer.command.action))&&!["bed-mulch","bed-mulch-mix","bed-mulch-store","bed-mulch-remove","bed-mulch-topup","bed-remove","bed-fauna"].includes(offer.command.action)&&confirm}
   </div>
</>;
 }
 function renderMix(chooseAction:typeof choose,confirm:ReactNode){
  if(!zone||!living||!view||!bed)return null;
  return <>   <header className={mixStyles.bedIdentity}>
    <Image src={KQ_WOOD_BED.artwork} alt="" width={304} height={304} sizes="76px" className={mixStyles.bedArt}/>
    <div><h4>{KQ_WOOD_BED.name}</h4>
    <p data-bed-contents data-bed-repeat-sowing={zone.running&&bed.cycles>0||undefined}><strong>{litres(bed.volumeMl)} en place</strong> · {mixParts}</p>
    <p data-bed-fauna>{coverLabel}{residues>0?` · ${residues} unités de résidus (jeu)`:""}</p></div>
   </header>
   {bed.mix&&<p>Air du mélange : {bed.mix.profile.air}/100 (indice de jeu, hors état actuel du sol).</p>}
   {!zone.running&&<details className={mixStyles.bedOptions}><summary>Options du bac</summary>
   {!colonies&&wormPrice!==undefined&&!bed.worms&&!mayIntroduce&&<small>Remets d’abord le bac en état pour pouvoir y introduire des vers.</small>}
   {bed.worms&&!bed.wormHabitatReady&&<p>Recyclage à l’arrêt : vérifie le couvert et l’aération.</p>}
   {bed.springtails&&!colonies&&<p>Collemboles installés : les prochains apports sous couvert se décomposent plus vite.</p>}
   {!colonies&&bed.covered&&!bed.springtails&&!bed.careDue&&<button type="button" className={board.control} disabled={faunaUnavailable||!!offer||view!.cashCents<springtailPrice} onClick={()=>chooseAction({action:"bed-fauna",zoneId,expectedRevision:bed.revision,expectedCents:springtailPrice},`Introduire des collemboles pour ${formatKqCash(springtailPrice)} de jeu ? Ils accélèrent la décomposition des prochains apports sous couvert.`,"Collemboles : dépôt confirmé. Les individus seront visibles après le premier relevé de leur colonie.")}>Introduire des collemboles · {formatKqCash(springtailPrice)}</button>}
   <button type="button" className={board.control} disabled={unavailable||!!offer} onClick={()=>chooseAction({action:"bed-remove",zoneId,expectedRevision:bed.revision},"Vider le bac ? Le sol, les ollas, la couverture et les organismes de ce bac ne seront pas récupérés.","Bac vidé.")}>Vider le bac</button>{(offer?.command.action==="bed-remove"||!colonies&&offer?.command.action==="bed-fauna")&&confirm}</details>}
</>;
 }
 function renderMulch(chooseAction:typeof choose,confirm:ReactNode,inside=false){
  if(!zone||!living||!view||!bed)return null;
  return <>
    <KqBedMulchPanel embedded key={zoneId} topUpConfirmation={offer?.command.action==="bed-mulch-topup"?confirm:null} bed={bed} living={living} zoneId={zoneId} running={zone.running} busy={disabled||busy||!!offer} cash={view.cashCents} choose={chooseAction} onPreview={setPreviewMulch} onSeeCutaway={inside?undefined:showCutaway} refresh={()=>void load({refreshDue:true})}/>
    {!living.mulchOptions&&<p>{coverLabel} · Aucun changement de paillage disponible ici.</p>}
    {offer&&["bed-mulch","bed-mulch-mix","bed-mulch-store","bed-mulch-remove"].includes(offer.command.action)&&confirm}
</>;
 }
 function renderCompanions(chooseAction:typeof choose,confirm:ReactNode,tools?:KqCutawayTools){
  if(!living?.companionOptions||!bed||!view)return null;
  return <KqBedCompanions key={zoneId} bed={bed} zoneId={zoneId} options={living.companionOptions}
     cash={view.cashCents} disabled={disabled||busy||!!offer} choose={chooseAction} placementTools={tools}
     pendingId={offer&&"companionId" in offer.command?offer.command.companionId:undefined}
     confirmation={offer?.command.action.startsWith("bed-companion-")?confirm:null}
     onObserve={tools?undefined:()=>cutawayEntry.current?.querySelector<HTMLButtonElement>("[data-bed-ecosystem-open]")?.click()}/>;
 }
 if(compactSowing&&view&&!error&&(sowingStatus==="ready"||sowingStatus==="legacy")&&!zone?.running){
  return <p role="status" data-sowing-soil={sowingStatus}>{bed?`Bac prêt · ${litres(bed.volumeMl)} en place · réserve ${bed.reserve}/4.`:"Support historique · préparation inchangée."}</p>;
 }
 return <section className={`${styles.card} ${mixStyles.bed}`} aria-label={zone?.name?`Mon bac · ${zone.name}`:"Mon bac"} data-living-bed={zoneId}
  onKeyDown={event=>{if(offer&&event.key==="Escape"){event.preventDefault();event.stopPropagation();if(!busy)cancelOffer();}}}>
  {!view&&!error&&<KqGameLoading>Lecture du bac…</KqGameLoading>}
  {error&&!offer&&<p role="alert">{error}</p>}
  {view&&!living&&<p>Le parcours du bac n’est pas disponible sur cette version.</p>}
  {view&&living&&zone&&!bed&&item&&<>
   <h4 className={mixStyles.prepTitle}>Préparer le sol · {zone.area} m² · {litres(volume)}</h4>
   {pot?.nextModel||zone.lotId?<p>Libère d’abord le pot ou le mélange réservé.</p>:null}
   <div className={mixStyles.startBed} data-bed-shop>
   {capacity&&composition&&<details data-bed-mix-form onToggle={event=>{
    if(!event.currentTarget.open&&offer&&(offer.reprice||offer.command.action==="bed-mix"))event.currentTarget.open=true;
   }}><summary data-bed-compose-now data-sylvain-target="prepare-bed-options">
    {composition.componentsMl>0?"Reprendre mon mélange":"Composer mon mélange"}
   </summary>
   <p>Règle les ajouts puis demande le devis. Tu pourras acheter ici ce qui manque, sans perdre tes doses.</p>
    <KqBedLiveCutaway capacity={capacity} area={zone.area} dosage={dosage} pour={pour}/>
    <fieldset disabled={unavailable||!!offer} className={mixStyles.fields}>
    <legend>Dosages de jeu par m²</legend>
    {fields.map(([key,label,unit])=>{
     const max=composition.maxNow[key],uid=`mix-${zoneId}-${key}`;
     const invalid=!Number.isSafeInteger(dosage[key])||dosage[key]<0||dosage[key]>max;
     return <div key={key} className={mixStyles.ingredient}>
      <div className={mixStyles.sliderHeading}><label htmlFor={uid}>{label}</label>
       <output htmlFor={uid}>{dosage[key].toLocaleString("fr-FR")} {unit}</output>
      </div>
      <input id={uid} className={mixStyles.mixSlider} aria-describedby={`${uid}-limit`} aria-invalid={invalid}
       aria-valuetext={`${dosage[key].toLocaleString("fr-FR")} ${unit}`} type="range"
       min={0} max={max} step={1} value={dosage[key]} disabled={max===0}
       onChange={event=>{
        const value=Number(event.currentTarget.value),next={...dosage,[key]:value};
        changeDraft(next);
        setPour(value>dosage[key]&&getKqBedMixVolume(next,capacity).valid?{key,id:++pourId.current}:null);
       }}/>
      <div className={mixStyles.sliderScale}><span aria-hidden="true">0</span>
       <small id={`${uid}-limit`}>Max. disponible : {max.toLocaleString("fr-FR")} {unit}</small></div>
     </div>;
    })}
    </fieldset>
    <div className={mixStyles.capacity}>
     <p><strong>Capacité : {litres(volume)} au total</strong>{zone.area>1&&` · ${litres(capacity.capacityMlPerM2)}/m²`}</p>
     <p role="status" aria-atomic="true">{litres(Math.max(0,composition.baseMl)*zone.area)} de terreau + {litres(composition.componentsMl*zone.area)} d’autres composants</p>
     <meter aria-label="Volume des autres composants" min={0} max={capacity.capacityMlPerM2}
      value={Math.min(capacity.capacityMlPerM2,composition.componentsMl)}/>
     <small>Encore {litres(Math.max(0,composition.baseMl-capacity.minBaseMlPerM2)*zone.area)} à répartir entre les ajouts · terreau min. {litres(capacity.minBaseMlPerM2)}/m².</small>
    </div>
    <details><summary>À quoi sert chaque ajout ?</summary>
     <ul>{fields.map(([key,label,,help])=><li key={key}><strong>{label} :</strong> {help}</li>)}</ul>
     {dosage.biochar>0&&<p>Biochar : {litres(dosage.biochar*capacity.biocharMlPerGram*zone.area)} dans le bac (barème du jeu). Le stock reste en grammes.</p>}
    </details>
    {!composition.valid&&<p className={mixStyles.issue} role="status">{composition.baseMl<capacity.minBaseMlPerM2?"Réduis les ajouts pour laisser assez de place au terreau.":"Corrige les doses hors limites avant de comparer."}</p>}
    <button type="button" data-bed-mix-quote data-sylvain-target={!mixQuote?"prepare-bed-quote":undefined} className={board.control} data-primary disabled={unavailable||!!offer||!composition.valid}
     onClick={()=>void load({cmd:{action:"bed-mix-quote",zoneId,expectedArea:zone.area,dosage}})}>Comparer et chiffrer</button>
    <KqBedMixComparison reference={reference} current={mixQuote} busy={unavailable||!!offer}
     onPin={()=>{if(mixQuote)setReference(mixQuote);}}
     onRestore={()=>{
      if(!reference||reference.zoneId!==zoneId||reference.area!==zone.area)return;
      setPour(null);changeDraft({...reference.dosage});setOffer(null);
      void load({cmd:{action:"bed-mix-quote",zoneId,expectedArea:zone.area,dosage:reference.dosage}});
     }}
     onClear={()=>setReference(null)}/>
    {mixQuote&&<section ref={quotePanel} tabIndex={-1} aria-label="Devis de remplissage" className={`${styles.card} ${mixStyles.quote}`}>
     {notice&&<p role="status">{notice}</p>}
     {estimate?<div data-bed-total>
      <div className={mixStyles.checkout}>
       <div><small>Total estimé · {litres(mixQuote.volumeMl)}</small><strong>{formatKqCash(estimate.totalCents)}</strong></div>
       <div><small>1 · {kitLabel}</small><strong>{formatKqCash(estimate.kitCents)}</strong></div>
       <div><small>2 · Remplissage</small><strong>{formatKqCash(estimate.fillCents)}</strong></div>
      </div>
      {shortfall>0?<p className={mixStyles.issue} role="status">Il manque {formatKqCash(shortfall)} pour terminer. Trésorerie : {formatKqCash(view.cashCents)}.</p>
       :<small>Après remplissage : {formatKqCash(view.cashCents-estimate.totalCents)} en trésorerie.</small>}
      {shortfall>0&&cost<=view.cashCents&&!pot?.nextModel&&!zone.lotId&&<button type="button" className={board.control}
       data-bed-show-plain data-primary disabled={unavailable||!!offer} onClick={()=>{
        const target=quickFill.current;
        if(!target)return;
        target.open=true;
        target.querySelector("summary")?.focus({preventScroll:true});
        target.scrollIntoView({block:"start"});
       }}>Voir le terreau seul · {formatKqCash(cost)}</button>}
     </div>:<div className={mixStyles.checkout}>
      <div><small>À payer maintenant</small><strong>{mixQuote.available?formatKqCash(mixQuote.costCents):"Devis incomplet"}</strong>
       {!mixQuote.available&&<small>Prix ou quantité à vérifier. Actualise le bac ou adapte le mélange au stock.</small>}</div>
      {!showBoth&&mixQuote.available&&<div><small>Valeur utilisée</small><KqBedConsumedValue quote={mixQuote}/></div>}
     </div>}
     {mixQuote.available&&mixQuote.costCents>view.cashCents&&<p role="status">Trésorerie insuffisante.</p>}
     {mixQuote.available&&<div className={mixStyles.compareActions}>
      <button type="button" className={board.control} data-primary data-sylvain-target="prepare-bed-fill" disabled={unavailable||!!offer||!mixQuote.available||mixQuote.costCents>view.cashCents||!!pot?.nextModel||!!zone.lotId}
       onClick={()=>choose({action:"bed-mix",zoneId,expectedArea:zone.area,dosage:mixQuote.dosage,quoteKey:mixQuote.quoteKey},`Préparer le bac de ${zone.name} : ${litres(mixQuote.volumeMl)} de mélange pour ${formatKqCash(mixQuote.costCents)} de jeu ?`,"Mélange préparé dans le bac. Il reste en place après la récolte.")}>{showBoth?"Remplir avec B":mixQuote.costCents>0&&mixQuote.available?"Acheter et remplir le bac":"Remplir le bac"}</button>
      {mixQuote.available&&!reference&&<button type="button" className={board.control} disabled={unavailable||!!offer} onClick={()=>setReference(mixQuote)}>Garder comme référence A</button>}
     </div>}
     {offer?.command.action==="bed-mix"&&confirmation}
     {(missingKit.length>0||mixQuote.rows.some(row=>row.packs>0))&&<section aria-label="Point boutique du mélange" className={mixStyles.stockRecovery} data-bed-mix-shop>
      {estimate&&<><p>Après les kits, vérifie le nouveau devis avant de remplir. Le surplus reste en stock.</p>
       {estimate.kitCents>view.cashCents&&<p role="status">Trésorerie insuffisante même pour les kits.</p>}
       {estimate.kitCents<=view.cashCents&&(shortfall>0?<details data-bed-reserve-only onToggle={event=>{
        if(!event.currentTarget.open&&offer?.reprice)event.currentTarget.open=true;
       }}>
        <summary>Pour la réserve uniquement · {kitLabel}</summary>
        <p>Les kits ne rempliront pas le bac. Après cet achat, il restera {formatKqCash(view.cashCents-estimate.kitCents)}.</p>
        {kitPurchase}
       </details>:kitPurchase)}
       {offer?.command.action==="buy-seed-kit"&&offer.reprice&&confirmation}
      </>}
      <strong>Point boutique · Ce qu’il manque</strong>
      <ul>{mixQuote.rows.filter(row=>row.required>row.onHand).map(row=><li key={row.code}>{ingredientLabels[row.code]??row.code} : {row.unit==="g"?`${row.required-row.onHand} g`:litres(row.required-row.onHand)}{packsFor(row)>0?` · ${packsFor(row)} ${packsFor(row)===1?"sac":"sacs"}${estimate?" après kits":""}`:" · en kit"}</li>)}</ul>
      {mixQuote.rows.some(row=>row.packs>0)&&<p>Les sacs tarifés sont achetés automatiquement à la confirmation du remplissage. Aucun détour en boutique.</p>}
     </section>}
     {(!mixQuote.available&&missingKit.length>0)&&<div className={mixStyles.stockRecovery}>
      <p>Tu peux garder tes autres ajouts. La part manquante sera remplacée par du terreau dans le nouveau devis.</p>
      <button type="button" className={board.control} data-primary disabled={unavailable||!!offer} data-bed-fit-stock
       onClick={()=>{
        const adjusted={...mixQuote.dosage};
        for(const row of missingKit){
         const key=row.code==="KIT-STRUCTURE"?"structure":row.code==="KIT-COMPOST"?"compost":null;
         if(key)adjusted[key]=Math.max(0,Math.floor(row.onHand/(1000*mixQuote.area)));
        }
        setPour(null);changeDraft(adjusted);void load({cmd:{action:"bed-mix-quote",zoneId,expectedArea:zone.area,dosage:adjusted}});
       }}>Adapter au stock et recalculer</button>
     </div>}
     {!showBoth&&<KqBedMixResults profile={mixQuote.profile}/>}
     <details><summary>Détail du devis et du stock</summary>{estimate&&<p>Valeur utilisée : <KqBedConsumedValue quote={mixQuote}/></p>}<p>La valeur utilisée estime le prix des quantités réellement versées, stock compris, au tarif des sacs. Ce n’est ni le montant débité, ni le prix historique. Les ingrédients sans tarif propre restent non chiffrés.</p><ul>{mixQuote.rows.map(row=><li key={row.code}>{ingredientLabels[row.code]} : {row.unit==="g"?`${row.required} g`:litres(row.required)} à utiliser.
       {packsFor(row)>0?` ${packsFor(row)} sac(s) à acheter${estimate?" après kits":""}.`:row.onHand<row.required?" À prendre dans les kits.":" Pris dans ton stock."}</li>)}</ul></details>
     {!showBoth&&<KqBedWaterDetails profile={mixQuote.profile}/>}
    </section>}
   </details>}
   <details ref={quickFill} className={mixStyles.quickFill} data-bed-quick-fill onToggle={event=>{if(!event.currentTarget.open&&offer?.command.action==="bed-fill")event.currentTarget.open=true;}}>
    <summary>Terreau seul{packs>0?` · ${formatKqCash(cost)}`:""}</summary>
    <p>{packs>0?`${litres(stock)} en stock · ${packs} ${packs===1?"sac inclus":"sacs inclus"} dans le prix.`:"Tu as assez de terreau, sans achat."}</p>
    <button type="button" className={board.control} data-sylvain-target="prepare-bed-fill" disabled={unavailable||!!pot?.nextModel||!!zone.lotId||cost>view.cashCents||!!offer}
     onClick={()=>choose({action:"bed-fill",zoneId,expectedArea:zone.area,expectedCents:cost},`Remplir le bac de ${zone.name} avec ${litres(volume)} de terreau${packs>0?` (achat inclus : ${formatKqCash(cost)})`:" (aucun achat)"} ?`,"Bac rempli. Tu peux choisir un paillage ou préparer le semis.")}>
     {packs>0?`Acheter le terreau et remplir · ${formatKqCash(cost)}`:"Remplir avec du terreau seul"}</button>
    {offer?.command.action==="bed-fill"&&confirmation}
    {cost>view.cashCents&&<p>Ta trésorerie ne couvre pas le remplissage.</p>}
   </details>
     <details className={mixStyles.shelfDetails} data-bed-ingredients onToggle={event=>{if(!event.currentTarget.open&&offer&&!offer.reprice&&["buy","buy-seed-kit"].includes(offer.command.action))event.currentTarget.open=true;}}>
      <summary><Package size={18} aria-hidden="true"/> Point boutique · Stocks et achats</summary>
      <ul className={mixStyles.shopEntries}>
       {shelfCodes.flatMap(code=>{
        const product=view.rules.ingredients[code];if(!product)return [];
        const pack=formatKqMediumIngredientQuantity(getKqMediumPackQuantity(product),product);
        const price=formatKqCash(product.priceCents),onHand=formatKqMediumIngredientQuantity(view.inventory[code]??0,product);
        return [<li key={code}><div><strong>{ingredientLabels[code]}</strong><small>{shelfNotes[code]} · {onHand} en stock</small></div>
         <button type="button" className={board.control} data-bed-buy-ingredient={code}
          aria-label={`Acheter ${ingredientLabels[code]}, ${pack}, ${price}`}
          disabled={unavailable||!!offer||view.cashCents<product.priceCents}
          onClick={()=>choose({action:"buy",code,expectedCents:product.priceCents},`Acheter ${pack} : ${ingredientLabels[code]} pour ${price} de jeu ? Le bac ne sera pas rempli.`,`${ingredientLabels[code]} ajouté au stock.`)}>
          {view.cashCents<product.priceCents?"Budget insuffisant":pack} · {price}
         </button></li>];
       })}
       {kit&&<li data-bed-seed-kit><div><strong>{kit.name}</strong>
        <small>Perlite / vermiculite : {litres(view.inventory["KIT-STRUCTURE"]??0)} en stock · lombricompost : {litres(view.inventory["KIT-COMPOST"]??0)} en stock.</small></div>
        <button type="button" className={board.control} data-bed-buy-shelf-kit
         disabled={unavailable||!!offer||view.cashCents<kit.priceCents}
         onClick={()=>choose({action:"buy-seed-kit",expectedCents:kit.priceCents},`Acheter 1 kit pour ${formatKqCash(kit.priceCents)} de jeu ? Contient notamment ${litres(kit.contents["KIT-STRUCTURE"]??0)} de perlite / vermiculite et ${litres(kit.contents["KIT-COMPOST"]??0)} de lombricompost.`,"Kit ajouté à la réserve.")}>
         {view.cashCents<kit.priceCents?"Budget insuffisant":"1 kit"} · {formatKqCash(kit.priceCents)}
        </button></li>}
      </ul>
      {offer&&!offer.reprice&&["buy","buy-seed-kit"].includes(offer.command.action)&&confirmation}
     </details>

   </div>
   <small data-bed-life-preview>La terre reste entre les cultures. Une fois le bac rempli, tu peux y introduire les vers directement ou choisir un paillage.</small>
   <KqContextCourse disabled={busy||!!offer} article={KQ_SUBSTRATE_COURSE} sources={KQ_SUBSTRATE_SOURCES}
    opening="Comprendre le mélange" returnLabel="Reprendre mon mélange"
    cues={[{label:"Capacité de ce bac",value:litres(volume)}]}/>

  </>}
  {zone&&living&&bed&&readiness&&<>
   {notice&&<p role="status">{notice}</p>}
   <div ref={cutawayEntry} className={mixStyles.aquariumEntry} data-bed-aquarium-entry>
    <div className={mixStyles.bedQuick} role="group" aria-label="Actions de la zone">
     <button type="button" data-bed-quick="shop" disabled={disabled||busy||!!offer} aria-haspopup="dialog" onClick={()=>setRequestedPanel("shop")}>Aménager</button>
     {renderCare&&zone.running&&<button type="button" data-bed-quick="health" disabled={disabled||busy||!!offer} aria-haspopup="dialog" onClick={()=>setRequestedPanel("health")}>Soins</button>}
     {pbiRunId&&zone.running&&<button type="button" data-bed-quick="release" disabled={disabled||busy||!!offer} aria-haspopup="dialog" onClick={()=>setRequestedPanel("release")}>Auxiliaires</button>}
    </div>
    <KqBedEcosystem onCutawayExit={onCutawayExit} renderCare={renderCare} pbiRegister={preparations} key={zoneId} olla={view.zoneOllas?.[zoneId]?.installed}
     plantRunId={zone.running&&cultureCycle&&!cultureCycle.migratedAt&&!cultureCycle.legacyStartedAt&&!cultureCycle.harvestedAt?pbiRunId:undefined} canVacateFauna={living.canVacateFauna} relocationWorkAvailable={(living.mulchWorkMinutes??0)>=30}
     onWithdrawPbi={living.pbiWithdrawal&&zone.running?(releaseKey,label,day,total)=>{
      choose({action:"bed-pbi-withdraw",zoneId,expectedRevision:bed.revision,releaseKey},
       `Retirer ${label}${total===undefined?"":` (${total} en vie)`}, lâcher de J${day} ? 30 min de travail, 0 €. La dose n’est pas récupérée.`,
       "Groupe retiré de la coupe.",undefined,true);
     }:undefined}
     onRelocateIndividual={living.individualFaunaRelocation&&!bed.careDue?(kind,individualId,last)=>{
      setFaunaFocus(kind==="springtails"||kind==="woodlice"?kind:"worms");
      const label={epigeic:"le ver épigé",endogeic:"le ver endogé",anecic:"le ver anécique",springtails:"le collembole",woodlice:"le cloporte"}[kind];
      choose({action:"bed-fauna-relocate-one",zoneId,expectedRevision:bed.revision,kind,individualId},
       `Déplacer ${label} nº ${individualId} hors du bac ? 30 min de travail, 0 €. ${last?"C’est le dernier de cette famille. Les galeries restent.":"Les autres habitants et les galeries restent."}`,
       last?"Famille déplacée. Tu peux la réintroduire dans Habitants.":`Habitant nº ${individualId} déplacé.`,undefined,true);
     }:undefined} requestedPanel={requestedPanel} onPanelOpened={panelOpened} onNutrition={onOpenNutrition} pbiRunId={pbiRunId} pbiPrevention={pbiRunId&&zone.running&&preparations?<KqBedPbiPrevention register={preparations} runId={pbiRunId} zoneId={zoneId} disabled={disabled||busy||!!offer}/>:undefined} zoneId={zoneId} bed={bed} previewMulch={!bed.covered&&!bed.mulch?previewMulch:null} animatePreview={dashboard==="mulch"} running={zone.running} stage={cultureStage} cycle={liveCycle} serverNow={liveClock} observedAt={recordedCycle?liveClock:observedAt} onRefresh={refreshObservation}
     actionLocked={!!offer?.inCutaway} onCancelAction={()=>{if(!busy&&offer?.inCutaway)cancelOffer();}}
     actionNotice={error&&!offer?error:notice} renderActions={(panel,tools)=>{
      const action=chooseInside(tools),confirm=offer?.inCutaway?offerCard:null;
      if(panel==="shop"||panel==="olla")return confirm??<KqZoneShop detail={panel==="olla"} zoneId={zoneId} view={view} tools={tools} order={(cmd,label,result)=>{
       if(cmd.action!=="bed-olla-refill")return action(cmd,label,result);
       void load({cmd}).then(ok=>{if(ok)setNotice(result);});
      }} disabled={disabled||busy||!!offer}/>;
      if(panel==="water")return confirm??<KqBedWaterPanel bed={bed} zoneId={zoneId} view={view} need={liquidNeed}
       disabled={disabled||busy||!!offer} running={zone.running}
       rest={habitat?.restWaterMinutes==null||habitat.water==null?<p>Aucun arrosage disponible sur ce relevé.</p>:renderRestWater(action,null)}
       onWater={tools.manual} onLiquid={tools.liquid} onOllas={()=>tools.open("olla")}
       onFill={()=>{setNotice("");void load({cmd:{action:"bed-olla-refill",zoneId,expectedRevision:bed.revision}});}}/>;
      return panel==="life"?<>
       {careInsideCutaway&&legacyRelocate&&<button type="button" disabled={disabled||busy||!!offer} data-bed-relocate
         onClick={()=>action({action:"bed-relocate-fauna",zoneId,expectedRevision:bed.revision},`Réduire l’excédent dans « ${zone.name} » ? 30 min de travail, 0 €. Les individus suivis restent en place.`,"Excédent réduit. Les individus suivis restent dans le bac.")}>{living.individualFaunaRelocation?"Équilibrer l’indice · 30 min":"Réduire l’excédent · 30 min"}</button>}
       {(offer?.command.action==="bed-relocate-fauna"||offer?.command.action==="bed-fauna-remove-excess"||offer?.command.action==="bed-fauna-relocate-one"||offer?.command.action==="bed-pbi-withdraw")&&confirm}
       {renderLife(action,confirm,true,tools.lifeShortcuts)}
      </>:panel==="mulch"?renderMulch(action,confirm,true):
       panel==="reserve"?renderReserve(action,confirm,true,tools):panel==="mix"?renderMix(action,confirm):renderCompanions(action,confirm,tools);
     }} nutritionAttention={nutritionAttention?.label} lowWater={showWater} companionActions={!!living.companionOptions} observationOwner={account.current??undefined} disabled={disabled||!!offer} onWater={onOpenWater?()=>onOpenWater("cutaway"):undefined} onResume={onResumeCutaway} onHealth={onOpenHealth} onPanel={panel=>{setDashboard(panel);requestAnimationFrame(()=>document.getElementById(dashboardId+"-"+panel)?.scrollIntoView({block:"start"}));}}/>
   </div>
   <KqBedDashboard water={habitat?.water} air={habitat?.airIndex} waterAlert={habitat?.active&&habitat.dryNow}
    airAlert={habitat?.active&&habitat.airNow} lifeAlert={lifeAlerts.length>0} nutritionAlert={!!nutritionAttention||readiness.available===0}
    colonies={colonies} readings={dialReadings} resources={bed.resources} reserveLabel={`Réserve ${readiness.available}/4${readiness.pending?" · Apport en cours":""}`} heading={<h4 ref={lifeHeading} tabIndex={-1} data-bed-life-title className="sr-only">Tableau du bac</h4>}
    controls={{
     water:(renderCare&&zone.running||!zone.running&&habitat?.restWaterMinutes!=null||view.zoneOllas?.[zoneId]||view.olla?.zones.some(z=>z.id===zoneId))?{onClick:()=>setRequestedPanel("water"),disabled:disabled||busy||!!offer,dialog:true}:undefined,
     air:{onClick:()=>setRequestedPanel("air"),disabled:disabled||busy||!!offer,dialog:true},
     life:{onClick:()=>toggleDashboard("life"),disabled:!!offer||careInsideCutaway&&disabled,
      expanded:careInsideCutaway?undefined:dashboard==="life",controls:careInsideCutaway?undefined:dashboardId+"-life",dialog:careInsideCutaway},
     reserve:{onClick:()=>toggleDashboard("reserve"),disabled:!!offer||careInsideCutaway&&disabled,
      expanded:careInsideCutaway?undefined:dashboard==="reserve",controls:careInsideCutaway?undefined:dashboardId+"-reserve",dialog:careInsideCutaway}
    }}>
    <div className={mixStyles.dashboardLinks}>
     <button type="button" data-bed-panel="mulch" data-bed-open-mulch
      aria-expanded={careInsideCutaway?undefined:dashboard==="mulch"} aria-controls={careInsideCutaway?undefined:dashboardId+"-mulch"} aria-haspopup={careInsideCutaway?"dialog":undefined}
      disabled={!!offer||careInsideCutaway&&disabled} onClick={()=>toggleDashboard("mulch")}>Paillage</button>
     <button type="button" data-bed-panel="mix"
      aria-expanded={careInsideCutaway?undefined:dashboard==="mix"} aria-controls={careInsideCutaway?undefined:dashboardId+"-mix"} aria-haspopup={careInsideCutaway?"dialog":undefined}
      disabled={!!offer||careInsideCutaway&&disabled} onClick={()=>toggleDashboard("mix")}>Mélange</button>
     {living.companionOptions&&<button type="button" data-bed-panel="companions"
      aria-expanded={careInsideCutaway?undefined:dashboard==="companions"} aria-controls={careInsideCutaway?undefined:dashboardId+"-companions"} aria-haspopup={careInsideCutaway?"dialog":undefined}
      disabled={!!offer||careInsideCutaway&&disabled} onClick={()=>toggleDashboard("companions")}>Plantes compagnes</button>}
    </div>
   </KqBedDashboard>
   {(dashboardAlerts.length>0||nutritionAttention)&&<div className={mixStyles.dashboardAlerts} data-bed-alert-strip>
    {dashboardAlerts.length>0&&<span className={mixStyles.dashboardAlertText} aria-live="polite">{dashboardAlerts.join(" · ")}</span>}
    {nutritionAttention&&<button type="button" data-bed-nutrition-attention onClick={()=>toggleDashboard("reserve")} disabled={disabled||busy||!!offer}>{nutritionAttention.label}</button>}
    {legacyRelocate&&!careInsideCutaway&&<button type="button" disabled={disabled||busy||!!offer} data-bed-relocate
     onClick={()=>choose({action:"bed-relocate-fauna",zoneId,expectedRevision:bed.revision},`Réduire l’excédent dans « ${zone.name} » ? 30 min de travail, 0 €. L’indice revient à la capacité du bac ; les individus suivis restent en place.`,"Excédent réduit. Les individus suivis restent dans le bac.")}>{living.individualFaunaRelocation?"Équilibrer l’indice · 30 min":"Réduire l’excédent · 30 min"}</button>}
    {careInsideCutaway&&canRelocate&&!showWater&&<button type="button" disabled={disabled||busy||!!offer} onClick={()=>setRequestedPanel("life")}>Voir les habitants</button>}
    {showWater&&!careInsideCutaway&&<button type="button" disabled={disabled||busy||!!offer} data-bed-open-water onClick={()=>onOpenWater?.()}>Voir l’arrosage</button>}
   </div>}
   {!careInsideCutaway&&(offer?.command.action==="bed-relocate-fauna"||offer?.command.action==="bed-fauna-remove-excess")&&confirmation}
   {!careInsideCutaway&&<>{living.companionOptions&&<div id={dashboardId+"-companions"} hidden={dashboard!=="companions"} className={mixStyles.dashboardDetail}>
    {renderCompanions(choose,offer?.inCutaway?null:offerCard)}
   </div>}
   {onContinue&&sowingStatus==="ready"&&!zone.running&&<button type="button" className={board.control} data-primary disabled={disabled||busy||!!offer} data-sylvain-target="prepare-bed-sow" onClick={onContinue}>Préparer le semis</button>}
   <div id={dashboardId+"-life"} hidden={dashboard!=="life"} className={mixStyles.dashboardDetail} aria-label="Populations et état du sol">
    {renderLife(choose,confirmation)}
   </div>
   <div id={dashboardId+"-reserve"} hidden={dashboard!=="reserve"} className={mixStyles.dashboardDetail} aria-label="Réserve et actions de culture">
    {renderReserve(choose,confirmation)}
   </div>
   <div id={dashboardId+"-mix"} hidden={dashboard!=="mix"} className={mixStyles.dashboardDetail} aria-label="Composition et options du bac">
    {renderMix(choose,confirmation)}
   </div>
   <div id={dashboardId+"-mulch"} hidden={dashboard!=="mulch"} className={mixStyles.dashboardDetail} aria-label="Paillage du bac">
    {renderMulch(choose,confirmation)}
   </div>
   </>}
  </>}
  {!bed&&notice&&!mixQuote&&<p role="status">{notice}</p>}
  {error&&<button type="button" className={board.control} disabled={busy} onClick={()=>{setOffer(null);void load({refreshDue:true});}}>Actualiser le bac</button>}
  {onLegacy&&!bed&&zone&&(pot?.nextModel||pot?.runningModel||zone.lotId)&&<button type="button" className={board.control} disabled={disabled||busy} onClick={onLegacy}>Voir les réservations existantes</button>}
 </section>;
}

