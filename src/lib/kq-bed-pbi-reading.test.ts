import {describe,expect,it} from "vitest";
import {advanceKqIncidents,closeKqIncidentsAtHarvest,createKqIncidentState,isKqIncidentState,queueKqIncidentIntervention,queueKqUnfocusedIntervention,seedKqIncident} from "./kanab-quest-incidents";
import {KQ_BED_PBI_SPECIES,projectKqBedPbi} from "./kq-bed-pbi-reading";
import {KQ_CARE_PRODUCTS} from "./kanab-quest-care";

const key="00000000-0000-4000-8000-000000000033";
const another="00000000-0000-4000-8000-000000000034";
const after=(day:number)=>advanceKqIncidents(sown,day,[]);
const project=(s:unknown,zone="bac")=>projectKqBedPbi("run",zone,s);
const sown=seedKqIncident(seedKqIncident(seedKqIncident(createKqIncidentState(13),
 {id:"f1",zoneId:"bac",cause:"THRIPS",day:13}),{id:"f2",zoneId:"bac",cause:"THRIPS",day:13}),
 {id:"excluded",zoneId:"autre",cause:"APHIDS",day:13});
const release=(state=after(14),id="f1",action="CARE-ORIUS",request=key)=>queueKqIncidentIntervention(state,{id:`${request}:${id}`,incidentId:id,action});
describe("PBI visibles dans le bac vivant",()=>{
 it("takes all real living catalog products, not purchase or pesticide effects",()=>{
  expect(Object.keys(KQ_BED_PBI_SPECIES).sort()).toEqual(KQ_CARE_PRODUCTS.filter(x=>x.kind==="pbi").map(x=>x.code).sort());
  expect(project(after(14))).toEqual({status:"current",releases:[]});
  expect(project(release(after(14),"f1","CARE-BLUE-TRAPS"))).toEqual({status:"current",releases:[]});
  expect(project(release(after(14),"f1","CARE-ESSAI-LARVES"))).toEqual({status:"current",releases:[]});
  expect(project(undefined)).toEqual({status:"unavailable"});
 });
 it("one release across foci, no hidden diagnosis and no neighbor disclosure",()=>{
  const combined=release(release(),"f2");
  const mixed=release(combined,"excluded","CARE-APHIDIUS",another);
  const witness={status:"current",releases:[{id:`pbi:run:${key}`,code:"CARE-ORIUS",day:14,dueDay:16,elapsedDays:0,effect:"pending",visible:true,life:{stage:"adult",scale:1,version:2,vitality:80,parentPresent:false}}]};
  expect(project(mixed)).toEqual(witness);
  expect(project(release(mixed,"f2"))).toEqual(witness);
  expect(project(mixed,"autre")).toMatchObject({releases:[{id:`pbi:run:${another}`,code:"CARE-APHIDIUS"}]});
  expect(JSON.stringify(project(mixed))).not.toMatch(/THRIPS|excluded|f1|f2|pressure|seedKey/);
 });
 it("reopens on the same release and reflects settled effects without a second effect",()=>{
  const initial=release();
  const advance=advanceKqIncidents(initial,16,[]);
  expect(project(JSON.parse(JSON.stringify(advance)))).toEqual(project(advanceKqIncidents(advanceKqIncidents(initial,15,[]),16,[])));
  expect(project(advance)).toMatchObject({releases:[{id:`pbi:run:${key}`,elapsedDays:2,effect:"effective",visible:true}]});
  expect(project(advanceKqIncidents(advance,30,[]))).toMatchObject({releases:[{id:`pbi:run:${key}`,effect:"effective",visible:false}]});
 });
 it("marks wrong targets, unfocused releases and end of cycle without an invented effect",()=>{
  const wrong=release(after(14),"f1","CARE-STRATIOLAELAPS");
  expect(project(advanceKqIncidents(wrong,16,[]))).toMatchObject({releases:[{effect:"unmatched",visible:true}]});
  expect(project(closeKqIncidentsAtHarvest(wrong))).toMatchObject({releases:[{effect:"cut_short",visible:false}]});
  const unfocused=queueKqUnfocusedIntervention(after(14),{id:`${key}:sector`,target:{zoneId:"bac",x:0,y:0},action:"CARE-ORIUS"});
  expect(project(unfocused)).toMatchObject({releases:[{effect:"pending",visible:true}]});
  expect(project(advanceKqIncidents(unfocused,16,[]))).toMatchObject({releases:[{effect:"unmatched",visible:true}]});
 });
 it("keeps a legacy treatment history without inventing life, and rejects an unbacked cohort",()=>{
  const {pbiCohorts,...legacy}=release();
  expect(pbiCohorts).toHaveLength(1);
  expect(project(legacy)).toMatchObject({releases:[{effect:"pending"}]});
  expect(project(legacy)).not.toHaveProperty("releases.0.life");
  expect(isKqIncidentState({...legacy,pbiCohorts:[{...pbiCohorts![0],zoneId:"not-the-bed"}]})).toBe(false);
  expect(isKqIncidentState({...legacy,pbiCohorts:[pbiCohorts![0],pbiCohorts![0]]})).toBe(false);
 });
 it("shows a real brood in the same release; the new representative grows after a settled day",()=>{
  const stage=(day:number)=>project(advanceKqIncidents(introduced,day,[]));
  const matureFocus={...after(14),incidents:after(14).incidents.map(i=>i.id==="f1"?{...i,pressure:97}:i)};
  const introduced=release(matureFocus);
  const small=stage(19),large=stage(21);
  expect(small).toMatchObject({releases:[{id:`pbi:run:${key}`,visible:true,life:{stage:"descendants",scale:.43,broodDay:19}}]});
  expect(large.status==="current"&&large.releases[0].life!.scale).toBeGreaterThan(.43);
  const exact=advanceKqIncidents(introduced,21,[]);
  expect(advanceKqIncidents(JSON.parse(JSON.stringify(advanceKqIncidents(introduced,19,[]))),21,[])).toEqual(exact);
  const original={...introduced};delete original.pbiCohorts;
  const legacy=advanceKqIncidents(original,21,[]);
  expect(legacy.preyV1).toBeUndefined();
  expect(exact.preyV1).toEqual([{focusId:"f1",initial:40,remaining:34}]);
  const current={...exact};delete current.pbiCohorts;delete current.preyV1;
  expect(current).toEqual(legacy);
  const absent=project(advanceKqIncidents(queueKqUnfocusedIntervention(createKqIncidentState(14),
   {id:key+":sector",target:{zoneId:"bac",x:0,y:0},action:"CARE-ORIUS"}),23,[]));
  expect(absent).toMatchObject({releases:[{visible:false,life:{stage:"ended",endedDay:19}}]});
 });

});
