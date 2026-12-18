import {describe,expect,it} from "vitest";
import {advanceKqIncidents,closeKqIncidentsAtHarvest,createKqIncidentState,isKqIncidentState,
 queueKqIncidentIntervention,queueKqUnfocusedIntervention,seedKqIncident,type KqIncidentState} from "./kanab-quest-incidents";
import {projectKqBedPbi} from "./kq-bed-pbi-reading";
import type {KqPbiCohort} from "./kq-pbi-cohort";

const key=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const tick=(s:KqIncidentState,day:number)=>advanceKqIncidents(s,day,[]);
const release=(s:KqIncidentState,id:string,n:number)=>queueKqIncidentIntervention(s,{id:key(n)+":"+id,incidentId:id,action:"CARE-ORIUS"});
const cohort=(s:KqIncidentState,n:number)=>s.pbiCohorts!.find(c=>c.receipt===key(n))!;
const patchPressure=(s:KqIncidentState,id:string,pressure:number):KqIncidentState=>({
 ...s,incidents:s.incidents.map(f=>f.id!==id?f:{...f,pressure,
  trend:pressure===0?"controlled":"worsening"}),
});
const seed=(pressure=97)=>{
 let state=createKqIncidentState(0);
 for(const id of ["A","B"]){
  state=seedKqIncident(state,{id:"focus-"+id,zoneId:id,cause:"THRIPS",day:0});
  state=patchPressure(state,"focus-"+id,pressure);
 }
 return state;
};
const clearBudget=(c:KqPbiCohort)=>{
 const legacy={...c};
 delete legacy.foodBudgetVersion;
 delete legacy.foodLimited;
 return legacy;
};
const legacy=(s:KqIncidentState)=>({...s,pbiCohorts:s.pbiCohorts?.map(clearBudget)});

