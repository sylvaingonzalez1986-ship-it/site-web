import {kqBedFlowerProfile,type KqBedFlowerProfile} from "./kq-bed-flower-profile";

/** Provenance describes a batch, never a recipe or a multiplier. */
export type KqHarvestOrigin = {
  source:"manual"|"campaign"|"staff"; zoneId:string; zoneName?:string;
  areaM2:number; soil?:KqBedFlowerProfile;
};

export function readKqHarvestOrigin(input:unknown):KqHarvestOrigin|undefined{
  if(!input||typeof input!=="object"||Array.isArray(input))return;
  const x=input as Partial<KqHarvestOrigin>;
  if((x.source!=="staff"&&x.source!=="campaign"&&x.source!=="manual")||
    typeof x.zoneId!=="string"||!x.zoneId.trim()||x.zoneId.length>80||
    typeof x.areaM2!=="number"||!Number.isSafeInteger(x.areaM2)||x.areaM2<1||x.areaM2>10000)return;
  const zoneName=typeof x.zoneName==="string"&&x.zoneName.trim()?x.zoneName.trim().slice(0,100):undefined;
  const soil=x.source==="manual"?kqBedFlowerProfile(x.soil,x.zoneId,x.areaM2):undefined;
  return {source:x.source,zoneId:x.zoneId,areaM2:x.areaM2,...(zoneName?{zoneName}:{}),...(soil?{soil}:{})};
}

export function formatKqHarvestOrigin(origin:KqHarvestOrigin|undefined){
  return origin ? `${origin.zoneName??origin.zoneId} · ${origin.areaM2} m²` : undefined;
}
