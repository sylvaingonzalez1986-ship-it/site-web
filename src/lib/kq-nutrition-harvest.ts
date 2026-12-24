import type {KqCultureCycle,KqCultureEvent} from "./kanab-quest-culture-cycle";

function readings(event:KqCultureEvent) {
 return [event.rootNitrogen,event.rootPK?.p,event.rootPK?.k,event.rootMg];
}

/** Up to half a point per element. A water/air restriction has already
 * reduced uptake capacity and must not also count as missing minerals. */
function confirmedLoss(event:KqCultureEvent) {
 return readings(event).reduce((loss,r)=>{
  if(!r?.deficiencyActive||r.status!=="deficient"||r.demand<=0)return loss;
  const capacity=Math.min(r.demand,r.accessLimit??r.demand);
  return loss+0.5*Math.max(0,capacity-r.taken)/r.demand;
 },0);
}

/** Server-stamped at sowing. V1 and unversioned harvests keep their rules.
 * V2 sums the four measured stages before rounding, irrespective of how
 * many times the player opens a reading or resumes the game. */
export function getKqNutritionHarvest(candidate:KqCultureCycle|undefined) {
 const version=candidate?.rootHarvestVersion;
 if(candidate?.rootNitrogenVersion!==1||(version!==1&&version!==2))return {stages:0,lossPercent:0};
 const events=candidate.events.slice(0,4).filter(event=>event.openedAt
  &&readings(event).some(r=>r?.status==="deficient"&&r.deficiencyActive));
 const stages=events.length;
 if(version===1)return {stages,lossPercent:Math.min(4,stages*2)};
 const points=events.reduce((sum,event)=>sum+confirmedLoss(event),0);
 return {stages,lossPercent:Math.min(4,Math.round(points*10+1e-9)/10)};
}
