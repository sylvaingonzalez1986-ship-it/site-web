import {describe,expect,it} from "vitest";
import type {KqGameState} from "./kanab-quest-game";
import {advanceKqIncidents,closeKqIncidentsAtHarvest,createKqIncidentState,isKqIncidentState,
 seedKqIncident,type KqIncidentState} from "./kanab-quest-incidents";
import {kqQueueRunCare} from "./kanab-quest-incident-treatment";
import {projectKqBedPbi} from "./kq-bed-pbi-reading";

const key="00000000-0000-4000-8000-000000000033";
const target={zoneId:"A",x:0,y:0};
const run=(sim:KqIncidentState)=>({
 warehouse:{version:2,zoneId:"A",zones:[{id:"A",active:true,width:1,height:1}]},
 stageIndex:1,cultureCycle:{stage:"growth"},incidentSimulation:sim,rulesVersion:3,incidentVersion:1,
}) as unknown as KqGameState;
type Code="CARE-ORIUS"|"CARE-STRATIOLAELAPS";
const tick=(s:KqIncidentState,d:number)=>advanceKqIncidents(s,d,[]);
const release=(code:Code,day:number,focus=true)=>{
 const init=createKqIncidentState(0);
 const start=focus?seedKqIncident(init,{id:"f",zoneId:"A",cause:code==="CARE-ORIUS"?"THRIPS":"SCIARIDS",day:0}):init;
 return kqQueueRunCare(run(tick(start,day)),code,key,target)!;
};
const flowers=(s:KqIncidentState)=>({...s,pbiCohorts:s.pbiCohorts!.map(c=>({...c,companionFlowers:true as const}))});

describe("Lâchers et foyers résiduels du bac",()=>{
 it.each([
  ["CARE-ORIUS",24,[16,8,0],4,7],["CARE-STRATIOLAELAPS",2,[0,0,0],0,5],
 ] as const)("%s réduit le reste du foyer d'origine une fois par jour",(code,remaining,curve,loss,lastDay)=>{
  const paid=release(code,2),due=tick(paid,4);
  expect(due.incidents[0].pressure).toBe(remaining);
  expect([5,6,7].map(d=>tick(due,d).incidents[0].pressure)).toEqual(curve);
  const controlled=tick(paid,7);
  expect(controlled).toEqual(tick(JSON.parse(JSON.stringify(tick(due,5))),7));
  expect(controlled.incidents[0].permanent.yieldLoss).toBe(loss);
  expect(controlled.pbiCohorts![0].population?.births).toBe(0);
  expect(isKqIncidentState(controlled)).toBe(true);
  expect(tick(controlled,56).incidents[0].pressure).toBe(0);
  expect(projectKqBedPbi("run","A",controlled,true,1)).toMatchObject({releases:[{life:{lastPursuitDay:lastDay}}]});
  const late=tick(release(code,4),12);
  expect(late.incidents[0].pressure).toBeGreaterThan(24);
  expect(late.pbiCohorts![0].lastPursuitDay).toBeUndefined();
  expect(tick(release(code,1),3).incidents[0].pressure).toBe(0);
 });
 it("ne traite ni une ancienne sauvegarde ni un groupe retiré ou privé de rations",()=>{
  const due=tick(release("CARE-STRATIOLAELAPS",2),4);
  const old={...due,pbiCohorts:due.pbiCohorts!.map(c=>({...c,pursuitVersion:undefined}))};
  const empty={...due,preyV1:due.preyV1!.map(p=>({...p,remaining:0}))};
  const removed={...due,pbiCohorts:due.pbiCohorts!.map(c=>({...c,endedDay:4,parentEndedDay:4,energy:0,endReason:"removed" as const}))};
  for(const s of [old,empty,removed,closeKqIncidentsAtHarvest(due)]){
   expect(isKqIncidentState(s)).toBe(true);
   expect(tick(s,5).incidents[0].pressure).toBe(11);
  }
  expect(tick(due,5).preyV1![0].remaining).toBe(0);
 });
 it("limite le suivi au foyer compatible et aux trois jours suivant le bilan",()=>{
  const base=seedKqIncident(createKqIncidentState(0),{id:"a",zoneId:"A",cause:"THRIPS",day:0});
  const two=seedKqIncident(base,{id:"b",zoneId:"A",cause:"SCIARIDS",day:0});
  const shared=kqQueueRunCare(run(tick(two,2)),"CARE-ORIUS",key,target)!;
  const next=tick(shared,5);
  expect(isKqIncidentState(next)).toBe(true);
  expect(next.incidents.map(f=>f.pressure)).toEqual([16,64]);
  const late=tick(release("CARE-ORIUS",3),8);
  const small={...late,incidents:late.incidents.map(f=>({...f,pressure:5}))};
  expect(isKqIncidentState(small)).toBe(true);
  expect(tick(small,9).incidents[0].pressure).toBe(22);
  expect(isKqIncidentState({...small,pbiCohorts:small.pbiCohorts!.map(c=>({...c,lastPursuitDay:5}))})).toBe(false);
 });
 it("ne cumule pas la chasse et une nouvelle dose au même bilan",()=>{
  const due=tick(release("CARE-ORIUS",2),4);
  const twice=kqQueueRunCare(run(due),"CARE-ORIUS",key.slice(0,-1)+"4",target)!;
  const settled=tick(twice,6);
  expect(settled.pbiCohorts![0].lastPursuitDay).toBe(5);
  expect(settled.interventions[1].effect).toBe("effective");
  expect(settled.incidents[0].pressure).toBe(0);
 });
 it("les fleurs soutiennent les adultes d’Orius sans servir de proie ou de protection",()=>{
  const plain=release("CARE-ORIUS",0,false);
  const backed=flowers(plain);
  expect(isKqIncidentState(backed)).toBe(true);
  expect(tick(plain,5).pbiCohorts![0].endedDay).toBe(5);
  expect(tick(backed,2).pbiCohorts![0]).toMatchObject({energy:62,fedDays:0});
  expect(tick(backed,6).pbiCohorts![0]).toMatchObject({endedDay:6,population:{births:0}});
  expect(tick(backed,6).preyV1).toBeUndefined();
  expect(kqQueueRunCare(run(backed),"CARE-ORIUS",key,target)).toBe(backed);
  expect(projectKqBedPbi("run","A",backed,true,1)).toMatchObject({releases:[{life:{flowerSupportUntil:2}}]});
  const seed={id:"new",zoneId:"A",cause:"THRIPS" as const,day:1};
  const after=seedKqIncident(tick(backed,1),seed);
  expect(tick(after,12).incidents).toEqual(tick(seedKqIncident(createKqIncidentState(1),seed),12).incidents);
  expect(isKqIncidentState(flowers(release("CARE-STRATIOLAELAPS",0)))).toBe(false);
 });
});
