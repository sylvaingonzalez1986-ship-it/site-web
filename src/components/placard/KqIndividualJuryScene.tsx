"use client";
import Image from "next/image";
import { Check, Clock3, CircleHelp } from "lucide-react";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { readLotPreparation } from "@/lib/kq-postharvest-passport";
import { readKqIndividualJuryReceipt, type KqIndividualJuryReceipt } from "@/lib/kanab-quest-storage";
import { KQ_HARVEST_LOT_ART } from "./KqPostHarvestArtwork";
import { useKqSceneMotion } from "./useKqSceneMotion";
import styles from "./KqIndividualJuryScene.module.css";
import { getKqJuryReview } from "@/lib/kq-jury-offer-preview";
import { useKqLanguage } from "./KqLanguage";
import { KqJuryLiveOffer } from "./KqJuryLiveOffer";

const inspector="/placard/ui/help-quality-v1.webp";
const art = { protected:"/placard/equipment-sylvain-v1/container-glass-small.webp", curing:"/placard/ui/help-time-v1.webp", trim:"/placard/atelier-motion/trim-flower-v1.webp" };
const grams=(units:number)=>(units/10).toLocaleString("fr-FR",{maximumFractionDigits:1})+" g";
function Gate({image,label,done,value,progress}:{image:string;label:string;done:boolean;value:string;progress?:number}) {
  const Icon=done?Check:progress===undefined?CircleHelp:Clock3;
  return <div className={styles.gate} data-gate={label} data-gate-state={done?"ready":progress===undefined?"unknown":"waiting"}>
    <span className={styles.gateArt}><Image src={image} alt="" width={54} height={48} sizes="54px" /><i aria-hidden="true"><Icon size={15}/></i></span>
    <strong>{label}</strong><small>{value}</small>
    {progress!==undefined&&<progress value={Math.max(0,Math.min(100,progress))} max={100} aria-label={label}/>}
  </div>;
}
export function KqJuryPreparation({lot,serverNow}:{lot:KqStorageSnapshot["lots"][number];serverNow?:string}) {
  const p=readLotPreparation(lot,serverNow);
  const t=p.trim;
  const trimPercent=t.status==="ready"?100:t.totalGrams!==null&&t.totalGrams>0&&t.completedGrams!==null?Math.min(99,Math.max(0,100*t.completedGrams/t.totalGrams)):undefined;
  return <section className={styles.preparation} data-jury-preparation={lot.flowerId} aria-label="Conditions du jury individuel">
    <header><b>Avant le jury</b><span>{p.eligible?"Prêt":p.awaiting?"À confirmer":"À préparer"}</span></header>
    <div className={styles.gates}>
      <Gate image={art.protected} label="Protection" done={p.protectedDone} value={p.protectedDone?"Complet":p.protectionKnown?grams(p.protectedUnits!)+" / "+grams(p.total!):"À vérifier"} progress={p.protectionKnown?100*p.protectedUnits!/p.total!:undefined}/>
      <Gate image={art.curing} label="Affinage" done={p.affinityDone} value={p.affinityDone?"Terminé":p.awaiting?"À confirmer":p.progress!==undefined?Math.floor(p.progress)+" %":"À vérifier"} progress={p.progress}/>
      <Gate image={art.trim} label="Trim" done={t.status==="ready"} value={t.status==="ready"?"Validé":t.status==="unknown"?"À vérifier":t.completedGrams!==null&&t.totalGrams!==null?`${t.completedGrams.toLocaleString("fr-FR")} / ${t.totalGrams.toLocaleString("fr-FR")} g`:"À faire"} progress={trimPercent}/>
    </div>
    {!p.affinityDone&&!p.awaiting&&t.status!=="ready"&&t.status!=="unknown"&&<small>Trim possible pendant l’affinage.</small>}
  </section>;
}
export function KqIndividualJuryScene({flowerId,receipt,animate=false,offerUnits}:{flowerId:string;receipt?:KqIndividualJuryReceipt;animate?:boolean;offerUnits?:number|null}) {
  const confirmed=readKqIndividualJuryReceipt(receipt);
  const {ref,status}=useKqSceneMotion<HTMLDivElement>();
  const fresh=!!confirmed&&animate;
  const {lang}=useKqLanguage();
  const review=confirmed?getKqJuryReview(confirmed.scoreTenths,lang):null;
  const score=confirmed?(confirmed.scoreTenths/10).toLocaleString("fr-FR",{minimumFractionDigits:1,maximumFractionDigits:1}):null;
  return <div ref={ref} className={styles.scene} data-individual-jury-scene={flowerId} data-jury-phase={confirmed?fresh?"new":"recorded":"preview"} data-motion-state={status}
    aria-label={confirmed?"Note de vente enregistrée":"Aperçu du jury individuel"}>
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.table}/>
      <Image className={styles.inspector} src={inspector} alt="" width={112} height={100} sizes="112px"/>
      <Image className={styles.basket} src={KQ_HARVEST_LOT_ART} alt="" width={64} height={64} sizes="64px"/>
      {confirmed?<div className={styles.stamp}><Check size={22}/></div>:<span className={styles.question}>?</span>}
    </div>
    {confirmed?<div className={styles.verdict}>
      <div className={styles.score}><span>Note du jury</span><strong>{score}<small> / 10</small></strong></div>
      <div className={styles.ticks} aria-hidden="true">{Array.from({length:10},(_,i)=><span key={i}><i style={{width:`${Math.max(0,Math.min(100,10*(confirmed.scoreTenths-i*10)))}%`}} /></span>)}</div>
      <div className={styles.receiptSummary}><span><Check size={14} aria-hidden="true"/>{grams(confirmed.units)} évalués</span><span><Check size={14} aria-hidden="true"/>Stock conservé</span></div>
      {review && <p className={styles.review} data-jury-review><strong>{review.label}</strong> · {review.text}</p>}
      {offerUnits!==undefined && <KqJuryLiveOffer key={flowerId} flowerId={flowerId} units={offerUnits}/>}
      <details><summary>Détails du verdict</summary><p>Note enregistrée le {new Date(confirmed.judgedAt).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}. Le stock reste disponible. La qualité commerciale actuelle peut évoluer avec le temps.</p></details>
    </div>:<div className={styles.previewText}><b>Jury individuel · vente</b><small>Sans duel · stock conservé.</small></div>}
  </div>;
}
