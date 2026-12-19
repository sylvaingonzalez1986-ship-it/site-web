import {describe,expect,it} from "vitest";
import {kqSettledIncidentRuns} from "./kanab-quest-incident-schedule";
import type {KqGameState} from "./kanab-quest-game";
import {getKqPendingIncidentSectors,kqIncidentSector} from "./kanab-quest-incident-run";
import {kqQueueRunCare} from "./kanab-quest-incident-treatment";
import {advanceKqIncidents,closeKqIncidentsAtHarvest,createKqIncidentState,isKqIncidentState,seedKqIncident,type KqIncidentCause,type KqIncidentState} from "./kanab-quest-incidents";
import {projectKqBedPbi,type KqBedPbiCode} from "./kq-bed-pbi-reading";
import {kqPbiMedium} from "./kq-pbi-placement";
import {kqPbiPerCharge} from "./kq-pbi-population";
import supplies from "./kanab-quest-warehouse-retail-supplies.json";
const hosts:Record<KqBedPbiCode,KqIncidentCause>={
 "CARE-APHIDIUS":"APHIDS","CARE-COCCINELLA":"APHIDS","CARE-PHYTOSEIULUS":"MITES",
 "CARE-ORIUS":"THRIPS","CARE-SWIRSKII":"THRIPS","CARE-STRATIOLAELAPS":"SCIARIDS","CARE-CHRYSOPERLA":"APHIDS",
};
const codes=Object.keys(hosts) as KqBedPbiCode[];
const key=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const tick=(s:KqIncidentState,day:number)=>advanceKqIncidents(s,day,[]);
const run=(sim:KqIncidentState,area:number,flowers=false)=>({
 warehouse:{version:2,zoneId:"A",sourceState:{partitions:[]},zones:[{id:"A",active:true,width:area,height:1}]},
 stageIndex:1,cultureCycle:{stage:flowers?"flowering":"growth"},incidentSimulation:sim,
}) as unknown as KqGameState;
function seed(code:KqBedPbiCode,n=1) {
 let s=createKqIncidentState(0);
 for(let i=0;i<n;i++)s=seedKqIncident(s,{id:"f"+i,zoneId:"A",day:0,cause:i===1?'THRIPS':i===2?'MITES':hosts[code]});
 return {...s,incidents:s.incidents.map(f=>({...f,pressure:97}))};
}
function release(code:KqBedPbiCode,area=1,coverage=area,flowers=false,s:KqIncidentState=seed(code),n=1){
 const state=run(s,area,flowers),target=kqIncidentSector(state,"f0")!;
 const origin:import("./kq-pbi-placement").KqPbiOrigin={medium:kqPbiMedium(code),x:500,y:code==="CARE-STRATIOLAELAPS"?184:0,at:"2026-12-19T13:00:00Z"};
 return kqQueueRunCare(state,code,key(n),target,undefined,origin,coverage)!;
}
function read(sim:KqIncidentState,area=1){
 const view=projectKqBedPbi("run","A",sim,true,area);
 if(view.status!=="current")throw new Error("Missing projection");
 return view;
}
describe("Effectifs de lutte biologique",()=>{
 it.each(codes)("%s • le catalogue, les reçus et la surface ne multiplient la population qu’une fois",code=>{
  const pack=supplies[code];
  if(code!=="CARE-STRATIOLAELAPS")expect(pack.packQuantity/pack.chargesPerPack).toBe(kqPbiPerCharge(code));
  for(const area of [1,5,10]){
   const s=release(code,area),initial=kqPbiPerCharge(code)*area;
   expect(read(s,area).population).toMatchObject({total:initial,area,partial:false});
   expect(read(release(code,area,1),area).population?.total).toBe(kqPbiPerCharge(code));
   expect(release(code,area,area,false,s)).toEqual(s);
   expect(getKqPendingIncidentSectors(run(s,area))).toHaveLength(area);
   expect(projectKqBedPbi("run","neighbour",s,false,area)).toEqual({status:"current",releases:[]});
   const n=read(s,area).population!.species[0];
   expect(n.young).toBe(["CARE-COCCINELLA","CARE-CHRYSOPERLA","CARE-APHIDIUS"].includes(code)?initial:0);
   let state=s;
   for(let d=1;d<=58;d++){
    state=tick(JSON.parse(JSON.stringify(state)),d);
    expect(isKqIncidentState(state)).toBe(true);
    const v=read(state,area).population!.species[0];
    expect(v.total).toBe(v.adults+v.young);
    expect(v.initial+v.births).toBe(v.total+v.deaths+v.removed);
    expect(v.deaths).toBeGreaterThanOrEqual(0);
   }
   expect(tick(s,58)).toEqual(state);
   expect(read(state,area).population!.total).toBe(0);
  }
 });
 it("conserve un seul reçu pour plusieurs foyers et ne prend aucune ration à un foyer absent",()=>{
  const code="CARE-CHRYSOPERLA";
  const s=release(code,5,5,false,seed(code,3));
  expect(s.interventions.length).toBe(3);
  expect(read(s,5).population?.total).toBe(100);
  expect(read(s,5).releases).toHaveLength(1);
  const served=tick(s,2);
  expect(served.preyV1?.every(r=>r.initial-r.remaining===1)).toBe(true);
  expect(served.preyV1?.map(r=>r.focusId)).toEqual(['f0','f1']);
  const blind=tick(release(code,5,5,false,createKqIncidentState(0)),10);
  expect(read(blind,5).population!.total).toBe(0);
  expect(read(blind,5).releases[0]).not.toHaveProperty("residue");
  expect(blind.preyV1).toBeUndefined();
  expect(()=>release(code,5,4)).toThrow(/Surface/);
  expect(projectKqBedPbi("run","A",s,true,1)).toEqual({status:"unavailable"});
 });
 it("les générations se recouvrent, les pertes progressent et les retraits ne sont pas des décès",()=>{
  const s=release("CARE-ORIUS");
  const born=tick(s,5);
  const n=read(born).population!.species[0];
  expect(n.births).toBeGreaterThan(0);
  expect(n.adults).toBeGreaterThan(0);
  expect(n.young).toBe(n.births);
  const closed=closeKqIncidentsAtHarvest(born);
  expect(read(closed).population!.species[0]).toMatchObject({total:0,deaths:n.deaths,removed:n.total});
  const withdrawn={...closed,pbiCohorts:closed.pbiCohorts!.map(c=>({...c,endReason:"removed" as const}))};
  expect(read(withdrawn).population!.species[0]).toMatchObject({total:0,deaths:n.deaths,removed:n.total});
  expect(tick(withdrawn,40).pbiCohorts).toEqual(withdrawn.pbiCohorts);
  const hungry=release("CARE-COCCINELLA",5,5,false,createKqIncidentState(0));
  const live=read(tick(hungry,2),5).population!.total;
  expect(live).toBeGreaterThan(0);expect(live).toBeLessThan(50);
 });
 it("compte les lâchers actifs au-delà du journal court, et garde les décomptes absents distincts des zéros",()=>{
  let s=createKqIncidentState(0);
  for(let n=1;n<11;n++)s=release("CARE-ORIUS",1,1,false,s,n);
  const legacy=structuredClone(s);
  delete legacy.pbiCohorts![0].population;
  expect(read(legacy).population).toMatchObject({partial:true,total:36});
  expect(read(s).population?.total).toBe(40);
  expect(read(s).releases.length).toBe(10);
  expect(JSON.stringify(read(s))).not.toMatch(/THRIPS|pressure|preyV1|foodBudgetVersion/);
  for(const value of [-1,1.1,10000000,null]){
   const bad=structuredClone(s);
   Object.assign(bad.pbiCohorts![0].population!,{parents:value});
   expect(isKqIncidentState(bad)).toBe(false);
  }
 });
});
describe("Observation des auxiliaires",()=>{
 it("suit les Orius sur les fleurs sans dépendre de traces",()=>{
  const settle=(s:KqIncidentState,day:number)=>kqSettledIncidentRuns([{
   id:"zone-a",state:run(s,1,true),simulation:s,plantedDay:0,floweringDay:3,updatedAt:"v1",
  }],day)[0].simulation;
  const s=tick(release("CARE-ORIUS"),1);
  // Production catch-up starts on business day one.
  const leaf=settle(s,3);
  const flower=settle(leaf,4);
  expect(read(leaf).releases[0].site).toBe("leaf");
  expect(read(flower).releases[0].site).toBe("flower");
  expect(read(settle(s,4)).releases).toEqual(read(flower).releases);
  expect(isKqIncidentState(flower)).toBe(true);
 });
 it.each(codes)("%s • aucun marqueur de digestion dans le suivi ou la simulation",code=>{
  const start=release(code);
  for(const day of [1,2,3,8,10,12,30]){
   const s=tick(start,day);
   const p=s.pbiCohorts![0].population!;
   expect(p).not.toHaveProperty("digesting");
   expect(p).not.toHaveProperty("residue");
   expect(read(s).releases[0]).not.toHaveProperty("residue");
  }
 });
 it("reprend une ancienne sauvegarde sans modifier les rations, la chasse ou les effectifs",()=>{
  const base=tick(release("CARE-COCCINELLA"),3);
  const old=structuredClone(base);
  Object.assign(old.pbiCohorts![0].population!,{digesting:true,residue:{site:"leaf",day:3,events:1,kind:"droppings"}});
  expect(isKqIncidentState(old)).toBe(true);
  expect(read(old)).toEqual(read(base));
  expect(tick(old,4)).toEqual(tick(base,4));
  expect(tick(old,20)).toEqual(tick(base,20));
  expect(old.pbiCohorts![0].population).toHaveProperty("residue");
 });
});
