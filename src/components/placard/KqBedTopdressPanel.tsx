"use client";

import {Leaf,Layers3} from "lucide-react";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {formatKqMulchTime,KQ_MULCH_LABELS} from "@/lib/kq-bed-mulch";
import {getKqTopdressChoices,recommendKqTopdress,type KqTopdressChoice,type KqTopdressOffer} from "@/lib/kq-bed-topdress-choice";
import type {KqLivingBed,KqMediumCommand,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import type {KqNutritionFocus,KqNutritionNext} from "./KqBedNutritionLedger";
import styles from "./KqBedTopdressPanel.module.css";
import mulchStyles from "./KqBedMulchPanel.module.css";
import board from "./KqWarehousePilotage.module.css";

type Living=NonNullable<KqMediumSnapshot["livingSoil"]>;
const labels={stock:"Déposer du stock",buy:"Acheter et déposer",collect:"Récupérer et déposer"};
const mineralLabels={n:"azote",p:"phosphore",k:"potassium"} as const;
const elements=["n","p","k"] as const;

export function KqBedTopdressPanel({bed,living,zoneId,cash,blocked,next,focus,choose}:{
 bed:KqLivingBed; living:Living;zoneId:string;cash:number;blocked:boolean;
 next:KqNutritionNext;focus:KqNutritionFocus;
 choose:(command:KqMediumCommand,label:string,result:string)=>void;
}){
 const topdress=bed.topdress;
 const waiting=!!topdress&&topdress.layer.decomposedPercent<100;
 const habitatBlocked=bed.careDue;
 const choices=getKqTopdressChoices(living.mulchOptions,living.mulchStock,bed.area,cash,living.mulchWorkMinutes??0);
 const element=focus.mineral;
 const picked=next==="surface"&&element!=="mg"&&!waiting&&!habitatBlocked?recommendKqTopdress(choices,element,focus.missing):null;
 const alternatives=choices.filter(choice=>choice.code!==picked?.choice.code);
 if(!living.topdressAvailable&&!topdress)return null;

 function action(choice:KqTopdressChoice,offer:KqTopdressOffer){
  choose({action:"bed-topdress",zoneId,expectedRevision:bed.revision,material:choice.code,origin:offer.origin,expectedCents:offer.cents,expectedMinutes:offer.minutes},
   `${KQ_MULCH_LABELS[choice.code]} · ${formatKqCash(offer.cents)} de jeu · ${formatKqMulchTime(offer.minutes)}. Le paillage reste en place. Libération progressive.`,
   "Apport déposé. Le paillage reste en place.");
 }
 function button(choice:KqTopdressChoice,offer:KqTopdressOffer,recommended=false){
  return <button key={offer.origin} type="button" className={board.control} data-bed-topdress-action={offer.origin}
   data-bed-topdress-recommended={recommended||undefined} disabled={blocked||habitatBlocked||!!offer.blocked}
   onClick={()=>action(choice,offer)}>
    {labels[offer.origin]} · {offer.blocked??`${formatKqCash(offer.cents)} · ${formatKqMulchTime(offer.minutes)}`}
   </button>;
 }
 function nutrients(choice:KqTopdressChoice){
  return <small>{elements.map(k=>`${k.toUpperCase()} ${choice.nutrients[k]}`).join(" · ")} max. · points de jeu</small>;
 }
 return <section className={styles.apports} aria-label="Apport de surface sans retirer le paillage" data-bed-topdress>
  {topdress&&<div className={styles.active} data-bed-topdress-progress>
    <div><Layers3 aria-hidden="true"/><strong>{KQ_MULCH_LABELS[topdress.code]}</strong><b>{topdress.layer.decomposedPercent} %</b></div>
    <progress max={100} value={topdress.layer.decomposedPercent} aria-label="Décomposition de l’apport"/>
    <small>Libérés · {elements.map(k=>`${k.toUpperCase()} ${topdress.layer.released[k]}`).join(" · ")}</small>
  </div>}
  {waiting?<small>Apport en cours. Le paillage reste en place.</small>:habitatBlocked?<small>Remets le bac en état avant d’ajouter un apport.</small>:<>
    {picked&&element!=="mg"&&<article className={styles.pick} data-bed-topdress-choice={picked.choice.code}>
      <span className={`${mulchStyles.swatch} ${styles.swatch}`} data-swatch={picked.choice.code} aria-hidden="true"/>
      <div><small>Apport conseillé · {mineralLabels[element]}</small><h5>{KQ_MULCH_LABELS[picked.choice.code]}</h5>
      {nutrients(picked.choice)}<small>Libération progressive · paillage conservé</small></div>
      {button(picked.choice,picked.offer,true)}
    </article>}
    {!picked&&next==="surface"&&<small>Aucun dépôt adapté n’est disponible avec ton stock, ton budget ou ton temps.</small>}
    {alternatives.length>0&&<details className={styles.other} data-bed-topdress-options>
      <summary><Leaf aria-hidden="true"/>{picked?"Autres apports de surface":"Ajouter un apport sans retirer le paillage"}</summary>
      <ul>{alternatives.map(choice=><li key={choice.code}>
       <strong>{KQ_MULCH_LABELS[choice.code]}</strong>{nutrients(choice)}
       <div>{choice.offers.map(offer=>button(choice,offer))}</div>
      </li>)}</ul>
    </details>}
  </>}
 </section>;
}
