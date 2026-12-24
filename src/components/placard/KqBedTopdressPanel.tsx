"use client";

import {useState} from "react";
import {Layers3} from "lucide-react";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {formatKqMulchTime,KQ_MULCH_LABELS,type KqMulchNutrients} from "@/lib/kq-bed-mulch";
import {estimateKqTopdressRelease,getKqTopdressAlternative,getKqTopdressChoices,getKqTopdressSurface,recommendKqTopdress,type KqTopdressChoice,type KqTopdressOffer} from "@/lib/kq-bed-topdress-choice";
import type {KqLivingBed,KqMediumCommand,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import type {KqNutritionFocus,KqNutritionNext} from "./KqBedNutritionLedger";
import styles from "./KqBedTopdressPanel.module.css";
import mulchStyles from "./KqBedMulchPanel.module.css";


type Living=NonNullable<KqMediumSnapshot["livingSoil"]>;
const labels={stock:"Déposer du stock",buy:"Acheter et déposer",collect:"Récupérer et déposer"};
const shortNames:Record<KqTopdressChoice["code"],string>={
 "kitchen-compost":"Compost", "garden-greens":"Fanes", "coffee-compost":"Marc",
 "terralba-alfalfa":"Luzerne", "terralba-nettle":"Ortie", "terralba-horsetail":"Prêle", "terralba-comfrey":"Consoude",
};
const elements=["n","p","k"] as const;

export function KqBedTopdressPanel({bed,living,zoneId,cash,blocked,next,focus,gap,daysToReading,choose}:{
 bed:KqLivingBed; living:Living;zoneId:string;cash:number;blocked:boolean;
 next:KqNutritionNext;focus:KqNutritionFocus;gap?:KqMulchNutrients|null;daysToReading?:number|null;
 choose:(command:KqMediumCommand,label:string,result:string)=>void;
}){
 const topdress=bed.topdress;
 const waiting=!!topdress&&topdress.layer.decomposedPercent<100;
 const habitatBlocked=bed.careDue;
 const choices=getKqTopdressChoices(living.mulchOptions,living.mulchStock,bed.area,cash,living.mulchWorkMinutes??0,bed.colonies?.mulchFast);
 const element=focus.mineral;
 const {slow,reason}=getKqTopdressSurface(bed.colonies?.habitat);
 const picked=next==="surface"&&element!=="mg"&&!waiting&&!habitatBlocked&&!blocked&&daysToReading!=null
  ?recommendKqTopdress(choices,element,focus.missing,daysToReading,slow):null;
 const [material,setMaterial]=useState<KqTopdressChoice["code"]|null>(null);
 const selected=choices.find(choice=>choice.code===material)??picked?.choice??choices[0];
 const estimate=selected&&daysToReading!=null?estimateKqTopdressRelease(selected,daysToReading,slow):null;
 const alternative=getKqTopdressAlternative(choices,picked,gap,daysToReading,slow);
 const comparing=alternative?.choice.code===selected?.code&&!!alternative;
 const compareTo=comparing?picked?.choice:selected?.code===picked?.choice.code?alternative?.choice:null;
 const zero=estimate&&elements.every(k=>estimate[k]===0);
 const delay=zero?(slow?"Aucun point N/P/K prévu à ce rythme.":"Aucun point N/P/K avant le bilan."):"";
 const left=gap&&estimate&&elements.some(k=>gap[k]>0)
  ?elements.filter(k=>gap[k]>estimate[k]).map(k=>k.toUpperCase()+" "+(gap[k]-estimate[k])):null;
 const preserved=bed.covered||bed.mulch?"Paillage conservé.":"Dépôt en surface.";
 if(!living.topdressAvailable&&!topdress)return null;

 function action(choice:KqTopdressChoice,offer:KqTopdressOffer){
  choose({action:"bed-topdress",zoneId,expectedRevision:bed.revision,material:choice.code,origin:offer.origin,expectedCents:offer.cents,expectedMinutes:offer.minutes},
   `${labels[offer.origin]} · ${KQ_MULCH_LABELS[choice.code]} · ${formatKqCash(offer.cents)} · ${formatKqMulchTime(offer.minutes)}. Emplacement occupé ${choice.days} j min. ${delay?delay+" ":""}${preserved}`,
   "Apport déposé. "+preserved);
 }
 function button(choice:KqTopdressChoice,offer:KqTopdressOffer,recommended=false){
  return <button key={offer.origin} type="button" data-bed-topdress-action={offer.origin}
   data-bed-topdress-recommended={recommended||undefined} disabled={blocked||habitatBlocked||!!offer.blocked}
   onClick={()=>action(choice,offer)}>
    <span>{labels[offer.origin]}{offer.blocked&&<small>{offer.blocked}</small>}</span>
    <b>{formatKqCash(offer.cents)} · {formatKqMulchTime(offer.minutes)}</b>
   </button>;
 }
 return <section className={styles.apports} aria-label="Apport de surface sans retirer le paillage" data-bed-topdress>
  {topdress&&<div className={styles.active} data-bed-topdress-progress>
    <div><Layers3 aria-hidden="true"/><strong>{KQ_MULCH_LABELS[topdress.code]}</strong><b>{topdress.layer.decomposedPercent} %</b></div>
    <progress max={100} value={topdress.layer.decomposedPercent} aria-label="Décomposition de l’apport"/>
    <small>Libérés · {elements.map(k=>`${k.toUpperCase()} ${topdress.layer.released[k]}`).join(" · ")}</small>
    {waiting&&<small>Encore à libérer · {elements.map(k=>`${k.toUpperCase()} ${topdress.layer.remaining[k]}`).join(" · ")}. La prévision ne compte que les quantités déjà libérées.</small>}
  </div>}
  {waiting?<small>{preserved} Décomposition en cours.</small>
   :habitatBlocked?<small>Remets le bac en état avant d’ajouter un apport.</small>
   :!living.topdressAvailable||!selected?<small>Aucun apport disponible sur ce relevé.</small>:<>
    <div className={styles.choices} role="group" data-kq-palette="choices" aria-label="Choisir la matière" data-bed-topdress-options>
     {choices.map(choice=><button type="button" key={choice.code} data-bed-topdress-choice={choice.code}
       aria-label={KQ_MULCH_LABELS[choice.code]} aria-pressed={selected.code===choice.code}
       disabled={blocked} onClick={()=>setMaterial(choice.code)}>
      <span className={mulchStyles.swatch} data-swatch={choice.code} aria-hidden="true"/>
      <span>{shortNames[choice.code]}</span>
     </button>)}
    </div>
    <div className={styles.pick} aria-live="polite">
     <strong>{KQ_MULCH_LABELS[selected.code]}</strong>
     {estimate?<small data-topdress-forecast>{delay||"Au bilan · "+elements.map(k=>k.toUpperCase()+" "+estimate[k]).join(" · ")+(slow?" à ce rythme":" au mieux")}</small>
      :daysToReading===null?<small>Dernier bilan passé. Ce dépôt préparera le prochain cycle.</small>
      :<small>Libération avant le prochain bilan inconnue.</small>}
     {estimate&&reason&&<small data-topdress-exposure>{reason} · vitesse estimée à 25 %</small>}
     {left&&!zero&&<small data-topdress-gap>{left.length?"Manque restant estimé · "+left.join(" · "):"Ce dépôt pourrait couvrir les manques N/P/K."}</small>}
     <small>Total · {elements.map(k=>k.toUpperCase()+" "+selected.nutrients[k]).join(" · ")}</small>
     <b>Emplacement occupé {selected.days} j min.</b>
    </div>
    {compareTo&&alternative&&<button className={styles.compare} type="button" data-topdress-compare
      disabled={blocked} onClick={()=>setMaterial(compareTo.code)}>
     <span>{comparing?"Revoir":"Comparer"} · {shortNames[compareTo.code]} · {compareTo.days} j min.</span>
     <small>{!comparing&&elements.filter(k=>alternative.gain[k]>0).map(k=>"+"+alternative.gain[k]+" "+k.toUpperCase()).join(" · ")+" utile · "}Même prix et même temps de travail</small>
    </button>}
    <div className={styles.offers}>{selected.offers.map(offer=>button(selected,offer,
     selected.code===picked?.choice.code&&offer.origin===picked.offer.origin))}</div>
    {!reason&&<small>La décomposition ralentit si la surface manque d’eau ou d’air.</small>}
  </>}
 </section>;
}
