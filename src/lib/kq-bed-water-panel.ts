import type {KqWarehouseCareNeed} from "./kanab-quest-warehouse-care";
import type {KqBedHabitat,KqZoneOlla} from "./kq-medium-recipes";
import {getKqBedWaterProfile} from "./kq-bed-water-reading";
import {hasActiveIrrigationCare} from "./kq-warehouse-care-presentation";

const valid = (value?:number|null) => typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100?value:null;

// Display only. The existing care quote checks the actual dose, access and labour.
export function getKqBedWaterPanel(zoneId:string, running:boolean, habitat:KqBedHabitat|undefined, reading?:KqWarehouseCareNeed){
 const need=running&&reading?.zoneId===zoneId?reading:undefined;
 const water=valid(habitat?.water)??valid(need?.waterPercent);
 const target=running?valid(need?.targetPercent):72;
 const state=!running?"rest":hasActiveIrrigationCare(need)?"pending":
  need?.status??(habitat?.dryNow?"care":"unknown");
 const manual=state==="watch"||state==="care";
 const caption=state==="rest"?"Bac au repos":state==="pending"?"Soin en cours ou prévu":
  state==="excess"?"Trop humide":state==="good"?"Humidité suffisante":state==="watch"?"À surveiller":
  state==="care"?"Sol sec":water==null?"Relevé indisponible":"Relevé du bac";
 return {water,target,state,manual,caption,profile:getKqBedWaterProfile(habitat)};
}

export function getKqOllaVolume(jar:KqZoneOlla){
 const capacity=jar.litres*jar.units*1000;
 if(!Number.isSafeInteger(capacity)||capacity<=0||!Number.isFinite(jar.remainingMl))return null;
 const stored=Math.max(0,Math.min(capacity,jar.remainingMl));
 return {stored,capacity,missing:capacity-stored};
}
