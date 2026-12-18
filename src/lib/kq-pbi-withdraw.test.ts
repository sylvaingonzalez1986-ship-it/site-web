import {describe,expect,it} from "vitest";
import {describeKqBedPbiEnd,projectKqBedPbi} from "./kq-bed-pbi-reading";
import {advanceKqIncidents,closeKqIncidentsAtHarvest,createKqIncidentState,isKqIncidentState,
 queueKqIncidentIntervention,seedKqIncident} from "./kanab-quest-incidents";
import {parseKqMediumRequest} from "./kq-medium-recipes";

const key="00000000-0000-4000-8000-000000000033";
const req="00000000-0000-4000-8000-000000000034";
const basic=seedKqIncident(createKqIncidentState(0),{id:"f",zoneId:"A",cause:"THRIPS",day:0});
const focus={...basic,incidents:basic.incidents.map(f=>({...f,pressure:97}))};
const queued=queueKqIncidentIntervention(focus,{id:key+":f",incidentId:"f",action:"CARE-ORIUS"});
const settled=advanceKqIncidents(queued,18,[]);
const read=(state:unknown,available=true)=>projectKqBedPbi("run","A",state,available);
describe("Retirer seulement un lâcher confirmé de la coupe",()=>{
 it("ne donne la clé qu'à un vrai lâcher vivant et déjà réglé",()=>{
  expect(read(queued)).not.toHaveProperty("releases.0.withdrawalKey");
  expect(read(settled,false)).not.toHaveProperty("releases.0.withdrawalKey");
  expect(read(settled)).toMatchObject({releases:[{withdrawalKey:key,visible:true,effect:"effective"}]});
  expect(projectKqBedPbi("run","B",settled,true)).toEqual({status:"current",releases:[]});
  expect(read({...settled,pbiCohorts:undefined})).not.toHaveProperty("releases.0.withdrawalKey");
 });
 it("relit le format exact du serveur : plus de présence, reçu et effet historique préservés",()=>{
  const {pbiCohorts}=settled;
  const persisted=JSON.parse(JSON.stringify({...settled,pbiCohorts:pbiCohorts?.map(c=>({...c,foodLimited:undefined,
    energy:0,endedDay:settled.day,parentEndedDay:c.parentEndedDay??settled.day,broodEnergy:0,endReason:"removed"}))}));
  expect(isKqIncidentState(persisted)).toBe(true);
  const reopened=read(persisted);
  expect(reopened).toMatchObject({releases:[{id:`pbi:run:${key}`,visible:false,effect:"effective",life:{endReason:"removed",endedDay:18}}]});
  if(reopened.status!=="current")throw new Error("Unreopenable group");
  expect(describeKqBedPbiEnd(reopened.releases[0])).toBe("Retiré du bac à J18");
  expect(reopened.releases[0]).not.toHaveProperty("withdrawalKey");
  const next=advanceKqIncidents(persisted,19,[]);
  expect(next.pbiCohorts).toEqual(persisted.pbiCohorts);
  expect(next.interventions).toEqual(settled.interventions);
  expect(next.incidents).toEqual(advanceKqIncidents({...settled,pbiCohorts:undefined},19,[]).incidents);
  expect(closeKqIncidentsAtHarvest(next).pbiCohorts).toEqual(persisted.pbiCohorts);
 });
 it("n'accepte qu'une zone, révision et clé de groupe",()=>{
  const op={zoneId:"A",requestKey:req,releaseKey:key,expectedRevision:9,action:"bed-pbi-withdraw"};
  expect(parseKqMediumRequest(op)).toEqual({requestKey:req,command:{zoneId:"A",releaseKey:key,expectedRevision:9,action:"bed-pbi-withdraw"}});
  for(const payload of [{releaseKey:"Orius"},{expectedRevision:0},{individualId:2},{runId:req},{expectedMinutes:0},{endReason:"age"}]){
   expect(parseKqMediumRequest({...op,...payload})).toBeNull();
  }
 });
});
