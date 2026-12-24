import {KQ_DIAL_MINERALS,KQ_DIAL_STATUS,type KqDialReadings} from "./kq-bed-nutrient-dial";

/** Present all recorded concerns together. The underlying priority and actions are unchanged. */
export function getKqDashboardNutritionNotice(readings:KqDialReadings,notice?:string){
 if(!notice||notice==="Cadrans : état actuel du bac")return notice;
 const concerns=(["deficient","access-limited","short"] as const).flatMap(status=>{
  const minerals=KQ_DIAL_MINERALS.filter(({id})=>readings[id]?.status===status);
  return minerals.length ? [KQ_DIAL_STATUS[status]+" : "+minerals.map(m=>m.symbol).join(", ")] : [];
 });
 return concerns.length>1 ? concerns.join(" · ") : notice;
}
