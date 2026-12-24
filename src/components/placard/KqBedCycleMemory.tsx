import {Droplets,Worm,Sprout,BookOpen} from "lucide-react";
import {kqBedMemoryChapters,kqBedMemoryCount,kqBedMemoryIndex,type KqBedMemoryChapter} from "@/lib/kq-bed-cycle-memory";
import {kqBedDate} from "@/lib/kq-bed-timeline-reading";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import css from "./KqBedCycleMemory.module.css";
import {KqBedCycleCompare} from "./KqBedCycleCompare";
function Chapter({chapter}:{chapter:KqBedMemoryChapter}){
 const {start,end}=chapter;
 const marker=(s:typeof start)=>kqBedDate(s?.at)??"Non relevé";
 const values=[
  {label:"Eau",before:kqBedMemoryIndex(start?.water),after:kqBedMemoryIndex(end?.water),index:true},
  ...(["worms","springtails","woodlice"] as const).map((field,i)=>({
   label:["Vers","Collemboles","Cloportes"][i],before:kqBedMemoryCount(start?.[field]),after:kqBedMemoryCount(end?.[field]),index:false
  }))
 ];
 const present=values.filter(v=>v.before!==null||v.after!==null);
 const unknown=values.filter(v=>v.before===null&&v.after===null);
 return <article className={css.chapter} data-memory-chapter>
  <header><strong>{start&&end?"Culture terminée":start?"Culture lancée":"Fin de culture relevée"}</strong>
   <span>{start&&end?"Deux repères": "Relevé partiel"}</span></header>
  <div className={css.dates}><div><small><Sprout size={15} aria-hidden="true"/> Départ</small><span>{marker(start)}</span></div><i aria-hidden="true">→</i><div><small><BookOpen size={15} aria-hidden="true"/> Fin</small><span>{marker(end)}</span></div></div>
  <div className={css.readings}>
   {present.map(({label,before,after,index})=><div className={css.reading} key={label} data-memory-reading={label}>
    <b>{index?<Droplets size={15} aria-hidden="true"/>:label==="Vers"?<Worm size={15} aria-hidden="true"/>:null}{label}</b><span>{before??"—"}</span>{index&&<div className={css.track} aria-hidden="true">
     {before!==null&&<i data-boundary="before" style={{width:before+"%"}}/>}{after!==null&&<i data-boundary="after" style={{width:after+"%"}}/>}
    </div>}<span>{after??"—"}</span>
   </div>)}
  </div>
  {unknown.length>0&&<small>Non relevés : {unknown.map(v=>v.label).join(", ")}.</small>}
 </article>
}
export function KqBedCycleMemory({bed}:{bed:Pick<KqLivingBed,"timeline"|"cycleMemory"|"cycles">}){
 const chapters=kqBedMemoryChapters(bed.cycleMemory,bed.timeline);
 if(!chapters.length)return null;
 return <section className={css.memory} data-bed-cycle-memory aria-label="Mémoire des cultures">
  <header><strong>Mémoire du bac</strong><span>{bed.cycles} cycle{bed.cycles!==1?"s":""} terminé{bed.cycles!==1?"s":""}</span></header>
  <small>{Array.isArray(bed.cycleMemory)?"Derniers repères conservés, jusqu’à 48.":"Repères du journal récent uniquement."}</small>
  <KqBedCycleCompare chapters={chapters}/>
  <Chapter chapter={chapters[0]}/>
  {chapters.length>1&&<details><summary>Repères précédents · {chapters.length-1}</summary>
   {chapters.slice(1).map(chapter=><Chapter key={chapter.start?.runId??chapter.end?.runId??((chapter.start?.at??"")+"|"+(chapter.end?.at??""))} chapter={chapter}/>)}
  </details>}
  <small>Départ <i className={css.legendBefore} aria-hidden="true"/> · Fin <i className={css.legendAfter} aria-hidden="true"/>. Eau : /100. Habitants : individus suivis. — non relevé. Fin de culture ≠ récolte garantie.</small>
 </section>;
}
