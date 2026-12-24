import {Clock3,Droplets,Leaf,Scissors,Shovel,Sprout,Wallet,Worm,CheckCircle2,BookOpen} from "lucide-react";
import {describeKqBedTimelineEvent,kqBedDate} from "@/lib/kq-bed-timeline-reading";
import {kqBedJournalProgress,type KqBedJournalProgressEntry} from "@/lib/kq-bed-journal-progress";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {formatKqMulchTime} from "@/lib/kq-bed-mulch";
import type {KqBedTimeline} from "@/lib/kq-medium-recipes";
import css from "./KqBedJournalProgress.module.css";
function JournalIcon({kind}:{kind:string}){
 const props={size:20,"aria-hidden":true as const};
 if(kind==="water")return <Droplets {...props}/>;
 if(kind==="sow")return <Sprout {...props}/>;
 if(kind==="close")return <BookOpen {...props}/>;
 if(kind==="remove"||kind.includes("prune"))return <Scissors {...props}/>;
 if(kind==="introduce"||kind==="relocate")return <Worm {...props}/>;
 if(kind.includes("mulch"))return <Shovel {...props}/>;
 return <Leaf {...props}/>;
}
function Entry({entry}:{entry:KqBedJournalProgressEntry}){
 const {event,cost,water,worms,springtails,woodlice,passage,observed}=entry;
 const isBoundary=event.kind==="sow"||event.kind==="close";
 const automatic=event.kind==="basil-arrival-blocked";
 const title=describeKqBedTimelineEvent(event);
 return <article className={css.entry} data-journal-progress-event={event.kind}>
  <header className={css.heading}>
   <span className={css.icon}><JournalIcon kind={event.kind}/></span>
   <div><time dateTime={event.at}>{event.from&&kqBedDate(event.from)?kqBedDate(event.from)+" → ":""}{kqBedDate(event.at)}</time>
   <strong>{title}</strong></div>
  </header>
  <div className={css.stages}>
   {!isBoundary&&!automatic&&<div className={css.step} data-journal-cost-state={cost?"recorded":"unknown"}>
    <b>Coût enregistré</b>
    {cost?<div className={css.cost}><span><Wallet size={16} aria-hidden="true"/>{formatKqCash(cost.cents)}</span>
      <span><Clock3 size={16} aria-hidden="true"/>{formatKqMulchTime(cost.minutes)}</span></div>:<small>Non relevé dans ce journal</small>}
   </div>}
   <div className={css.step}><b><CheckCircle2 size={16} aria-hidden="true"/> {isBoundary?"Repère enregistré":automatic?"Événement enregistré":"Action enregistrée"}</b></div>
   <div className={css.step} data-journal-observed={observed}>
    <b>Relevé associé</b>
    {observed?<div className={css.measurements}>
     <span data-journal-measure="water"><Droplets size={15} aria-hidden="true"/><small>Eau</small><strong>{water===null?"—":water+"/100"}</strong></span>
     <span data-journal-measure="worms"><Worm size={15} aria-hidden="true"/><small>Vers</small><strong>{worms??"—"}</strong></span>
     <span data-journal-measure="springtails"><small>Collemboles</small><strong>{springtails??"—"}</strong></span>
     <span data-journal-measure="woodlice"><small>Cloportes</small><strong>{woodlice??"—"}</strong></span>
    </div>:<small>Pas de relevé associé</small>}
    {passage&&<details className={css.details}><summary>Voir les couches avant/après</summary>
     <div className={css.layers}>{passage.rows.map(row=><div key={row.name}><b>{row.name}</b><span>{row.before} → {row.after}/100</span>
      <div className={css.layerTracks} aria-hidden="true"><i style={{width:row.before+"%"}}/><i style={{width:row.after+"%"}}/></div></div>)}</div>
    </details>}
   </div>
  </div>
 </article>
}
export function KqBedJournalProgress({timeline}:{timeline?:KqBedTimeline}){
 const entries=kqBedJournalProgress(timeline);
 if(!entries.length)return <p>Aucun événement de sol enregistré pour ce bac.</p>;
 return <section className={css.progress} data-bed-timeline-events aria-label="Progression du bac">
  <header><h4>Mes derniers gestes</h4><small>{entries.length} repère{entries.length===1?"":"s"} enregistré{entries.length===1?"":"s"}</small></header>
  <ol className={css.eventList}><li><Entry entry={entries[0]}/></li></ol>
  {entries.length>1&&<details className={css.past}><summary>Gestes précédents · {entries.length-1}</summary>
   <ol className={css.eventList}>{entries.slice(1).map((entry,i)=><li key={entry.event.at+entry.event.kind+i}><Entry entry={entry}/></li>)}</ol></details>}
  <small className={css.explanation}>Relevés du jeu, pas une preuve de l’effet d’un geste. — signifie non relevé, pas zéro.</small>
 </section>;
}
