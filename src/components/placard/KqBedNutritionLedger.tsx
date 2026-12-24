"use client";

import {useId,useState,type ReactNode} from "react";
import {ArrowDown,Check,Droplets,Leaf,Minus,Wind} from "lucide-react";
import {KqAllocationBar} from "./KqVisuals";
import {getKqBedNitrogenReading} from "@/lib/kq-bed-nitrogen-reading";
import {KQ_DIAL_MINERALS as nutrients,KQ_DIAL_STATUS,getKqDialAttention,getKqDialReadings,type KqDialReadings,type KqDialMineral} from "@/lib/kq-bed-nutrient-dial";
import {kqBedRootTransfer} from "./KqBedResourceReading";

import type {KqNutritionForecast} from "@/lib/kq-bed-nutrition-forecast";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import styles from "./KqBedHabitatPanel.module.css";

export type KqNutritionNext="surface"|"liquid"|"habitat"|"examine"|null;
export type KqNutritionFocus={mineral:KqDialMineral["id"];missing:number};

const indicator=(value:number|undefined,suffix:string)=>typeof value==="number"&&Number.isFinite(value)&&value>=0?`${value} ${suffix}`:"Non relevé";
export const mycorrhizaLabels={
 inoculated:"Dose déposée",establishing:"Le réseau prend",established:"Réseau installé",
 stalled:"Installation ralentie par le milieu",ended:"Culture terminée",
} as const;

