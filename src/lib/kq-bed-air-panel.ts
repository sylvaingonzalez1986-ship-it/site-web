import type {KqBedDosage,KqLivingBed} from "./kq-medium-recipes";

type AirIngredient={
 key:"base"|keyof KqBedDosage;
 label:string;
 amount:number;
 unit:"L"|"g";
};

function ingredients({mix,area,volumeMl}:KqLivingBed):AirIngredient[]{
 // A null recipe is a legacy bed filled with plain potting soil.
 if(mix===null&&Number.isFinite(volumeMl)&&volumeMl>0)
  return [{key:"base",label:"Terreau",amount:volumeMl/1000,unit:"L"}];
 if(!mix||!Number.isFinite(area)||area<=0)return [];
 const {base,dosage}=mix;
 const parts:AirIngredient[]=[
  {key:"base",label:"Terreau",amount:base,unit:"L"},
  {key:"structure",label:"Perlite / vermiculite",amount:dosage.structure,unit:"L"},
  {key:"compost",label:"Lombricompost",amount:dosage.compost,unit:"L"},
  {key:"verm",label:"Vermiculite",amount:dosage.verm,unit:"L"},
  {key:"biochar",label:"Biochar composté",amount:dosage.biochar,unit:"g"},
 ];
 return parts.filter(p=>Number.isFinite(p.amount)&&p.amount>0)
  .map(p=>({...p,amount:Math.round(p.amount*area*1000)/1000}));
}

const index=(n:number|null|undefined,max=100)=>
 typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=max?n:null;

// kq_bed_habitat_air floors the mix contribution at zero before adding tunnels.
const waterLoss=(base:number,water:number)=>Math.min(base,Math.round(Math.max(0,water-65)*1.5));

/** Snapshot plus independent previews at fixed gallery depths. No clock or game action. */
export function getKqBedAirPanel(bed:KqLivingBed,waterLevels:readonly number[]=[62,75,89,95]){
 const h=bed.colonies?.habitat;
 // kq_bed_habitat_summary already includes the bonus in airIndex. h.air counts bad readings.
 const score=index(h?.airIndex);
 const bonus=index(h?.wormAirBonus,6);
 const base=index(h?.structure)??(bed.mix===null?50:index(bed.mix?.profile.air));
 const water=index(h?.waterExact)??index(h?.water);
 const loss=base===null||water===null?null:waterLoss(base,water);
 const g=h?.galleries;
 const depths=g?[g.top,g.mid,g.deep] as const:null;
 const galleries=depths?.every(n=>Number.isInteger(n)&&index(n,24)!==null)?depths:null;

 // Old cycles can have a bonus but no tracked depths. The legacy age-based
 // calculation cannot be projected from this snapshot.
 const scenarios=base===null||!galleries?[]:waterLevels.filter(n=>index(n)!==null).map(water=>{
  const loss=waterLoss(base,water);
  // kq_bed_gallery_air uses integer division and a half-open water interval.
  const bonus=water>=42&&water<90?Math.floor((galleries[0]+galleries[1]+galleries[2])/12):0;
  return {water,base,loss,bonus,score:Math.min(100,base-loss+bonus)};
 });
 return {score,base,water,loss,bonus,galleries,scenarios,ingredients:ingredients(bed)};
}
