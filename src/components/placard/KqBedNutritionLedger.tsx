"use client";

import {useId,useState,type ReactNode} from "react";
import {ArrowDown,Check,Droplets,Leaf,Minus,Wind} from "lucide-react";
import {KqAllocationBar} from "./KqVisuals";
import {getKqBedNitrogenReading} from "@/lib/kq-bed-nitrogen-reading";
import {KQ_DIAL_MINERALS as nutrients,KQ_DIAL_STATUS,getKqDialAttention,type KqDialReadings,type KqDialMineral} from "@/lib/kq-bed-nutrient-dial";

import type {KqRootDiagnosis} from "@/lib/kq-bed-root-diagnosis";
import {kqBedRootTransfer} from "./KqBedResourceReading";
import {getKqDialReadings} from "@/lib/kq-bed-nutrient-dial";
import {KqBedRootDiagnosis} from "./KqBedRootDiagnosis";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import styles from "./KqBedHabitatPanel.module.css";

export type KqNutritionNext="surface"|"liquid"|"habitat"|"examine"|null;
export type KqNutritionFocus={mineral:KqDialMineral["id"];missing:number};

const indicator=(value:number|undefined,suffix:string)=>typeof value==="number"&&Number.isFinite(value)&&value>=0?`${value} ${suffix}`:"Non relevé";
const mycorrhizaLabels={
 inoculated:"Dose déposée",establishing:"Le réseau prend",established:"Réseau installé",
 stalled:"Installation ralentie par le milieu",ended:"Culture terminée",
} as const;

