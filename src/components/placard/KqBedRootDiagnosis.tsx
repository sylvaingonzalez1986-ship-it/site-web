import {KQ_ROOT_CONDITION,type KqRootDiagnosis} from "@/lib/kq-bed-root-diagnosis";

export function KqBedRootDiagnosis({reading,onWater,compact}:{reading:KqRootDiagnosis;compact?:boolean;onWater?:()=>void}){
 const copy=KQ_ROOT_CONDITION[reading.condition];
 return <section aria-label="Lecture des racines" data-bed-root-diagnosis={reading.condition}>
  <strong>{copy.label}</strong>
  <p>{reading.phaseLabel} · Eau estimée autour des racines : {reading.water===null?"non relevée":`${reading.water}/100`} · Air du bac : {reading.air===null?"non relevé":`${reading.air}/100`}.</p>
  <p>{copy.action}</p>
  {reading.condition==="dry"&&onWater&&<button type="button" onClick={onWater}>Voir l’arrosage</button>}
  {compact?<>{reading.layers.length>0&&<p>Eau par couche · {reading.layers.join(" / ")} (sur 100)</p>}
   {reading.mulchGoal?.staged&&<p>Azote pour préserver la réserve · {reading.mulchGoal.available}/{reading.mulchGoal.target}</p>}</>:<details>
   <summary>D’où vient cette lecture ?</summary>
   <p>{reading.layers.length?`Eau par couche : ${reading.layers.join(" · ")} sur 100, de la surface au fond.`:"Pas de relevé par couche."} Les couches comptent différemment selon le stade des racines.</p>
   {reading.reserve!==null&&<p>Réserve générale du bac : {reading.reserve}/4.</p>}
   {reading.mulchGoal?.staged&&<p>Azote suivi : {reading.mulchGoal.available}/{reading.mulchGoal.target} points vers la préservation d’un point de réserve à la récolte. Ce n’est pas la demande actuelle de la plante.</p>}
   <small>Indices de jeu. Cette lecture de l’eau et de l’air ne diagnostique pas une carence.</small>
  </details>}
 </section>;
}
