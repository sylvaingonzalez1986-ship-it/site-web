import { describe, expect, it } from "vitest";
import { KQ_MISSION_DEFINITIONS, type KqMission } from "./kanab-quest-missions";
import { getKqPersonalSimulationObjective, parseKqPersonalArenaObjective, parseKqPersonalNotebookObjective, getKqSimulationFamilies, getKqArenaGoalRows } from "./kq-personal-objectives";
import { KQ_NOTEBOOK_PRACTICE_PROOF } from "./kq-notebook-practice";
const base = () => ({collectionActive:true,missions:KQ_MISSION_DEFINITIONS.map(d=>({...d,claimed:false,unlocked:d.step===1,claimable:false,progress:0,cardCount:0,entitlementId:null,packAvailable:false,rewardAvailable:true})) as KqMission[]});
function update(data: ReturnType<typeof base>, code: KqMission["code"], values: Partial<KqMission>) {Object.assign(data.missions.find(m=>m.code===code)!,values);}
describe("personal objectives, read-only suggestions",()=>{
 it("a new player is offered a first discovery",()=>expect(getKqPersonalSimulationObjective(base(),null)).toMatchObject({kind:"active",reason:"discover",mission:{code:"first-harvest"}}));
 it("selects started mission without ranking unrelated units by raw quantity",()=>{const d=base();update(d,"first-online-sale",{claimed:true});update(d,"online-two",{unlocked:true,progress:1});update(d,"social-three-choices",{progress:2});expect(getKqPersonalSimulationObjective(d,null)).toMatchObject({kind:"active",reason:"started",mission:{code:"social-three-choices"}});});
 it("never supersedes a pinned current mission unless another reward is ready",()=>{const d=base();update(d,"social-three-choices",{progress:2});expect(getKqPersonalSimulationObjective(d,"first-harvest")).toMatchObject({reason:"pinned",mission:{code:"first-harvest"}});update(d,"finance-one",{progress:1,claimable:true});expect(getKqPersonalSimulationObjective(d,"first-harvest")).toMatchObject({kind:"ready",mission:{code:"finance-one"}});});
 it("does not mistake old flower jury or collection milestones for new simulation goals",()=>{const d=base();update(d,"jury-one",{claimable:true,progress:1});update(d,"collection-five",{claimable:true,progress:5});expect(getKqPersonalSimulationObjective(d,"jury-one")).toMatchObject({kind:"active",mission:{code:"first-harvest"}});});
 it("does not expose later steps even if the server target already reached",()=>{const d=base();update(d,"three-varieties",{progress:3,claimable:true,unlocked:true});expect(getKqPersonalSimulationObjective(d,"three-varieties")).toMatchObject({mission:{code:"first-harvest"}});});
 it("does not treat an unavailable reward as a claimable one",()=>{const d=base();update(d,"first-harvest",{progress:1,claimable:true,rewardAvailable:false});expect(getKqPersonalSimulationObjective(d,"first-harvest")).toMatchObject({kind:"active",mission:{code:"beautiful-flower"}});});
 it("missing, duplicate and malformed readings fail closed",()=>{const d=base();expect(getKqPersonalSimulationObjective(null,null)).toEqual({kind:"unavailable"});expect(getKqPersonalSimulationObjective({...d,missions:d.missions.slice(1)},null)).toEqual({kind:"unavailable"});expect(getKqPersonalSimulationObjective({...d,missions:[...d.missions,d.missions[0]]},null)).toEqual({kind:"unavailable"});update(d,"first-harvest",{progress:NaN});expect(getKqPersonalSimulationObjective(d,null)).toEqual({kind:"unavailable"});});
 it("all completed tracks do not restart a claimed reward",()=>{const d=base();d.missions.forEach(m=>{m.claimed=true;});expect(getKqPersonalSimulationObjective(d,null)).toEqual({kind:"complete"});});
 it("does not infer an arena start, ranking or completion from null total",()=>{const data={day:"2026-12-24",now:1766500000000};expect(parseKqPersonalArenaObjective({...data,total:null})).toBe("open");expect(parseKqPersonalArenaObjective({...data,total:1})).toBe("complete");expect(parseKqPersonalArenaObjective({...data,total:0})).toBe("complete");expect(parseKqPersonalArenaObjective({...data,total:-1})).toBe("unavailable");expect(parseKqPersonalArenaObjective({...data})).toBe("unavailable");});
 it("local practice proof is distinct from a review or score",()=>{expect(parseKqPersonalNotebookObjective(KQ_NOTEBOOK_PRACTICE_PROOF)).toBe("complete");expect(parseKqPersonalNotebookObjective(null)).toBe("practice");expect(parseKqPersonalNotebookObjective(undefined)).toBe("unavailable");expect(parseKqPersonalNotebookObjective("other")).toBe("practice");});
});

describe("V2 family and arena summaries",()=>{
 it("exposes ten current simulation tracks without introducing any mission",()=>{
  const rows=getKqSimulationFamilies(base());
  expect(rows).toHaveLength(10);
  expect(rows?.every(r=>r.total===6&&r.claimed===0)).toBe(true);
  expect(rows?.some(r=>["jury","collection"].includes(r.track))).toBe(false);
  expect(getKqSimulationFamilies(null)).toBeNull();
 });
 it("keeps locked and completed status based only on snapshot",()=>{
  const d=base();d.missions.filter(m=>m.track==="culture").forEach(m=>m.claimed=true);
  expect(getKqSimulationFamilies(d)?.find(r=>r.track==="culture")).toMatchObject({state:"complete",claimed:6});
  update(d,"finance-one",{unlocked:false});
  expect(getKqSimulationFamilies(d)?.find(r=>r.track==="finance")?.state).toBe("locked");
 });
 it("preserves uncertainty on an unproven podium and clamps progress to the target",()=>{
  expect(getKqArenaGoalRows({days:20,buddies:6,wins:4,powers:3,podium:null})?.map(r=>r.current)).toEqual([1,5,3,10,null]);
 });
 it("rejects malformed or contradictory server projections",()=>{
  for(const raw of [null,{}, {days:1,buddies:2,wins:0,powers:0,podium:false},
    {days:2,buddies:1,wins:1,powers:2,podium:false},{days:2,buddies:1,wins:3,powers:0,podium:false},
    {days:2,buddies:1,wins:1,powers:1,podium:"true"}])expect(getKqArenaGoalRows(raw)).toBeNull();
 });
});