describe("Rations fictives des lâchers PBI",()=>{
 it("a ration commune après règlement du soin : deux groupes ne doublent pas les proies",()=>{
  const one=release(seed(),"focus-A",1);
  const two=release(tick(one,3),"focus-A",2);
  const settled=tick(two,5),before=legacy(two);
  const control=tick(before,5);
  expect(settled.incidents).toEqual(control.incidents);
  expect(settled.interventions).toEqual(control.interventions);
  expect(settled.pbiCohorts?.filter(c=>c.foodLimited)).toHaveLength(1);
  const hungry=settled.pbiCohorts!.find(c=>c.foodLimited)!;
  expect(hungry.energy).toBeLessThan(control.pbiCohorts!.find(c=>c.receipt===hungry.receipt)!.energy);
  expect(tick(one,5).pbiCohorts?.every(c=>!c.foodLimited)).toBe(true);
  expect(isKqIncidentState(settled)).toBe(true);
  // New release's one receipt is reused; no extra treatment/feeding on reload.
  expect(release(settled,"focus-A",2)).toBe(settled);
  expect(tick(settled,5)).toBe(settled);
  expect(tick(JSON.parse(JSON.stringify(tick(two,4))),10)).toEqual(tick(two,10));
  const view=JSON.stringify(projectKqBedPbi("run","A",settled));
  expect(view).toContain('"foodLimited":true');
  expect(view).not.toMatch(/THRIPS|pressure|focus-A|foodBudgetVersion/);
  expect(isKqIncidentState(closeKqIncidentsAtHarvest(settled))).toBe(true);
 });
 it("la part refusée change de groupe suivant le jour, pas suivant l'ordre des reçus",()=>{
  const two=release(tick(release(seed(),"focus-A",1),3),"focus-A",2);
  // Deux faibles relevés successifs, même foyer déjà réglé, pour isoler l'ordre.
  const day5=tick(two,5);
  const day6=tick(patchPressure(day5,"focus-A",10),6);
  const limited=(s:KqIncidentState)=>s.pbiCohorts!.find(c=>c.foodLimited)?.receipt;
  expect(limited(day5)).toBeDefined();
  expect(limited(day6)).toBeDefined();
  expect(limited(day6)).not.toBe(limited(day5));
  const shuffled={...two,pbiCohorts:[...two.pbiCohorts!].reverse(),interventions:[...two.interventions].reverse()};
  expect(tick(shuffled,5).pbiCohorts!.sort((a,b)=>a.receipt.localeCompare(b.receipt)))
    .toEqual([...day5.pbiCohorts!].sort((a,b)=>a.receipt.localeCompare(b.receipt)));
 });
 it("un autre bac nourri séparément et un autre foyer ne ressuscite pas la cohorte",()=>{
  const first=release(release(seed(),"focus-A",1),"focus-B",3);
  const two=release(tick(first,3),"focus-A",2);
  const local=tick(two,5),beside=tick(first,5);
  expect(cohort(local,3)).toEqual(cohort(beside,3));
  expect(projectKqBedPbi("run","B",local)).toEqual(projectKqBedPbi("run","B",beside));
  const cleared=seedKqIncident(patchPressure(local,"focus-A",0),{id:"new-A",zoneId:"A",cause:"THRIPS",day:5});
  const end=tick(cleared,12);
  for(const n of [1,2])expect(cohort(end,n)).toMatchObject({endedDay:expect.any(Number),endReason:"resources"});
 });
 it("un lâcher à l'aveugle et un foyer éteint n'ouvrent aucun nouveau droit de protection",()=>{
  const empty=createKqIncidentState(0);
  const blind=queueKqUnfocusedIntervention(empty,{id:key(4),action:"CARE-ORIUS",target:{zoneId:"A",x:0,y:0}});
  const later=seedKqIncident(blind,{id:"hidden",zoneId:"A",cause:"THRIPS",day:0});
  const arrived=tick(later,6);
  expect(arrived.incidents).toEqual(tick({...later,unfocusedInterventions:undefined,pbiCohorts:undefined},6).incidents);
  expect(cohort(arrived,4)).toMatchObject({endReason:"resources"});
  expect(cohort(arrived,4)).not.toHaveProperty("foodLimited");
  const early=release(seed(1),"focus-A",1);
  const stopped=tick(early,2);
  expect(stopped.incidents.find(i=>i.zoneId==="A")?.pressure).toBe(0);
  expect(cohort(stopped,1).fedDays).toBe(0);
  expect(cohort(tick(legacy(early),2),1).fedDays).toBe(1);
 });
 it("un état déjà enregistré sans version conserve les anciens résultats",()=>{
  const old=legacy(release(tick(release(seed(),"focus-A",1),3),"focus-A",2));
  expect(isKqIncidentState(old)).toBe(true);
  const next=tick(old,5);
  expect(next.pbiCohorts?.map(c=>c.fedDays)).toEqual([4,1]);
  expect(next.pbiCohorts?.every(c=>!c.foodBudgetVersion&&!c.foodLimited)).toBe(true);
 });
});

it("épuise les proies du foyer malgré une pression persistante, sans rouvrir le stock à la reprise",()=>{
 const opening=tick(release(seed(),"focus-A",1),2);
 const pool=opening.preyV1![0];
 expect(pool.remaining).toBe(pool.initial-1);
 const scarce={...opening,preyV1:[{...pool,remaining:1}]};
 const empty=tick(scarce,3);
 expect(empty.preyV1![0].remaining).toBe(0);
 const hungry=tick(JSON.parse(JSON.stringify(empty)),4);
 expect(hungry).toEqual(tick(scarce,4));
 expect(hungry.incidents[0].pressure).toBeGreaterThan(0);
 expect(cohort(hungry,1).energy).toBeLessThan(cohort(empty,1).energy);
 expect(isKqIncidentState({...hungry,preyV1:[pool,pool]})).toBe(false);
 expect(isKqIncidentState({...hungry,preyV1:[{...pool,remaining:-1}]})).toBe(false);
});
