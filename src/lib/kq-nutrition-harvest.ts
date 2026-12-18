import type {KqCultureCycle,KqCultureEvent} from "./kanab-quest-culture-cycle";

function confirmed(event:KqCultureEvent) {
 return [event.rootNitrogen,event.rootPK?.p,event.rootPK?.k,event.rootMg]
  .some(reading=>reading?.status==="deficient"&&reading.deficiencyActive);
}

/** Balancing rule for Kanab Quest, not a crop-yield model. Measured stages
 * count even if the player missed the UI window. No penalty for unavailable
 * readings or root access already impeded by water/air. */
export function getKqNutritionHarvest(candidate:KqCultureCycle|undefined) {
 if(candidate?.rootHarvestVersion!==1||candidate.rootNitrogenVersion!==1)return {stages:0,lossPercent:0};
 const stages=candidate.events.slice(0,4).filter(event=>event.openedAt&&confirmed(event)).length;
 return {stages,lossPercent:Math.min(4,stages*2)};
}
