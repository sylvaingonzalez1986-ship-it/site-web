import "server-only";
import {projectKqBedIncidentNotices,projectKqBedPbi,type KqBedIncidentNotice,type KqBedPbiReading} from "@/lib/kq-bed-pbi-reading";
import {getKqRootDemandPermille,isKqPlantCheckpoint} from "@/lib/kq-plant-care";
import {getKqCultureEventWindow,isKqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import type {KqBedCultureObservation,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {createSupabaseServiceClient} from "./admin";
import {settleKqCultureCycles} from "./kanab-quest-culture-cycle-backend";
import {settleKqIncidents} from "./kanab-quest-incidents-backend";

export async function withKqBedPbi(userId:string,snapshot:KqMediumSnapshot,zoneId:string,settledClock?:Awaited<ReturnType<typeof settleKqCultureCycles>>):Promise<KqMediumSnapshot> {
 const soil=snapshot.livingSoil;
 if(!soil?.beds[zoneId]||!snapshot.zones.some(z=>z.id===zoneId&&z.running))return snapshot;
 let pbi:KqBedPbiReading={status:"unavailable"};
 let incidentNotices:KqBedIncidentNotice[]=[];
 let cultureObservation:KqBedCultureObservation|undefined;
 try{
  const clock=settledClock??await settleKqCultureCycles(userId);
  // The cutaway can still read nutrition if the independent PBI simulation fails.
  let refreshedIncidents=false;
  try{await settleKqIncidents(userId,clock);refreshedIncidents=true;}catch{/* PBI remains unavailable. */}
  const {data,error}=await createSupabaseServiceClient().from("kq_runs")
   .select("id, cycle:state->cultureCycle, plant:state->plantCare, rules:state->>rulesVersion, warehouse:state->warehouse->>version, incidentVersion:state->>incidentVersion, simulation:state->incidentSimulation").eq("user_id",userId).eq("warehouse_zone_id",zoneId)
   .eq("status","active").is("campaign_id",null).limit(2);
  if(!error&&data?.length===1){
   const row=data[0],at=Date.parse(clock.serverNow);
   if(isKqCultureCycle(row.cycle)&&Number.isFinite(at)&&Date.parse(row.cycle.plantedAt)<=at
    &&row.cycle.events.every(event=>!event.rootNitrogen||Date.parse(event.rootNitrogen.at)<=at)){
    cultureObservation={runId:row.id,cycle:row.cycle,at:clock.serverNow};
    const cycle=row.cycle;
    const next=cycle.events.findIndex(e=>e.status==="upcoming"&&e.kind!=="harvest");
    // Simulate the same opening as the engine, never expose the saved plant or mutate it.
    if(next>0&&row.rules==="3"&&row.warehouse==="2"&&!cycle.migratedAt&&!cycle.legacyStartedAt&&
      isKqPlantCheckpoint(row.plant,cycle)&&row.plant.zoneId===zoneId){
     try {
      const planned=getKqCultureEventWindow(cycle,next).opensAt;
      if(planned>at) cultureObservation.nextDemandPermille=getKqRootDemandPermille(cycle,row.plant,next,planned);
     }catch{/* An invalid historical projection must not hide an actual reading. */}
    }
   }
   if(refreshedIncidents&&row.incidentVersion==="1"){
    pbi=projectKqBedPbi(row.id,zoneId,row.simulation,soil.pbiWithdrawal===true,snapshot.zones.find(z=>z.id===zoneId)?.area);
    incidentNotices=projectKqBedIncidentNotices(zoneId,row.simulation);
   }
  }
 }catch{/* Leave the other observations usable. Unavailable is not an empty release list. */}
 return {...snapshot,livingSoil:{...soil,beds:{...soil.beds,[zoneId]:{...soil.beds[zoneId],pbi,...(cultureObservation?{cultureObservation}:{}),...(incidentNotices.length?{incidentNotices}:{})}}}};
}
