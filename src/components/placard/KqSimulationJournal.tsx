import {getKqCultureEventLabel} from "./KqCultureTimeline";
import {getKqStageDisplayName,type KqGameState} from "@/lib/kanab-quest-game";
import {KqRootNitrogenStatus} from "./KqRootNitrogenStatus";
import styles from "./KanabQuestDicePrototype.module.css";

/** No scenario, dice result or hidden diagnosis is part of this presentation. */
export function KqSimulationJournal({state}:{state:KqGameState}){
 const days=state.cultureCycle?.events;
 return <section aria-label="Relevés de la simulation" data-simulation-journal>
  {state.history.length?<ol className={styles.cultureHistory}>{state.history.map((entry,index)=>{
   const data=entry.observation?.measurement;
   const event=days?.[index];
   return <li key={entry.stage+index}><span><strong>{event?getKqCultureEventLabel(event.kind):getKqStageDisplayName(entry.stage)}</strong>
    <small>{entry.expired?"Fenêtre passée sans relevé":data?"Mesures enregistrées":"Pas de mesures détaillées enregistrées"}</small></span>
    {data&&<span>{data.vitality!==null&&<small>Santé : {data.vitality}/100</small>}
     {data.waterPercent!==null&&<small>Réserve d’eau : {data.waterPercent} %</small>}
     {data.appliedYieldLossPercent!==null&&data.appliedYieldLossPercent>0&&<small>Pertes constatées : {data.appliedYieldLossPercent} %</small>}</span>}
    {event?.rootNitrogen&&<KqRootNitrogenStatus reading={event.rootNitrogen} compact/>}
    {event?.rootPK&&(["p","k"] as const).map(mineral=><KqRootNitrogenStatus key={mineral} reading={event.rootPK![mineral]} mineral={mineral} compact/>)}
    {event?.rootMg&&<KqRootNitrogenStatus reading={event.rootMg} mineral="mg" compact/>}
   </li>;
  })}</ol>:<p>Aucun relevé de culture enregistré pour le moment.</p>}
 </section>;
}
export function KqSimulationAlerts({state,archive,onCare,mineralsOnly=false}:{state:KqGameState;archive?:boolean;onCare?:()=>void;mineralsOnly?:boolean}){
 const incidents=state.incidentView?.observations??[];
 const nitrogen=archive?undefined:state.cultureCycle?.events[state.stageIndex]?.rootNitrogen;
 const pk=archive?undefined:state.cultureCycle?.events[state.stageIndex]?.rootPK;
 const pkAlerts=pk?(["p","k"] as const).filter(mineral=>pk[mineral].status!=="covered"&&pk[mineral].status!=="access-limited"):[];
 const nitrogenAlert=nitrogen&&nitrogen.status!=="covered"?nitrogen:undefined;
 const mg=archive?undefined:state.cultureCycle?.events[state.stageIndex]?.rootMg;
 const mgAlert=mg&&mg.status!=="covered"&&mg.status!=="access-limited"?mg:undefined;
 const zoneId=state.warehouse?.zoneId;
 const rows=(mineralsOnly?[]:incidents).filter(o=>(!zoneId||zoneId===o.zoneId)&&(archive||o.stage!=="controlled"))
  .sort((a,b)=>b.appearedDay-a.appearedDay).slice(0,archive?12:3);
 if(!rows.length&&!nitrogenAlert&&!pkAlerts.length&&!mgAlert)return null;
 return <section className={`${styles.cultureSheet} ${!archive?styles.farmAlerts:""}`} aria-label="Événements de la simulation" data-simulation-alerts>
  <h3>{archive?"Incidents relevés dans la zone":mineralsOnly?"Signes nutritifs":"Signes à surveiller"}</h3>
  {nitrogenAlert&&<KqRootNitrogenStatus reading={nitrogenAlert} visual={!archive}/>}
  {pkAlerts.map(mineral=><KqRootNitrogenStatus key={mineral} reading={pk![mineral]} mineral={mineral} visual={!archive}/>)}
  {mgAlert&&<KqRootNitrogenStatus reading={mgAlert} mineral="mg" visual={!archive}/>}
  {rows.length>0&&<ul>{rows.map(o=><li key={o.id}><strong>Jour {o.appearedDay}</strong> · {o.symptoms.at(-1)??"Signe à examiner."}
   {o.awaitingEffect&&<small> · Soin en cours</small>}{o.stage==="controlled"&&<small> · Incident maîtrisé</small>}
  </li>)}</ul>}
  {onCare&&<button type="button" className={styles.primaryButton} onClick={onCare}>Voir les soins</button>}
 </section>;
}