export function KqBedNutritionLedger({bed,stage,rootDiagnosis,readings={},renderActions}:{bed:KqLivingBed;stage?:string;rootDiagnosis?:KqRootDiagnosis|null;readings?:KqDialReadings;renderActions?:(next:KqNutritionNext,focus:KqNutritionFocus)=>ReactNode}){
 const attention=getKqDialAttention(readings);
 const nitrogenStage=readings.n;
 const mgStage=readings.mg;
 const nitrogen=getKqBedNitrogenReading(bed.nitrogen);
 const layer=bed.mulchNutrients?.returned;
 const restitution=bed.topdress?"restitué au sol":"restitué par le paillage";
 const fungi=bed.mycorrhiza;
 // The ledger shows one stage. Only match the cumulative transfer to the
 // current server observation, never to an older stage passed by the caller.
 const observation=bed.cultureObservation;
 const transfer=observation && readings.p && bed.resources?.projected &&
  getKqDialReadings(observation.cycle,true).p?.at===readings.p.at ? kqBedRootTransfer(bed,true) : undefined;
 const litter=bed.companionLitter;
 const [selection,setSelected]=useState<KqDialMineral["id"]|null>(null);
 const readout=useId();
 const hasN=nitrogen&&(nitrogen.tracking||nitrogen.released>0);
 const selected=selection??attention?.first??"n";
 const reading=readings[selected];
 const status=reading?.status??"unknown";
 const shortage=status==="short"||status==="deficient";
 const soilTaken=selected==="n"?nitrogenStage?.surfaceTaken:undefined;
 const surfaceFocus=selected==="p"||selected==="k"||soilTaken!==undefined;
 const current=nutrients.find(item=>item.id===selected)!;
 const next:KqNutritionNext=status==="access-limited"?"habitat":shortage?surfaceFocus?"surface":"liquid":status==="unknown"?"examine":null;
 const reason=status==="access-limited"?"Eau ou aération limitante au relevé."
  :shortage?surfaceFocus?"Réserve accessible trop basse. Le dépôt agit en se décomposant.":"Réserve accessible trop basse. L’apport compte au prochain relevé."
  :"";
 return <section aria-label="Nutrition des racines" data-bed-nutrition-ledger data-loic-nutrient-read={selection && reading ? selection : undefined} className={`${styles.galleries} ${styles.nutrition} ${styles.visualNutrition}`}>
  <div className={styles.mineralPicker} role="group" aria-label="Explorer les nutriments">
   {nutrients.map(item=>{
    const report=readings[item.id],state=report?.status??"unknown";
    return <button type="button" key={item.id} data-nutrient-select={item.id} data-sylvain-target={report ? "nutrition-read" : undefined} data-element={item.id} data-known={!!report} data-mineral-state={state}
      aria-label={`${item.name} · ${KQ_DIAL_STATUS[state]}`} aria-pressed={selected===item.id} aria-controls={readout}
      onClick={()=>setSelected(item.id)}>
      <b>{item.symbol}</b>{state==="covered"||state==="recovering"?<Check aria-hidden="true"/>:state==="access-limited"?<Droplets aria-hidden="true"/>:report?<ArrowDown aria-hidden="true"/>:<Minus aria-hidden="true"/>}
    </button>;
   })}
  </div>
  <div id={readout} className={styles.nutrientSnapshot} data-element={selected} role="status" aria-atomic="true"
    data-root-nitrogen-status={selected==="n"?reading?.status:undefined} data-root-mineral={selected} data-root-mineral-status={status}>
   <div className={styles.snapshotHeading}><h5>{current.name}</h5><span data-state={status}>{KQ_DIAL_STATUS[status]}</span></div>
   {reading&&<figure className={styles.uptakeChart} aria-label="Prélèvement du stade, en points de jeu">
    <div className={styles.uptakeNumbers}><span><strong>{reading.taken}/{reading.demand}</strong> prélevés</span><span>{shortage?`${reading.demand-reading.taken} manquant${reading.demand-reading.taken===1?"":"s"}`:null}</span></div>
    <div className={styles.uptakeTrack} data-state={status} aria-hidden="true">
     <i style={{width:`${((reading.taken-(soilTaken??0))/reading.demand)*100}%`}} />
     {!!soilTaken&&<i data-uptake-source="soil" style={{width:`${(soilTaken/reading.demand)*100}%`}} />}
    </div>
    {!!soilTaken&&<figcaption className={styles.uptakeSoilKey} data-soil-nitrogen-taken>Dont {soilTaken} du sol vivant</figcaption>}
   </figure>}
   {reason&&<div className={styles.snapshotReason}>{status==="access-limited"?<Wind size={17} aria-hidden="true"/>:<Leaf size={17} aria-hidden="true"/>}<span>{reason}</span></div>}
  </div>
  {renderActions?.(next,{mineral:selected,missing:shortage&&reading?reading.demand-reading.taken:0})}
  <details className={styles.detailNutrition}>
   <summary>Détails du relevé</summary>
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
   {selected==="mg"&&<p data-bed-ledger-mg>Le jeu ne mesure pas de restitution de magnésium par le paillage.</p>}
  {rootDiagnosis&&<KqBedRootDiagnosis reading={rootDiagnosis}/>}
  <small className={styles.dialNote}>Les restitutions du paillage seules ne diagnostiquent pas une carence.</small>
  {fungi&&<details data-bed-mycorrhiza-status={fungi.state}>
   <summary>Mycorhizes des racines</summary>
   <p>{mycorrhizaLabels[fungi.state]} ({fungi.progress}/8)</p>
   <meter aria-label="Installation des mycorhizes" min={0} max={8} value={fungi.progress}/>
   <p>Le réseau ne crée pas de phosphore. Les filaments de la coupe illustrent son installation.</p>
  </details>}
  {litter&&<details><summary>Voir la décomposition de la litière</summary><dl aria-label="Relevés de la litière des compagnes" data-bed-litter-ledger>
   <div><dt>Matière fraîche</dt><dd>{indicator(litter.fresh,"(indice)")}</dd></div>
   <div><dt>Matière fragmentée</dt><dd>{indicator(litter.fragments,"(indice)")}</dd></div>
   <div><dt>Matière transformée</dt><dd>{indicator(litter.processed,"(indice)")}</dd></div>
  </dl></details>}
  <details>
   <summary>Comprendre le relevé</summary>
   <p>La faune fragmente la litière. Les microbes et champignons libèrent des nutriments en la décomposant.</p>
   {stage&&<p><b>Stade :</b> {stage}. {mgStage?"Le magnésium a aussi son bilan, à partir des compléments distribués.":readings.p&&readings.k?"Azote, phosphore et potassium ont chacun leur bilan.":nitrogenStage?"Seul l’azote est modélisé par stade sur ce relevé.":"Les besoins de ce stade ne sont pas encore relevés."} Pour voir les signes, reviens à <b>Nutrition → Examiner la plante</b>.</p>}
   <ul>
    <li><b>Azote :</b> il soutient la formation des feuilles et la croissance.</li>
    <li><b>Phosphore :</b> il participe aux transferts d’énergie. Plus n’est pas toujours mieux.</li>
    <li><b>Potassium :</b> il contribue à la régulation de l’eau dans la plante.</li>
    <li><b>Magnésium :</b> il entre dans la chlorophylle, utile en croissance et en floraison.</li>
   </ul>
   <small>Unités de jeu. Ce que restitue le paillage n’est pas ce que la plante a absorbé.</small>
  </details>
  </details>
 </section>;
}
