"use client";
import {getKqMycorrhizaStatus} from "@/lib/kq-mycorrhiza-presentation";
import {getKqDialSoilStock} from "@/lib/kq-bed-nutrient-dial";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {getKqNutritionForecast,hasKqFinalNutritionReading} from "@/lib/kq-bed-nutrition-forecast";
import {KqBedNutritionForecast} from "./KqBedNutritionForecast";
import {kqLiquidAdvice} from "@/lib/kq-bed-liquid-advice";

import {useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {ArrowLeft} from "lucide-react";
import Image from "next/image";
import type {KqMediumCommand,KqLivingBed,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import type {KqWarehouseCareNeed,KqWarehouseNutritionCode} from "@/lib/kanab-quest-warehouse-care";
import type {KqRootDiagnosis} from "@/lib/kq-bed-root-diagnosis";
import type {KqDialReadings} from "@/lib/kq-bed-nutrient-dial";
import {KQ_MULCH_LABELS} from "@/lib/kq-bed-mulch";
import {KqBedNutritionLedger,mycorrhizaLabels} from "./KqBedNutritionLedger";
import {getKqTopdressChoices,getKqTopdressSurface,recommendKqTopdress} from "@/lib/kq-bed-topdress-choice";
import {KqBedTopdressPanel} from "./KqBedTopdressPanel";
import {KqWarehouseInputPurchase} from "./KqWarehouseInputCatalog";
import {KqBedResourceReading} from "./KqBedResourceReading";
import {KqBedRootDiagnosis} from "./KqBedRootDiagnosis";
import type {useWarehousePreparations} from "./useWarehousePreparations";
import mulchStyles from "./KqBedMulchPanel.module.css";
import css from "./KqBedNutritionPanel.module.css";

export type KqNutritionLinks={
 air:()=>void; route?:()=>void; examine?:()=>void; liquid?:(code?:KqWarehouseNutritionCode)=>void;
};
type Register=ReturnType<typeof useWarehousePreparations>;
type Props={
 need?:KqWarehouseCareNeed;lastNutritionAt?:string|null;cycle?:KqCultureCycle;serverNow?:number;
 bed:KqLivingBed; living:NonNullable<KqMediumSnapshot["livingSoil"]>; zoneId:string; cash:number;
 running:boolean; stage?:string; readings:KqDialReadings; rootDiagnosis?:KqRootDiagnosis|null;
 links:KqNutritionLinks; openMulch:()=>void; preparations?:Register; blocked:boolean;
 choose:(command:KqMediumCommand,label:string,result:string)=>void;
 confirmation:ReactNode; reserveActions:ReactNode; savedReserve:boolean;
};
const titles={surface:"Apport en surface",compost:"Lombricompost",myco:"Endomycorhize",report:"Besoins",roots:"Racines",stocks:"Sol"};
type Page="menu"|keyof typeof titles;
const compost="CARE-TERRALBA-LC1", inoculant="CARE-TERRALBA-RI1";


function stock(register:Register|undefined,code:string){
 if(register?.error)return "Stock à vérifier";
 const item=register?.state?.items.find(i=>i.code===code);
 if(item?.kind!=="consumable")return register?.state?"Indisponible":"Stock à vérifier";
 if(!item.availableQuantity&&item.deliveryAt)return "En livraison";
 if(!item.availableQuantity)return "Stock vide";
 return item.availableQuantity+" dose"+(item.availableQuantity>1?"s":"")+(item.deliveryAt?" · en route":"");
}

const artwork={
 surface:"apport-surface", mulch:"feuilles", liquid:"liquide",
 examine:"examen", compost:"lombricompost", myco:"mycorhizes",
} as const;

// These locally hosted, transparent WebPs are also used in the close-up.
function Sample({item}:{item:keyof typeof artwork}){
 return <Image className={css.sample} src={`/placard/inputs-v1/${artwork[item]}-v1.webp`}
  width={112} height={112} sizes="112px" alt="" draggable={false}/>;
}

export function KqBedNutritionPanel({need,lastNutritionAt,bed,living,zoneId,cash,running,stage,readings,rootDiagnosis,links,cycle,serverNow,
 openMulch,preparations,blocked,choose,confirmation,reserveActions,savedReserve}:Props){
 const [page,setPage]=useState<Page>("menu");
 const [mycoPurchaseOpen,setMycoPurchaseOpen]=useState(false);
 const panel=useRef<HTMLDivElement>(null);
 const previous=useRef<Page>("menu");
 const section=page==="menu"||page==="report"||page==="stocks"||page==="roots";
 const fungi=bed.mycorrhiza, litter=bed.companionLitter;
 const progress=bed.topdress?.layer.decomposedPercent;
 const habitat=bed.colonies?.habitat;
 const forecast=running?getKqNutritionForecast(bed,cycle,serverNow):null;
 const finished=running&&hasKqFinalNutritionReading(cycle);
 // The last stage may describe yesterday’s dry bed. A complete live
 // reading wins; partial or missing telemetry must not invent a recovery.
 const water=habitat?.waterExact??habitat?.water;
 const air=habitat?.airIndex;
 const accessKnown=!!habitat?.active&&water!=null&&air!=null&&Number.isFinite(water)&&Number.isFinite(air);
 const waterBlocked=need?.status==="care"||need?.status==="excess"||
  !!(habitat?.active&&(habitat.dryNow||habitat.airNow||air!=null&&air<30||water!=null&&(water<42||water>=90)))||
  !accessKnown&&Object.values(readings).some(r=>r?.status==="access-limited");
 const advice=kqLiquidAdvice(readings,{finished,waterBlocked,accessKnown,lastNutritionAt,
  pending:!!need?.pending||need?.nutritionStatus==="recent"||forecast?.state==="pending"});
 const gap=forecast?.state==="next"?forecast.gap:null;
 const liquidLabel=gap&&!waterBlocked&&!need?.pending&&need?.nutritionStatus==="due"
   ?gap.mg&&gap.n?"Prévoir N et Mg":gap.mg?"Prévoir du Mg":gap.n?"Prévoir de l’azote":"Stock N et Mg suffisant"
   :advice.label;
 const maySuggest=need?.nutritionStatus==="due"&&!!gap&&!!(advice.correction||advice.both);
 const waiting=progress!==undefined&&progress<100;
 const stockItem=preparations?.state?.items.find(i=>i.code===inoculant);
 const stockRI=stockItem?.availableQuantity;
 const soilStock=getKqDialSoilStock(readings,bed.resources);
 const cover=bed.mulch?KQ_MULCH_LABELS[bed.mulch.code]:bed.covered?"En place":"Sol nu";
 const showMyco=!!(living.mycorrhizaAvailable&&preparations);
 const mycoProgress=fungi&&fungi.state!=="ended"?<div data-bed-mycorrhiza-status={fungi.state}>
  <b>{mycorrhizaLabels[fungi.state]} · {fungi.progress}/8</b>
  <meter aria-label="Installation des mycorhizes" min={0} max={8} value={fungi.progress}/>
 </div>:null;
 const mycoStatus=getKqMycorrhizaStatus({eligible:bed.mycorrhizaCanInoculate, reason:bed.mycorrhizaReason,
  stock:stockRI,delivery:stockItem?.deliveryAt,blocked,busy:preparations?.busy,stockUnconfirmed:!!(preparations?.uncertain||preparations?.error),applied:!!mycoProgress});
 useLayoutEffect(()=>{
  const before=previous.current;
  previous.current=page;
  const root=panel.current;
  if(!root||page===before)return;
  const scroll=root.closest<HTMLElement>("[data-cutaway-action-panel]");
  if(scroll)scroll.scrollTop=0;
  if(root.parentElement)root.parentElement.scrollTop=0;
  const origin=before==="roots"||before==="stocks"?"report":before;
  const target=page==="menu"?'[data-nutrition-open="'+origin+'"]':section?'[data-nutrition-tab="'+page+'"]':"[data-nutrition-back]";
  root.querySelector<HTMLButtonElement>(target)?.focus({preventScroll:true});
 },[page,section]);

 return <div ref={panel} className={css.panel} data-nutrition-page={page} onKeyDown={event=>{
  if(event.key==="Escape"&&page!=="menu"&&!confirmation){event.preventDefault();event.stopPropagation();setPage("menu");}
 }}>
  {section?<nav className={css.tabs} data-kq-palette="choices" aria-label="Nutrition">
    <button type="button" disabled={!!confirmation} data-nutrition-back={page!=="menu"||undefined} aria-pressed={page==="menu"} onClick={()=>setPage("menu")}>Actions</button>
    {(["report","roots","stocks"] as const).map(key=>
      <button key={key} type="button" disabled={!!confirmation} data-nutrition-open={key==="report"?"report":undefined}
       data-nutrition-tab={key} aria-pressed={page===key} onClick={()=>setPage(key)}>{titles[key]}</button>
    )}
  </nav>:<div className={css.nav}>
    <button type="button" disabled={!!confirmation} data-nutrition-back onClick={()=>setPage("menu")} aria-label="Retour à Nutrition">
     <ArrowLeft size={17} aria-hidden="true"/>Retour
    </button>
    <strong>{page==="compost"&&!preparations?"Réserve du bac":titles[page]}</strong>
  </div>}
  <div className={css.content}>
  {page==="menu"&&soilStock&&<p data-bed-current-mineral-stock>
   {soilStock.projected?"Stock disponible":"Stock au dernier relevé"} · points de jeu<br/>
   N {soilStock.available.n} · P {soilStock.available.p} · K {soilStock.available.k} · Mg {soilStock.available.mg}
  </p>}
  {(page==="menu"||page==="report")&&<KqBedNutritionForecast forecast={forecast} readings={readings}
    report={page==="report"} blocked={waterBlocked} pending={!!need?.pending}/>}
  <KqBedNutritionLedger bed={bed} stage={stage} readings={readings} forecast={forecast}
   finished={finished} waterBlocked={waterBlocked} pending={!!need?.pending}
   mode={page==="menu"?"menu":page==="report"?"report":"action"} onHabitat={links.air}
   renderActions={(next,focus)=>{
    if(page==="surface")return <KqBedTopdressPanel bed={bed} living={living} zoneId={zoneId}
     cash={cash} blocked={blocked} choose={choose} next={next} focus={focus} gap={gap} daysToReading={finished?null:forecast?.days}/>;
    if(page!=="menu")return null;
    const offer=next==="surface"&&focus.mineral!=="mg"&&forecast?.state==="next"&&gap&&
     !waiting&&!bed.careDue&&living.topdressAvailable&&!blocked&&recommendKqTopdress(
      getKqTopdressChoices(living.mulchOptions,living.mulchStock,bed.area,cash,living.mulchWorkMinutes??0,bed.colonies?.mulchFast),
      focus.mineral,focus.missing,forecast.days,getKqTopdressSurface(habitat).slow);
    return <div className={css.grid} data-nutrition-grid>
     {(living.topdressAvailable||bed.topdress)&&<button type="button" data-nutrition-open="surface"
       aria-label={waiting?`Apport en cours · ${progress} % décomposé`:living.topdressAvailable&&!bed.careDue?bed.covered||bed.mulch?"Apport solide · ajouter sans retirer le paillage":"Apport solide · ajouter en surface":undefined}
       data-nutrition-next={!!offer||undefined} onClick={()=>setPage("surface")}>
       <Sample item="surface"/><span>{waiting?"En cours":living.topdressAvailable?"Apport solide":"Dernier apport"}
        <small>{waiting?progress+" % décomposé":bed.careDue?"Entretien requis":bed.covered||bed.mulch?"Paillage intact":"En surface"}</small></span>
     </button>}
     {living.mulchOptions&&<button type="button" data-bed-organic-mulch aria-label={`Gérer le paillage · ${cover}`} disabled={blocked} onClick={openMulch}>
      {bed.mulch&&bed.mulch.code!=="leaves"?
       <span aria-hidden="true" className={`${css.sample} ${mulchStyles.swatch}`} data-swatch={bed.mulch.code}/>:
       <Sample item="mulch"/>}
      <span>Paillage<small>{cover}</small></span>
     </button>}
     {links.liquid&&<button type="button" data-nutrition-liquid data-nutrition-next={next==="liquid"&&maySuggest||undefined} disabled={blocked}
       onClick={()=>links.liquid?.(next==="liquid"&&maySuggest?advice.correction:undefined)}>
      <Sample item="liquid"/><span>Apport liquide<small>{liquidLabel}</small></span>
     </button>}
     {links.examine&&<button type="button" data-cutaway-examine aria-label="Examiner la plante" data-sylvain-target="cutaway-examine" disabled={blocked}
       data-nutrition-next={next==="examine"||undefined} onClick={links.examine}>
       <Sample item="examine"/><span>Examiner<small>État de la plante</small></span>
     </button>}
     <button type="button" data-nutrition-open="compost" data-product="compost" onClick={()=>setPage("compost")}>
      <Sample item="compost"/>
      <span>{preparations?<>Lombri<wbr/>compost</>:"Réserve du bac"}
       <small>{bed.feedReadyAt?"Recharge en cours":bed.careDue?"Entretien requis":preparations?stock(preparations,compost):bed.reserve+"/4"}</small>
      </span>
     </button>
     {showMyco&&<button type="button" data-nutrition-open="myco" data-product="myco" onClick={()=>{setMycoPurchaseOpen(false);setPage("myco");}}>
      <Sample item="myco"/><span>Mycorhizes<small>{fungi&&fungi.state!=="ended"?mycorrhizaLabels[fungi.state]:stock(preparations,inoculant)}</small></span>
     </button>}
    </div>;
   }}/>
  {(page==="menu"||page==="report")&&links.route&&<button type="button" className={css.flow} disabled={!!confirmation} onClick={links.route}>Voir le trajet des nutriments</button>}
  {page==="roots"&&<div className={css.reading}>
   {rootDiagnosis?<KqBedRootDiagnosis reading={rootDiagnosis} compact/>:<p>Pas encore de relevé des racines.</p>}
   {!showMyco&&mycoProgress}
   {links.route&&<button type="button" onClick={links.route}>Voir le trajet des nutriments</button>}
  </div>}
  {page==="stocks"&&<div className={css.reading}>
   {bed.resources?<KqBedResourceReading bed={bed} panel="reserve" magnesium={running ? readings.mg : undefined} readings={running ? readings : undefined}/>:<p>Pas encore de bilan des stocks minéraux.</p>}
   {litter&&<p data-bed-litter-ledger>Litière · indices de jeu<br/>Fraîche {litter.fresh} · fragmentée {litter.fragments??"—"} · transformée {litter.processed}</p>}
   {savedReserve&&<p data-bed-reserve-saved>Le paillage a préservé 1 point de réserve à la dernière récolte.</p>}
  </div>}
  {page==="compost"&&<div className={css.product} data-bed-buy-compost>
   <div className={css.summary}><Sample item="compost"/><p>{bed.feedReadyAt?(bed.feedSource==="residues"?"Résidus":"Lombricompost")+" · +"+(bed.feedCredit??2)+" le "+
     new Date(bed.feedReadyAt).toLocaleString("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"})+" (Paris)"
     :running?"À appliquer entre deux cultures."
     :bed.careDue?"Remets le bac en état avant l’apport.":bed.reserve>2?"Réserve suffisante. Apport possible à 2/4 ou moins."
     :bed.area+" dose"+(bed.area>1?"s":"")+" pour ce bac · effet après décomposition."}</p></div>
   {reserveActions}
   {preparations&&<KqWarehouseInputPurchase register={preparations} code={compost} disabled={blocked} compact bedSheet/>}
  </div>}
  {page==="myco"&&preparations&&<div className={css.product} data-bed-inoculant>
   <div className={css.summary}><Sample item="myco"/>{mycoProgress??<p><strong>{stock(preparations,inoculant)}</strong><br/>Réserve de jeu</p>}</div>
   <div className={css.mycoStatus} data-myco-availability={mycoStatus.available?"ready":"blocked"} role="status">
    <strong>{mycoStatus.available?"Utilisation disponible":"Utilisation indisponible"}</strong>
    <p>{mycoStatus.message}</p>
   </div>
   <button type="button" data-bed-inoculate disabled={!mycoStatus.available}
    onClick={()=>choose({action:"bed-mycorrhiza-inoculate",zoneId,expectedRevision:bed.revision},
     "Appliquer 1 dose du stock aux racines de cette culture ? Aucun achat supplémentaire.",
     "Dose déposée. Installation à suivre dans le bac.")}>Utiliser 1 dose du stock</button>
   {typeof stockRI==="number"&&stockRI>0&&!preparations.error?<details className={css.mycoPurchase} open={mycoPurchaseOpen} onToggle={event=>setMycoPurchaseOpen(event.currentTarget.open)}>
    <summary>Commander une dose supplémentaire</summary>
    {mycoPurchaseOpen&&<KqWarehouseInputPurchase register={preparations} code={inoculant} disabled={blocked} compact bedSheet/>}
   </details>:<KqWarehouseInputPurchase register={preparations} code={inoculant} disabled={blocked} compact bedSheet/>}
  </div>}
  {confirmation}
  </div>
 </div>;
}
