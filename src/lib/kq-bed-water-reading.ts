import type {KqBedHabitat} from "./kq-medium-recipes";

export const KQ_BED_WATER_LAYER_NAMES=["Surface","Milieu","Fond"] as const;
const gameIndex=(value:unknown):value is number=>
 typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100;
export function getKqBedWaterProfile(habitat:KqBedHabitat|undefined) {
 const water=habitat?.pockets?.water;
 if(!water||water.length!==3||!water.every(gameIndex)||
   !((habitat?.samples??0)>0||(habitat?.restSamples??0)>0))return null;
 return water;
}
const indexFormat=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
export function formatKqBedWaterIndex(value:number|null|undefined) {
 return gameIndex(value)?indexFormat.format(value):null;
}
export function describeKqBedWaterContrast(profile:ReturnType<typeof getKqBedWaterProfile>) {
 if(!profile)return null;
 const [top,,bottom]=profile;
 if(bottom-top>=20)return "Le fond est nettement plus humide que la surface.";
 if(top-bottom>=20)return "La surface est nettement plus humide que le fond.";
 return null;
}
