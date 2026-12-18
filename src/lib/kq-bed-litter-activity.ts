import type {KqLivingBed} from "./kq-medium-recipes";
import type {KqBedDetritivore} from "./kq-bed-nutrient-route";

/** The same recorded behavior feeds the litter panel and the replay.
 * Colony size is not evidence of activity. The replay still needs a measured
 * change of the same cover before illustrating a gesture.
 */
export function getKqBedLitterActivity(bed: Pick<KqLivingBed,"colonies"|"mulch"|"mulchNutrients">) {
 const {colonies,mulch,mulchNutrients}=bed;
 const habitat=colonies?.habitat;
 const woodlice=habitat?.arthropodLife?.woodlice;
 const observe=(group:"woodlice"|"epigeic",release:unknown)=>{
  const state=colonies?.observation?.[group];
  return !state||state==="tracked"||(state==="introduced"&&!!release);
 };
 const eligible=!!mulch&&mulch.code!=="jute"&&!!mulchNutrients?.layer;
 const readWoodlice=woodlice?.animals.filter(a=>observe("woodlice",a.release));
 const actors: KqBedDetritivore[]=[];
 if(eligible){
  for(const a of readWoodlice??[]){
   if(a.activity==="fragment")actors.push({id:`woodlice:${a.id}`,kind:"woodlice"});
  }
  // mulchFast alone can be caused by active springtails, not surface worms.
  if(colonies?.mulchFast&&colonies.worms.points>=3&&habitat?.active&&habitat.pressure==="none"){
   const worm=habitat.wormLife?.epigeic?.animals.find(a=>observe("epigeic",a.release)&&a.stage==="adult"&&a.health>0);
   if(worm)actors.unshift({id:`epigeic:${worm.id}`,kind:"worms"});
  }
 }
 const woodlouseState=!eligible?"not-observed"
  :actors.some(a=>a.kind==="woodlice")?"fragment"
  :readWoodlice?.length&&readWoodlice.every(a=>a.activity==="refuge")?"refuge"
  :"not-observed";
 return {actors,woodlouseState};
}
