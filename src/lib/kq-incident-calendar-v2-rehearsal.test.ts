import {describe,expect,it} from "vitest";
import {writeFileSync} from "node:fs";
import {getKqCareProduct} from "./kanab-quest-care";
import {startKqGame} from "./kanab-quest-game";
import {createKqWarehouseStarter,getKqWarehouseQuote,getKqWarehouseRunSnapshot} from "./kanab-quest-warehouse";
import {createKqIncidentCalendarV2} from "./kq-incident-calendar-v2";
import {createKqIncidentState,getKqIncidentZoneImpact,isKqIncidentState,kqIncidentProtectionBlocks,queueKqIncidentIntervention,type KqIncidentState} from "./kanab-quest-incidents";
import {kqSettledIncidentRuns,type KqLiveIncidentRun} from "./kanab-quest-incident-schedule";
import {publicKqIncidentRun} from "./kanab-quest-incident-run";
import {encodeKqSave,parseKqGameSave} from "./kanab-quest-persistence";
import {createKqIndoorIncidents} from "./supabase/kq-indoor-incidents";
import {KQ_FAST_GAME_DAY_MS} from "./kanab-quest-game-clock";

const end=60;
const start=1;
function makePlan(seed:number){
 const calendarV2=createKqIncidentCalendarV2(seed,start,end)!;
 const aphids=calendarV2.arrivals.find(a=>a.cause==="APHIDS");
 return {...createKqIncidentState(start),seedKey:seed,extendedSchedule:true as const,soilSchedule:true as const,nutritionNeedsEvidence:true as const,calendarV2,
  ...(aphids?{basilArrival:{day:aphids.day,at:new Date(Date.UTC(2026,6,aphids.day)).toISOString()}}:{})};
}
function runs(seed:number,near:boolean):KqLiveIncidentRun[]{
 const base=createKqWarehouseStarter();
 const zones=["north","east"].map((id,i)=>({...base.zones[0],id,name:id,x:i===0?1:near?3:8,y:1,width:1,height:1}));
 const plan=getKqWarehouseQuote({...base,zones}).nextState;
 return zones.map(({id},i)=>{
  const simulation=i===0?makePlan(seed):createKqIncidentState(start);
  const state={...startKqGame(500,{warehouse:getKqWarehouseRunSnapshot(plan,0,id),careInvestigations:true}),incidentVersion:1 as const,incidentSimulation:simulation};
  return {id,state,simulation,plantedDay:start,updatedAt:"fixture"};
 });
}
const advance=(r:KqLiveIncidentRun[],day:number)=>{
 const next=kqSettledIncidentRuns(r,day);
 return r.map((v,i)=>({...v,simulation:next[i].simulation,state:{...v.state,incidentSimulation:next[i].simulation}}));
};
const stateKey=(s:KqIncidentState)=>{const copy={...s};delete copy.recapFrom;return copy;};
const seedTwo=Array.from({length:500},(_,i)=>i).find(i=>makePlan(i).calendarV2.arrivals.length===2)!;
describe("Calendrier V2 du vrai moteur d’incidents",()=>{
 it("freezes distinct late arrivals, including when first focus is still active; daily equals catch-up",()=>{
  const initial=runs(seedTwo,true);
  const jumped=advance(initial,end);
  let live=initial;
  for(let day=2;day<=end;day++)live=advance(live,day);
  expect(live.map(r=>stateKey(r.simulation))).toEqual(jumped.map(r=>stateKey(r.simulation)));
  const plan=initial[0].simulation.calendarV2!;
  expect(jumped[0].simulation.calendarV2).toEqual(plan);
  for(const a of plan.arrivals)expect(jumped[0].simulation.incidents.some(i=>i.id==="north-"+a.day)).toBe(true);
  expect(jumped[1].simulation.calendarV2).toBeUndefined();
  const reversed=advance([...initial].reverse(),end).reverse();
  expect(reversed.map(r=>stateKey(r.simulation))).toEqual(jumped.map(r=>stateKey(r.simulation)));
  const reload=live.map(r=>({...r,simulation:parseKqGameSave(encodeKqSave(r.state))!.incidentSimulation!}));
  expect(reload.map(r=>stateKey(r.simulation))).toEqual(live.map(r=>stateKey(r.simulation)));
  expect(kqSettledIncidentRuns(reload,end)).toEqual([]);
  const visible=publicKqIncidentRun(reload[0].state);
  expect(visible).not.toHaveProperty("incidentSimulation");
  expect(JSON.stringify(visible)).not.toMatch(/calendarV2|seedKey|basilArrival/);
 });
 it("exposes only the current intensity of a newly seeded focus, never its secret plan",()=>{
  const seed=Array.from({length:500},(_,i)=>i).find(i=>makePlan(i).calendarV2.arrivals[0]?.initialPressure===30)!;
  const initial=runs(seed,false),arrival=initial[0].simulation.calendarV2!.arrivals[0];
  const at=advance(initial,arrival.day)[0],issue=at.simulation.incidents[0];
  expect(issue.pressure).toBe(30);expect(issue.permanent.yieldLoss).toBe(0);
  const publicView=publicKqIncidentRun(at.state).incidentView!;
  expect(publicView.observations[0].intensity).toBe("marked");
  expect(publicView.observations[0]).not.toHaveProperty("pressure");
  expect(JSON.stringify(publicView)).not.toMatch(/initialPressure|calendarV2|cause/);
 });
 it("does not inject future slots into old or deliberately quiet runs and never rerolls on reopening",()=>{
  const quietSeed=Array.from({length:100},(_,i)=>i).find(i=>makePlan(i).calendarV2.arrivals.length===0)!;
  const initial=runs(quietSeed,false),later=advance(initial,end);
  expect(later[0].simulation.incidents).toEqual([]);
  expect(later[0].simulation.calendarV2?.arrivals).toEqual([]);
  expect(later[1].simulation.incidents).toEqual([]);
  expect(isKqIncidentState(later[0].simulation)).toBe(true);
 });
 it("server-only creation keeps an exact single aphid appointment and default-off legacy intact",()=>{
  const origin="2026-07-01T00:00:00Z",plantedAt=Date.parse(origin);
  const options={calendarV2:true,harvestAt:plantedAt+59*KQ_FAST_GAME_DAY_MS};
  const seed=Array.from({length:500},(_,i)=>i).find(i=>createKqIncidentCalendarV2(i,1,60)!.arrivals.some(a=>a.cause==="APHIDS"))!;
  const legacy=createKqIndoorIncidents(origin,plantedAt,plantedAt,seed);
  expect(legacy.calendarV2).toBeUndefined();
  expect(createKqIndoorIncidents(origin,plantedAt,undefined,seed,options).calendarV2).toBeUndefined();
  const modern=createKqIndoorIncidents(origin,plantedAt,plantedAt,seed,options);
  const a=modern.calendarV2!.arrivals.find(a=>a.cause==="APHIDS")!;
  expect(modern.basilArrival).toMatchObject({day:a.day});
  expect(isKqIncidentState(modern)).toBe(true);
  expect(isKqIncidentState({...modern,basilArrival:undefined})).toBe(false);
  expect(createKqIndoorIncidents(origin,plantedAt,plantedAt,seed,options)).toEqual(modern);
 });
 it("applies existing protection to one precisely scheduled aphid slot only",()=>{
  const key=Array.from({length:3000},(_,i)=>i).find(i=>{
   const a=makePlan(i).calendarV2.arrivals.find(e=>e.cause==="APHIDS");
   return a&&kqIncidentProtectionBlocks(15,"companion-arrival-v1",a.draw,"north",a.day);
  })!;
  const initial=runs(key,false),a=initial[0].simulation.calendarV2!.arrivals.find(a=>a.cause==="APHIDS")!;
  const result=advance(initial,a.day);
  const protectedRun={...initial[0],basilEvidence:{day:a.day,eligible:true}};
  const blocked=advance([protectedRun,initial[1]],a.day);
  expect(result[0].simulation.incidents.some(i=>i.id==="north-"+a.day)).toBe(true);
  expect(blocked[0].simulation.incidents.some(i=>i.id==="north-"+a.day)).toBe(false);
  expect(blocked[0].simulation.basilArrival?.blocked).toBe(true);
  expect(blocked[0].simulation.calendarV2).toEqual(initial[0].simulation.calendarV2);
 });
});
const match={MITES:"CARE-PHYTOSEIULUS",APHIDS:"CARE-COCCINELLA",THRIPS:"CARE-ORIUS",SCIARIDS:"CARE-STRATIOLAELAPS",MILDEW:"airflow"} as const;
const alternative:Partial<Record<keyof typeof match,string[]>>={APHIDS:["CARE-APHIDIUS","CARE-CHRYSOPERLA","CARE-COCCINELLA"],THRIPS:["CARE-SWIRSKII","CARE-CHRYSOPERLA","CARE-ORIUS"]};
const cost=(action:string)=>getKqCareProduct(action)?.priceCents??0;
const frugal=(cause:keyof typeof match)=>[...(alternative[cause]??[match[cause]])].sort((a,b)=>cost(a)-cost(b)||a.localeCompare(b))[0];
type Policy="observe"|"interveneEarly"|"interveneLate"|"blind"|"isolate"|"budgetFirst"|"budgetLater"|"frugalEarly"|"interveneMiddle"|"frugalMiddle"|"adaptiveEarly";
const policies:Policy[]=["observe","interveneEarly","interveneLate","blind","isolate","budgetFirst","budgetLater","frugalEarly","interveneMiddle","frugalMiddle","adaptiveEarly"];
type Metric={loss:number;quality:number;stress:number;pressure:number;spread:number;actions:number;observations:number;replacementCents:number};
function measure(seed:number,near:boolean,policy:Policy):Metric{
 let current=runs(seed,near),actions=0,observations=0,serial=0,replacementCents=0;
 const handled=new Set<string>();
 for(let day=2;day<=end;day++){
  current=advance(current,day);
  current=current.map(r=>{
   let simulation=r.simulation;
   for(const issue of simulation.incidents){
    if(issue.pressure<=0||handled.has(issue.id)||!(issue.cause in match))continue;
    const age=day-issue.appearedDay;
    if(policy==="observe")continue;
    // A one-intervention inventory is a simulation constraint, not a new
    // real-game fee or dose. Neither policy can see the secret future plan.
    if((policy==="budgetFirst"||policy==="budgetLater")&&actions>=1)continue;
    if(policy==="budgetLater"&&(day<Math.floor((start+end)/2)||age>1))continue;
    if(policy==="interveneLate"&&age<5)continue;
    if((policy==="interveneMiddle"||policy==="frugalMiddle")&&age<2)continue;
    const action=policy==="isolate"?"isolate":policy==="blind"?"water":policy==="frugalEarly"||policy==="frugalMiddle"||policy==="adaptiveEarly"&&issue.pressure<=22?frugal(issue.cause as keyof typeof match):match[issue.cause as keyof typeof match];
    if(policy!=="blind"){
     const seen=queueKqIncidentIntervention(simulation,{id:"inspect:"+issue.id,incidentId:issue.id,action:"inspect"});
     if(seen!==simulation)observations++;
     simulation=seen;
    }
    const receipt="70000000-0000-4000-8000-"+String(++serial).padStart(12,"0")+":"+issue.id;
    const next=queueKqIncidentIntervention(simulation,{id:receipt,incidentId:issue.id,action});
    if(next!==simulation){actions++;replacementCents+=cost(action);handled.add(issue.id);simulation=next;}
   }
   return {...r,simulation,state:{...r.state,incidentSimulation:simulation}};
  });
 }
 let loss=0,quality=0,stress=0,pressure=0,spread=0;
 for(const r of current){const x=getKqIncidentZoneImpact(r.simulation,r.id);loss+=x.yieldLoss;quality+=x.qualityLoss;stress+=x.recoverableStress;pressure+=r.simulation.incidents.reduce((sum,i)=>sum+i.pressure,0);spread+=r.simulation.incidents.filter(i=>i.sourceId).length;}
 return {loss,quality,stress,pressure,spread,actions,observations,replacementCents};
}
it("compares choices at identical seeds, same horizon and same layouts; no universal free win",()=>{
 const groups=[0,1,2].map(n=>Array.from({length:4000},(_,i)=>i).filter(i=>makePlan(i).calendarV2.arrivals.length===n).slice(0,n===1?32:16));
 const seeds=groups.flat();
 const results=policies.flatMap(policy=>[false,true].map(near=>{
  const cases=seeds.map(seed=>({seed,arrivals:makePlan(seed).calendarV2.arrivals.length,...measure(seed,near,policy)}));
  const avg=Object.fromEntries((["loss","quality","stress","pressure","spread","actions","observations","replacementCents"] as const).map(k=>[k,cases.reduce((v,c)=>v+c[k],0)/cases.length]));
  return {policy,near,cases,avg};
 }));
 for(const near of [false,true]){
  const early=results.find(r=>r.near===near&&r.policy==="interveneEarly")!,late=results.find(r=>r.near===near&&r.policy==="interveneLate")!,none=results.find(r=>r.near===near&&r.policy==="observe")!,blind=results.find(r=>r.near===near&&r.policy==="blind")!;
  expect(early.avg.loss).toBeLessThan(late.avg.loss);
  expect(early.avg.loss).toBeLessThan(none.avg.loss);
  expect(blind.avg.loss).toBe(none.avg.loss);
  expect(blind.avg.actions).toBeGreaterThan(0);
  expect(none.avg.actions).toBe(0);
  expect(early.avg.actions).toBeGreaterThan(0);
 }
 const tradeoffs=[false,true].map(near=>{
  const first=results.find(r=>r.near===near&&r.policy==="budgetFirst")!,later=results.find(r=>r.near===near&&r.policy==="budgetLater")!;
  expect(first.cases.every(c=>c.actions<=1)&&later.cases.every(c=>c.actions<=1)).toBe(true);
  return {near,firstLessLoss:first.cases.filter((c,i)=>c.loss<later.cases[i].loss).length,laterLessLoss:first.cases.filter((c,i)=>c.loss>later.cases[i].loss).length,
   equalLoss:first.cases.filter((c,i)=>c.loss===later.cases[i].loss).length,laterSavedAction:first.cases.filter((c,i)=>c.actions>later.cases[i].actions).length};
 });
 const costTradeoffs=[false,true].flatMap(near=>[["interveneEarly","frugalEarly"],["interveneMiddle","frugalMiddle"]].map(([strong,cheap])=>{
  const a=results.find(r=>r.near===near&&r.policy===strong)!,b=results.find(r=>r.near===near&&r.policy===cheap)!;
  return {near,strong,cheap,strengthLessLoss:a.cases.filter((c,i)=>c.loss<b.cases[i].loss).length,
    cheapSameLossLowerReplacement:a.cases.filter((c,i)=>c.loss===b.cases[i].loss&&c.replacementCents>b.cases[i].replacementCents).length,
    cheapLowerReplacement:a.cases.filter((c,i)=>c.replacementCents>b.cases[i].replacementCents).length};
 }));
 const adaptive=results.filter(r=>r.policy==="adaptiveEarly").map(r=>{
  const strong=results.find(a=>a.near===r.near&&a.policy==="interveneEarly")!,cheap=results.find(a=>a.near===r.near&&a.policy==="frugalEarly")!;
  return {near:r.near,loss:r.avg.loss,replacementCents:r.avg.replacementCents,strongLoss:strong.avg.loss,strongReplacementCents:strong.avg.replacementCents,cheapLoss:cheap.avg.loss,cheapReplacementCents:cheap.avg.replacementCents};
 });
 for(const decision of adaptive){
  expect(decision.loss).toBeLessThanOrEqual(decision.strongLoss);
  expect(decision.replacementCents).toBeLessThan(decision.strongReplacementCents);
  expect(decision.loss).toBeLessThan(decision.cheapLoss);
 }
 const out={tradeoffs,costTradeoffs,adaptive,sample:"16 quiet + 32 one-plan + 16 two-plan seeds (stratified witness, not population frequency)",cycles:seeds.length*2*policies.length,results};
 if(process.env.KQ_INCIDENT_CALENDAR_REPORT)writeFileSync(process.env.KQ_INCIDENT_CALENDAR_REPORT,JSON.stringify(out,null,2));
},60000);
