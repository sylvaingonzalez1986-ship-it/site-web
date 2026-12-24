import {KQ_DIAL_MINERALS} from "@/lib/kq-bed-nutrient-dial";
import {kqBedDate} from "@/lib/kq-bed-timeline-reading";
import {isKqRootNitrogen,isKqRootMineral} from "@/lib/kq-root-nitrogen";
import type {KqCultureCycle,KqCultureEventKind} from "@/lib/kanab-quest-culture-cycle";
import css from "./KqBedJournalNutrition.module.css";
const labels:Record<KqCultureEventKind,string>={installation:"Installation",growth:"Croissance",flowering:"Floraison",maturation:"Maturation",harvest:"Récolte"};

/** A visual review of actual event receipts, never of today's projected estimate.
 * Old incomplete events remain unmeasured; no action or calculation is triggered. */
export function getKqBedJournalNutrition(cycle?:KqCultureCycle){
 return (cycle?.events??[]).flatMap(event=>{
  const at=event.openedAt;
  if(!at||!kqBedDate(at))return [];
  const n=isKqRootNitrogen(event.rootNitrogen)&&Date.parse(event.rootNitrogen.at)===Date.parse(at)?event.rootNitrogen:undefined;
  const readings={n,p:isKqRootMineral(event.rootPK?.p,at)?event.rootPK?.p:undefined,
   k:isKqRootMineral(event.rootPK?.k,at)?event.rootPK?.k:undefined,mg:isKqRootMineral(event.rootMg,at)?event.rootMg:undefined};
  return Object.values(readings).some(Boolean)?[{kind:event.kind,at,readings}]:[];
 });
}
export function KqBedJournalNutrition({cycle}:{cycle?:KqCultureCycle}){
 const recorded=getKqBedJournalNutrition(cycle);
 if(!recorded.length)return null;
 const recent=recorded.slice(-5).reverse();
 return <details className={css.journal} data-bed-nutrition-journal>
  <summary>Bilans de nutrition <span>{recent.length} relevé{recent.length>1?"s":""}</span></summary>
  <small>Culture affichée · prélèvements enregistrés · points de jeu.</small>
  {recent.map(({kind,at,readings})=><section className={css.entry} key={kind+at} data-nutrition-journal-stage={kind}>
   <header><strong>{labels[kind]}</strong><time dateTime={at}>{kqBedDate(at)}</time></header>
   <div className={css.rows}>{KQ_DIAL_MINERALS.map(({id,symbol,name})=>{
    const r=readings[id];
    const percentage=r&&r.demand>0?r.taken/r.demand*100:0;
    return <div key={id} className={css.row} data-journal-element={id}>
     <b>{symbol}</b><div className={css.track} role="img" aria-label={r?`${name} ${r.taken} sur ${r.demand} prélevés`:`${name} non relevé`} data-known={!!r}>
      {r&&<i style={{width:`${percentage}%`}} data-fully-covered={r.taken>=r.demand}/>}
     </div><span>{r?`${r.taken}/${r.demand}`:"—"}</span>
    </div>;
   })}</div>
  </section>)}
  <small>Le tiret indique un élément non relevé, pas un stock vide.</small>
 </details>;
}
