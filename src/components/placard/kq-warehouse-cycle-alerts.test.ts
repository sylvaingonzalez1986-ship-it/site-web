import { describe, expect, it } from "vitest";
import { warehouseCycleAlerts } from "./kq-warehouse-cycle-alerts";
import { saveReadKqDiceResult } from "./kq-dice-result-read";
import type { KqWarehouseActiveRun } from "@/lib/supabase/kanab-quest-warehouse-backend";
import type { KqCultureCycle, KqCultureEventStatus } from "@/lib/kanab-quest-culture-cycle";
const now = Date.parse("2026-12-25T18:00:00Z");
function run(phase: string, status: KqCultureEventStatus, stageIndex=1): KqWarehouseActiveRun {
  const events = ["installation","growth","flowering","maturation","harvest"].map((kind,i)=>({kind,id:kind,status:i===stageIndex?status:"upcoming",opensAt:new Date(now-1000).toISOString(),closesAt:new Date(now+1000).toISOString()})) as KqCultureCycle["events"];
  return {runId:"r",zoneId:"z",buddieCode:"b",stageIndex,phase,startedAt:new Date(now-10000).toISOString(),cultureCycle:{version:1,profileVersion:1,plantedAt:new Date(now-10000).toISOString(),stage:events[stageIndex].kind,events} as KqCultureCycle};
}
describe("warehouse cycle alerts", () => {
  it.each([["prepare","available","Étape à vérifier"],["rolled","available","Bilan à enregistrer"]] as const)("shows %s %s", (phase,status,label)=>expect(warehouseCycleAlerts([run(phase,status)],now)[0].label).toBe(label));
  it.each([["prepare","upcoming"],["prepare","expired"],["complete","resolved"],["rolled","expired"]] as const)("does not announce %s %s",(phase,status)=>expect(warehouseCycleAlerts([run(phase,status)],now)).toEqual([]));
  it("respects opening and closing times",()=>{expect(warehouseCycleAlerts([run("prepare","available")],now-2000)).toEqual([]);expect(warehouseCycleAlerts([run("prepare","available")],now+1000)).toEqual([])});
  it("does not demand another validation for a settled receipt, whether or not read",()=>{expect(warehouseCycleAlerts([run("resolved","resolved")],now)).toEqual([]);expect(warehouseCycleAlerts([run("resolved","resolved")],now+2000)).toEqual([])});
  it("a legacy read marker cannot dismiss or create a harvest action",()=>{
    const store=new Map<string,string>(); const storage={getItem:(key:string)=>store.get(key)??null,setItem:(key:string,value:string)=>{store.set(key,value)}};
    const member={...run("resolved","resolved"),leaderRunId:"leader",campaignId:"c"};
    expect(warehouseCycleAlerts([member],now,storage)).toEqual([]);
    saveReadKqDiceResult(storage,"leader:growth"); expect(warehouseCycleAlerts([member],now,storage)).toEqual([]);
    const harvest=run("resolved","resolved",4); saveReadKqDiceResult(storage,"r:harvest");
    expect(warehouseCycleAlerts([harvest],now,storage)[0].label).toBe("Récolte à préparer");
    expect(warehouseCycleAlerts([harvest],now)[0].label).toBe("Récolte à préparer");
    expect(warehouseCycleAlerts([run("resolved","expired",4)],now)[0].label).toBe("Récolte à préparer");
  });
  it("keeps all affected zones, including a shared campaign, without losing the exact destination",()=>{
    const source=run("prepare","available");
    const alerts=warehouseCycleAlerts([{...source,zoneId:"a",campaignId:"c",leaderRunId:"leader"},{...source,runId:"member",zoneId:"b",campaignId:"c",leaderRunId:"leader"},{...source,zoneId:"quiet",phase:"complete"}],now);
    expect(alerts.map(a=>[a.zoneId,a.runId])).toEqual([["a","leader"],["b","leader"]]);
  });
  it("settled zones stay consultable while another zone is actionable and harvest stays explicit",()=>{
    const alerts=warehouseCycleAlerts([
      {...run("resolved","resolved"), runId:"done", zoneId:"a"},
      {...run("rolled","available"), runId:"open", zoneId:"b"},
      {...run("resolved","expired",4), runId:"harvest", zoneId:"c"},
    ],now);
    expect(alerts.map(a=>[a.zoneId,a.label])).toEqual([["b","Bilan à enregistrer"],["c","Récolte à préparer"]]);
  });
  it("ignores unavailable, dead and released cultures",()=>{const r=run("prepare","available");expect(warehouseCycleAlerts([{...r,cultureCycle:undefined},{...r,cultureDead:true},{...r,bedReleasedForDrying:true},{...r,zoneId:null}],now)).toEqual([])});
});
