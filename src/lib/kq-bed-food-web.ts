/** C units per square metre. Inputs include the opening balance. Grazing,
 * deaths and droppings are cumulative transfers, never additional pools.
 * accessP is the current run's earned access ceiling, not delivered P. */
export type KqBedFoodWeb = {
  version: 1;
  bacteria?:[number,number,number];
  bacterialRespiration?:[number,number,number];
  feeding?:{at:string;grazed?:number;returned?:number;recycled?:number;fungi:[number,number,number];groups:Partial<Record<"epigeic"|"endogeic"|"anecic"|"woodlice"|"springtails",true>>};
  inputs: number;
  organic: number;
  soil: number;
  fungi: [number, number, number];
  dormant: number;
  fauna: number;
  residues: number;
  respired: number;
  host: number;
  symbiosis: number;
  exports: number;
  accessP: number;
  grazed: number;
  deaths: number;
  droppings: number;
};

export function isKqBedFoodWeb(value: unknown): value is KqBedFoodWeb {
  if (!value || typeof value !== "object") return false;
  const web = value as KqBedFoodWeb;
  if (web.version !== 1 || !Array.isArray(web.fungi) || web.fungi.length !== 3) return false;
  const {bacteria,bacterialRespiration}=web;
  if(bacteria!==undefined||bacterialRespiration!==undefined){
    if(!bacteria||!bacterialRespiration||!validLayers(bacteria,8)||!validLayers(bacterialRespiration,2))return false;
    if(bacteria.some((mass,i)=>bacterialRespiration[i]>(mass>=4?2:mass>0?1:0)))return false;
  }
  const pools = [web.organic, web.soil, ...web.fungi, ...(web.bacteria??[]), web.dormant, web.fauna,
    web.residues, web.respired, web.host, web.symbiosis, web.exports];
  return [...pools, web.inputs, web.accessP, web.grazed, web.deaths, web.droppings]
    .every(n => Number.isSafeInteger(n) && n >= 0)
    && pools.reduce((sum, n) => sum + n, 0) === web.inputs;
}

function validLayers(v:unknown,cap:number){
 return Array.isArray(v)&&v.length===3&&[0,1,2].every(i=>Number.isSafeInteger(v[i])&&v[i]>=0&&v[i]<=cap);
}

// kq_bed_feed consumes 1+2*growth C and respires 1+growth C in
// each fed layer. Growth caps are 3/2/1 in kq_bed_mycelium_step.
// An activity index, never a count of organisms or a soil health score.
export function kqMicrobialActivity(feeding:KqBedFoodWeb["feeding"],bacterial?:KqBedFoodWeb["bacterialRespiration"]){
 const costs=feeding?.fungi;
 const caps=[4,3,2];
 if(!Array.isArray(costs)||costs.length!==3||!caps.every((cap,i)=>{
  const c=costs[i];
  return c===0||(Number.isSafeInteger(c)&&c>0&&c%2===1&&c<=2*cap-1);
 }))return null;
 const respiration=costs.map(c=>c===0?0:(c+1)/2);
 const total=respiration.reduce((a,b)=>a+b,0);
 const layers=respiration.map((v,i)=>Math.round(v*100/caps[i]));
 if(!bacterial)return {score:Math.round(100*total/9),total,layers};
 if(!validLayers(bacterial,2))return null;
 const sum=total+bacterial.reduce((a,b)=>a+b,0);
 return {score:Math.round(100*sum/15),total:sum, fungal:layers,bacterial:bacterial.map(v=>50*v),
  layers:respiration.map((v,i)=>Math.round(100*(v+bacterial[i])/(caps[i]+2)))};

}
