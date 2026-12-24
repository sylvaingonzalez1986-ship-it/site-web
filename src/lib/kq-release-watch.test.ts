import { describe, expect, it } from "vitest";
import { startKqGame } from "./kanab-quest-game";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { advanceKqIncidents, createKqIncidentState, queueKqIncidentIntervention, seedKqIncident } from "./kanab-quest-incidents";
import { publicKqIncidentRun } from "./kanab-quest-incident-run";
import { getKqCultureFollowup, getKqCultureVisibleClue } from "./kanab-quest-culture-followup";

const layout=createKqWarehouseStarter();
const zone={...layout.zones[0],active:true};
const warehouse=getKqWarehouseRunSnapshot({...layout,zones:[zone]},0,zone.id);
const start=startKqGame(119,{warehouse,careInvestigations:true});
const seeded=seedKqIncident(createKqIncidentState(1),{id:"f1",zoneId:zone.id,cause:"SCIARIDS",day:1});
const two=seedKqIncident(seeded,{id:"f2",zoneId:zone.id,cause:"THRIPS",day:1});
const release=(day:number)=>queueKqIncidentIntervention(advanceKqIncidents(two,day,[]),{
 id:"00000000-0000-4000-8000-000000000033:f1",incidentId:"f1",action:"CARE-STRATIOLAELAPS"
});
function state(day:number,at=3){
 return publicKqIncidentRun({...start,incidentVersion:1,incidentSimulation:advanceKqIncidents(release(at),day,[])});
}
describe("alerte de suivi après un lâcher",()=>{
 it("signale le seul foyer qui persiste puis s'aggrave sans divulguer la cause",()=>{
  const watch=state(5);
  expect(watch.incidentView?.observations.map(o=>o.afterRelease)).toEqual(["watch",undefined]);
  expect(watch.incidentSimulation).toBeUndefined();
  expect(watch.incidentView?.observations[0]).not.toHaveProperty("pressure");
  expect(watch.incidentView?.observations[0]).not.toHaveProperty("cause");
  const later=state(8);
  expect(later.incidentView?.observations[0].afterRelease).toBe("rising");
  expect(getKqCultureFollowup(later)?.label).toContain("progresse");
  expect(getKqCultureVisibleClue(later.incidentView)).toBe(later.incidentView?.observations[0].symptoms[0]);
 });
 it("n’alerte pas pendant l’attente, après extinction ou à la récolte",()=>{
  expect(state(4).incidentView?.observations[0].afterRelease).toBeUndefined();
  expect(state(4,1).incidentView?.observations[0].stage).toBe("controlled");
  expect(state(4,1).incidentView?.observations[0].afterRelease).toBeUndefined();
  const closed=publicKqIncidentRun({...start,stageIndex:5,incidentVersion:1,
   incidentSimulation:advanceKqIncidents(release(3),8,[])});
  expect(closed.incidentView?.observations[0].afterRelease).toBeUndefined();
 });
});
