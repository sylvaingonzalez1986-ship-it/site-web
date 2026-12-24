"use client";
import {useState} from "react";
import {ArrowLeft,ArrowRight,Droplets,Worm} from "lucide-react";
import {kqComparableCycles,kqCyclePairs,kqCycleComparisonRows} from "@/lib/kq-bed-cycle-comparison";
import {kqBedDate} from "@/lib/kq-bed-timeline-reading";
import type {KqBedMemoryChapter} from "@/lib/kq-bed-cycle-memory";
import css from "./KqBedCycleCompare.module.css";
const fmt=(n:number|null)=>n===null?"—":n.toLocaleString("fr-FR",{maximumFractionDigits:2});
export function KqBedCycleCompare({chapters}:{chapters:readonly KqBedMemoryChapter[]}){
 const cycles=kqComparableCycles(chapters),pairs=kqCyclePairs(cycles);
 const [wanted,setWanted]=useState(0),[boundary,setBoundary]=useState<"start"|"end">("end");
 const position=Math.min(wanted,Math.max(0,pairs.length-1)),pair=pairs[position];
 if(!pair)return <small data-cycle-compare-unavailable>Comparaison disponible avec deux cycles complets non superposés.</small>;
 const rows=kqCycleComparisonRows(pair,boundary);
 return <details className={css.compare} data-bed-cycle-compare>
  <summary>Comparer mes cycles <small>{cycles.length} avec deux repères</small></summary>
  <div className={css.pageNav}>
   <button type="button" aria-label="Paire plus ancienne" disabled={position>=pairs.length-1} data-cycle-pair-older onClick={()=>setWanted(position+1)}><ArrowLeft size={17} aria-hidden="true"/></button>
   <strong>Paire {position+1} / {pairs.length}</strong>
   <button type="button" aria-label="Paire plus récente" disabled={position===0} data-cycle-pair-newer onClick={()=>setWanted(position-1)}><ArrowRight size={17} aria-hidden="true"/></button>
  </div>
  <div className={css.periods} aria-label="Cycles sélectionnés">
   <div><small>Cycle plus ancien</small><strong>{kqBedDate(pair.older.start.at)}</strong><span>Fin {kqBedDate(pair.older.end.at)}</span></div>
   <div><small>Cycle plus récent</small><strong>{kqBedDate(pair.newer.start.at)}</strong><span>Fin {kqBedDate(pair.newer.end.at)}</span></div>
  </div>
  <div className={css.tabs} aria-label="Moment du relevé">
   <button data-cycle-boundary="start" type="button" aria-pressed={boundary==="start"} onClick={()=>setBoundary("start")}>Au départ</button>
   <button data-cycle-boundary="end" type="button" aria-pressed={boundary==="end"} onClick={()=>setBoundary("end")}>À la fin</button>
  </div>
  <div className={css.rows} aria-live="polite">
   {rows.map(r=><div key={r.id} className={css.row} data-cycle-compare-row={r.id}>
    <header><b>{r.id==="water"?<Droplets size={16} aria-hidden="true"/>:r.id==="worms"?<Worm size={16} aria-hidden="true"/>:null}{r.label}</b>
      <span data-cycle-delta={r.delta===null?"unknown":String(r.delta)}>{r.delta===null?"Écart non relevé":r.delta===0?"Identique":`${r.delta>0?"+":""}${fmt(r.delta)}${r.id==="water"?" pts":""}`}</span></header>
    <div className={css.pairValues}><strong>{fmt(r.before)}{r.before!==null&&r.unit}</strong><strong>{fmt(r.after)}{r.after!==null&&r.unit}</strong></div>
    <div className={css.bars} aria-hidden="true">
     {r.before!==null&&<i data-cycle-bar="older" style={{width:r.before/r.max*100+"%"}}/>}
     {r.after!==null&&<i data-cycle-bar="newer" style={{width:r.after/r.max*100+"%"}}/>}
    </div>
   </div>)}
  </div>
  <small>Comparaison de deux relevés, pas une preuve de cause. — = non relevé. Les quantités de récolte, recettes et dépenses ne sont pas déduites de ces repères.</small>
 </details>;
}