export function KqBedNutritionLedger({bed,stage,readings={},renderActions,mode="report",onReport,onHabitat,forecast,finished,waterBlocked,pending}:{
 forecast?:KqNutritionForecast;finished?:boolean;waterBlocked?:boolean;pending?:boolean;
 bed:KqLivingBed;stage?:string;mode?:"menu"|"action"|"report";onReport?:()=>void;onHabitat?:()=>void;
 readings?:KqDialReadings;renderActions?:(next:KqNutritionNext,focus:KqNutritionFocus)=>ReactNode}){
 const attention=getKqDialAttention(readings);
 const nitrogenStage=readings.n;
 const nitrogen=getKqBedNitrogenReading(bed.nitrogen);
 const layer=bed.mulchNutrients?.returned;
 const restitution=bed.topdress?"restitué au sol":"restitué par le paillage";
 const fungi=bed.mycorrhiza;
 // The ledger shows one stage. Only match the cumulative transfer to the
 // current server observation, never to an older stage passed by the caller.
 const observation=bed.cultureObservation;
 const transfer=observation && readings.p && bed.resources?.projected &&
  getKqDialReadings(observation.cycle,true).p?.at===readings.p.at ? kqBedRootTransfer(bed,true) : undefined;
 const [selection,setSelected]=useState<KqDialMineral["id"]|null>(null);
 const readout=useId();
 const calculation=useId();
 const [expanded,setExpanded]=useState(false);
 const hasN=nitrogen&&(nitrogen.tracking||nitrogen.released>0);
 const gap=forecast?.state==="next"?forecast.gap:null;
 const predicted=nutrients.find(({id})=>gap?.[id])?.id;
 const selected=selection??attention?.first??predicted??"n";
 const reading=readings[selected];
 const status=reading?.status??"unknown";
 const shortage=status==="short"||status==="deficient";
 const soilTaken=selected==="n"?nitrogenStage?.surfaceTaken:undefined;
 const surfaceFocus=selected==="p"||selected==="k"||soilTaken!==undefined;
 const current=nutrients.find(item=>item.id===selected)!;
 const access=nitrogenStage?.access;
 const period=access?.period;
 const blocked=waterBlocked??(status==="access-limited");
 const done=finished||forecast?.state==="finished";
 const waiting=pending||forecast?.state==="pending";
 const missing=done||waiting||blocked?0:forecast?.state==="next"?gap?.[selected]??0:shortage&&reading?reading.demand-reading.taken:0;
 const next:KqNutritionNext=blocked?"habitat":done||waiting?null:
  missing>0?surfaceFocus?"surface":status==="deficient"?"liquid":null:status==="unknown"?"examine":null;
 const excluded=period?[period.dry&&period.dry+" au sec",period.wet&&period.wet+" en excès d’eau",
  period.lowAir&&period.lowAir+" avec trop peu d’air"].filter(Boolean).join(" · "):"";
 const cause=access?[access.water<42?"Manque d’eau":access.water>=90?"Excès d’eau":null,
  access.air<30?"Air insuffisant":null].filter(Boolean).join(" · "):"";
 const reason=status==="access-limited"?period
  ?"Accès limité à "+reading?.accessLimit+" sur "+reading?.demand+" points. "+(blocked?"Vérifie l’eau et l’air.":"Accès favorable maintenant.")
  :(cause||"Eau ou aération limitante")+" au dernier relevé."+(blocked?"":" Accès favorable maintenant.")
  :done||waiting?""
  :gap?gap[selected]>0
   ?selected==="mg"?"Le complément liquide fournit du Mg. Le TCO au magnésium traite un incident sans créditer le stock."
    :surfaceFocus?"Vérifie ce que le dépôt peut libérer avant le bilan.":"Vérifie les délais de distribution."
   :shortage?"Le stock actuel couvre déjà le prochain besoin estimé.":""
  :shortage?surfaceFocus?"Réserve accessible trop basse. Le dépôt agit en se décomposant.":"Vérifie la date du bilan avant tout apport."
  :"";
 const actions=renderActions?.(next,{mineral:selected,missing});
 if(mode==="action")return <>{actions}</>;
 const compact=mode==="menu";
 const fold=!compact&&!!reading&&!!renderActions;
 const allCovered=fold&&nutrients.every(({id})=>readings[id]?.status==="covered"||readings[id]?.status==="recovering");
 return <section aria-label="Nutrition des racines" data-bed-nutrition-ledger data-mode={mode} data-loic-nutrient-read={selection && reading ? selection : undefined} className={`${styles.galleries} ${styles.nutrition} ${styles.visualNutrition}`}>
  {allCovered&&<div data-all-covered><Check size={22} aria-hidden="true"/>4 besoins couverts au dernier bilan</div>}
  <div className={styles.mineralPicker} role="group" aria-label="Explorer les nutriments">
   {nutrients.map(item=>{
    const report=readings[item.id],state=report?.status??"unknown";
    return <button type="button" key={item.id} data-nutrient-select={item.id} data-sylvain-target={report ? "nutrition-read" : undefined} data-element={item.id} data-known={!!report} data-mineral-state={state}
      aria-label={`${item.name} · ${KQ_DIAL_STATUS[state]}`} aria-pressed={selected===item.id} aria-controls={readout}
      onClick={()=>setSelected(item.id)}>
      <b>{item.symbol}</b><span data-mineral-name>{item.name}</span>{state==="covered"||state==="recovering"?<Check aria-hidden="true"/>:state==="access-limited"?<Droplets aria-hidden="true"/>:report?<ArrowDown aria-hidden="true"/>:<Minus aria-hidden="true"/>}
    </button>;
   })}
   {compact&&onReport&&<button type="button" data-nutrition-open="report" onClick={onReport}>Relevé <span aria-hidden="true">›</span></button>}
  </div>
  <div id={readout} className={styles.nutrientSnapshot} data-element={selected} role="status" aria-atomic="true"
    data-root-nitrogen-status={selected==="n"?reading?.status:undefined} data-root-mineral={selected} data-root-mineral-status={status}>
   {compact?<div className={styles.brief}>
    <strong>{current.name}</strong>
    <span data-state={status}>{reading?KQ_DIAL_STATUS[status]:"À examiner"}</span>
    {reading&&<b aria-label={reading.taken+" prélevés sur "+reading.demand}>{reading.taken}/{reading.demand}</b>}
    {next==="habitat"&&onHabitat&&<button type="button" onClick={onHabitat} data-nutrition-next>Eau et air</button>}
   </div>:<>
   <div className={styles.snapshotHeading}><h5>{current.name}</h5><span data-state={status}>{KQ_DIAL_STATUS[status]}</span></div>
   {reading&&<figure className={styles.uptakeChart} aria-label="Prélèvement du stade, en points de jeu">
    <div className={styles.uptakeNumbers}><span><strong>{reading.taken}/{reading.demand}</strong> prélevés</span><span>{shortage?`${reading.demand-reading.taken} manquant${reading.demand-reading.taken===1?"":"s"}`:null}</span></div>
    <div className={styles.uptakeTrack} data-state={status} aria-hidden="true">
     <i style={{width:`${((reading.taken-(soilTaken??0))/reading.demand)*100}%`}} />
     {!!soilTaken&&<i data-uptake-source="soil" style={{width:`${(soilTaken/reading.demand)*100}%`}} />}
    </div>
    {!!soilTaken&&<figcaption className={styles.uptakeSoilKey} data-soil-nitrogen-taken>Dont {soilTaken} du sol vivant</figcaption>}
   </figure>}
   {period&&<small data-root-period>Eau et air favorables sur {period.open} relevé{period.open===1?"":"s"} sur {period.samples}.
    {excluded&&<> {excluded}.</>}</small>}
   {access&&<small data-root-access>Au bilan · Eau {Number(access.water.toFixed(1))}/100 · Air {access.air}/100
    {access.galleryBonus>0&&<> ({access.rawAir} + {access.galleryBonus} grâce aux galeries)</>}</small>}
   {fold&&<div data-remaining>Solde de l’étape<b>{reading.remaining} point{reading.remaining>1?"s":""}</b></div>}
   {reason&&<div className={styles.snapshotReason}>{status==="access-limited"?<Wind size={17} aria-hidden="true"/>:<Leaf size={17} aria-hidden="true"/>}<span>{reason}</span></div>}
   </>}
  </div>
  {actions}
  {fold&&<button type="button" data-nutrition-calculation aria-expanded={expanded} aria-controls={calculation}
   onClick={()=>setExpanded(value=>!value)}>{expanded?"Masquer":"Voir"} le calcul de l’étape <span aria-hidden="true">{expanded?"−":"+"}</span></button>}
  {!compact&&<div id={calculation} hidden={fold&&!expanded} className={styles.detailNutrition}>
   {stage&&<small>{stage} · points de jeu</small>}
   {reading&&<dl className={styles.balanceTiles} aria-label="Bilan en points de jeu">
     <div><dt>Réserve au départ</dt><dd>{reading.availableBefore}</dd></div>
     <div><dt>{selected==="n"?"Apport liquide":"Apport reconnu"}</dt><dd>+{reading.credited}</dd></div>
     {typeof soilTaken==="number"&&<div><dt>Depuis le sol vivant</dt><dd>+{soilTaken}</dd></div>}
     <div><dt>Prélevés</dt><dd>−{reading.taken}</dd></div>
     <div><dt>Restants</dt><dd>{reading.remaining}</dd></div>
   </dl>}
   {selected==="n"&&<div data-bed-ledger-n>
    {hasN ? <KqAllocationBar label="Azote libéré" items={[
      {label:"Disponible",displayValue:String(nitrogen.available),value:nitrogen.available,tone:"teal"},
      {label:"Déjà prélevé",displayValue:String(nitrogen.absorbed),value:nitrogen.absorbed,tone:"gold"},
    ]} emptyLabel="Aucun azote libéré sur ce relevé."/>:<p>Compte non suivi sur ce relevé.</p>}
   </div>}
   {selected==="p"&&<p data-bed-ledger-p>{indicator(layer?.p,restitution)}{transfer ? <><br/>Phosphore prélevé grâce aux mycorhizes depuis le semis · {transfer.points} P</>
    : bed.resources===undefined&&fungi&&<><br/>{indicator(fungi.mobilizedP,"mis à portée par les mycorhizes")}</>}</p>}
   {selected==="k"&&<p data-bed-ledger-k>{indicator(layer?.k,restitution)}</p>}
   {selected==="mg"&&<p data-bed-ledger-mg>Le complément liquide distribué fournit du Mg. {bed.recyclingV3?"Le TCO agit sur un incident. Le paillage générique n’apporte pas de Mg ; les résidus suivis peuvent restituer ce qu’ils contiennent déjà.":"Le TCO agit sur un incident et le paillage ne restitue pas de Mg."}</p>}
   <small className={styles.dialNote}>Les restitutions du paillage seules ne diagnostiquent pas une carence.</small>
  </div>}
 </section>;
}
