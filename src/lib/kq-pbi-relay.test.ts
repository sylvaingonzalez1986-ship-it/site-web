import {describe,expect,it} from "vitest";
import {advanceKqIncidents,closeKqIncidentsAtHarvest,createKqIncidentState,isKqIncidentState,
 queueKqIncidentIntervention,queueKqUnfocusedIntervention,seedKqIncident,type KqIncidentState} from "./kanab-quest-incidents";
import {projectKqBedPbi} from "./kq-bed-pbi-reading";
import {KQ_PBI_RELAY_PRESSURE} from "./kq-pbi-cohort";

const key=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const tick=(s:KqIncidentState,n:number)=>advanceKqIncidents(s,n,[]);
const release=(s:KqIncidentState,id:string,action:string,n=1)=>queueKqIncidentIntervention(s,{id:key(n)+":"+id,incidentId:id,action});
const legacy=(s:KqIncidentState)=>({...s,pbiCohorts:s.pbiCohorts?.map(({relayEnabled:_,...c})=>c)});
const pressure=(s:KqIncidentState,id="focus")=>s.incidents.find(i=>i.id===id)!.pressure;
const cases=[
 {action:"CARE-ORIUS",cause:"THRIPS",firstRelay:16},
 {action:"CARE-STRATIOLAELAPS",cause:"SCIARIDS",firstRelay:14},
] as const;
describe.each(cases)("$action, relay of the established descendants",({action,cause,firstRelay})=>{
 function seed(){
  let s=createKqIncidentState(0);
  for(const [id,zoneId] of [["focus","A"],["neighbor","B"]])s=seedKqIncident(s,{id,zoneId,cause,day:0});
  return {...s,incidents:s.incidents.map(i=>({...i,pressure:97}))};
 }
 it("holds the same paid intervention and limits the relief to the verified focus",()=>{
  const paid=release(seed(),"focus",action),control=legacy(paid);
  const ahead=tick(paid,firstRelay-1);
  expect(ahead.incidents).toEqual(tick(control,firstRelay-1).incidents);
  const settled=tick(paid,firstRelay),without=tick(control,firstRelay);
  expect(pressure(settled)).toBe(pressure(without)-KQ_PBI_RELAY_PRESSURE);
  expect(pressure(settled,"neighbor")).toBe(pressure(without,"neighbor"));
  expect(settled.interventions).toEqual(without.interventions);
  expect(settled.pbiCohorts?.[0].lastRelayDay).toBe(firstRelay);
  expect(isKqIncidentState(settled)).toBe(true);
  expect(tick(JSON.parse(JSON.stringify(ahead)),firstRelay)).toEqual(settled);
  const view=projectKqBedPbi("run","A",settled);
  expect(view).toMatchObject({releases:[{effect:"effective",life:{lastRelayDay:firstRelay}}]});
  expect(projectKqBedPbi("run","B",settled)).toEqual({status:"current",releases:[]});
  expect(JSON.stringify(view)).not.toMatch(/THRIPS|SCIARIDS|pressure|focus/);
 });
 it("caps overlapping descendants and never suppresses a paid intervention",()=>{
  const paid=release(tick(release(seed(),"focus",action),3),"focus",action,5);
  const two=tick(paid,firstRelay+3);
  const report=tick(two,firstRelay+4);
  const control=tick(legacy(two),firstRelay+4);
  expect(two.pbiCohorts).toHaveLength(2);
  expect(two.pbiCohorts?.every(c=>(c.broodProgress??0)>0)).toBe(true);
  expect(pressure(report)).toBe(pressure(control)-4);
  expect(report.pbiCohorts?.filter(c=>c.lastRelayDay===report.day)).toHaveLength(1);
  const dose=release(report,"focus",action,6);
  const due=tick(dose,dose.day+2);
  expect(due.pbiCohorts?.every(c=>c.lastRelayDay!==due.day)).toBe(true);
  expect(due.interventions.at(-1)?.effect).toBe("effective");
 });
 it("does not protect a blind release or a newly arrived focus after the linked one is gone",()=>{
  const blind=queueKqUnfocusedIntervention(seed(),{id:key(4),target:{zoneId:"A",x:0,y:0},action});
  const noTarget=tick(blind,firstRelay);
  expect(noTarget.incidents).toEqual(tick(seed(),firstRelay).incidents);
  expect(noTarget.pbiCohorts?.[0]).not.toHaveProperty("lastRelayDay");
  const mature=tick(release(seed(),"focus",action),firstRelay);
  const removed={...mature,incidents:mature.incidents.map(i=>i.id==="focus"?{...i,pressure:0,trend:"controlled" as const}:i)};
  const later=seedKqIncident(removed,{id:"new",zoneId:"A",cause,day:firstRelay});
  const after=tick(later,firstRelay+1);
  expect(pressure(after,"new")).toBe(pressure(tick(legacy(later),firstRelay+1),"new"));
  expect(after.pbiCohorts?.[0].lastRelayDay).toBe(firstRelay);
  expect(closeKqIncidentsAtHarvest(mature).pbiCohorts?.[0]).toMatchObject({endReason:"harvest",lastRelayDay:firstRelay});
  expect(tick(closeKqIncidentsAtHarvest(mature),firstRelay+1).pbiCohorts?.[0].lastRelayDay).toBe(firstRelay);
 });
});
