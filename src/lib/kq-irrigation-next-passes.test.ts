import { describe, expect, it } from "vitest";
import type { KqWarehouseCareNeed, KqWarehouseIrrigationNetwork } from "./kanab-quest-warehouse-care";
import { getKqIrrigationNextPasses, getKqIrrigationRinseImpact } from "./kq-irrigation-next-passes";

const at = "2026-12-09T15:00:00Z";
const tank: KqWarehouseIrrigationNetwork["stations"][number] = {
  stationId:"central",status:"ready",recipe:"water",capacityLitres:60,remainingLitres:9,
  productCode:null,inputDoses:0,injectorInstalled:false,preparationWorkHours:.5,x:0,y:0,nextAt:at,
};
const link = (zoneId: string, attrs: Partial<KqWarehouseIrrigationNetwork["zones"][number]> = {}): KqWarehouseIrrigationNetwork["zones"][number] => ({
  zoneId,stationId:tank.stationId,status:"connected",route:[],lineUnits:1,requiredLineUnits:1,programEnabled:true,
  programKind:"water",nextAt:at,reason:null,lastNutritionAt:null,lastNutritionProduct:null,...attrs,
});
const cycle = (zoneId: string, status: "running" | "queued"): KqWarehouseIrrigationNetwork["cycles"][number] => ({
  zoneId,id:zoneId,stationId:tank.stationId,startsAt:at,endsAt:at,status,reason:null,kind:"water",
});
const need = (zoneId: string, activeAreaM2?: number): KqWarehouseCareNeed => ({
  zoneId,runId:zoneId,waterPercent:40,targetPercent:75,status:"care",pending:"scheduled",nutritionAvailable:0,activeAreaM2,
});
function network(zones: KqWarehouseIrrigationNetwork["zones"], cycles: KqWarehouseIrrigationNetwork["cycles"] = []): KqWarehouseIrrigationNetwork {
  return { cashCents:null,lineUnitsOwned:0,lineUnitsAvailable:0,linePriceCents:0,spareInjectors:0,nutritionDosesAvailable:0,
    nutritionStock:{"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},
    nutritionReserved:{"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},
    stations:[tank],zones,cycles,history:[] };
}
describe("next passes in the irrigation station", () => {
  it("counts a scheduled target only once if a cycle already exists, and shows the conditional deficit", () => {
    const n=network([link("b"),link("a"),link("manual",{status:"manual",stationId:null,programEnabled:false})],[{...cycle("a","queued"),id:"old-a",startsAt:"2026-12-09T14:00:00Z"},cycle("a","running")]);
    const v=getKqIrrigationNextPasses(n,tank,[need("a",6),need("b",6)]);
    expect(v.passes.map(p=>[p.zoneId,p.phase])).toEqual([["a","running"],["b","scheduled"]]);
    expect(v).toMatchObject({connected:2,wantedLitres:12,missingLitres:3});
    expect(n.stations[0].remainingLitres).toBe(9);
  });
  it("keeps a paused programme visible and excludes it and other stations from demand", () => {
    const n=network([link("a"),link("b",{reason:"Cuve vide."}),link("c",{stationId:"other"})]);
    const v=getKqIrrigationNextPasses(n,tank,[need("a",6),need("b",20),need("c",35)]);
    expect(v.passes.map(p=>p.phase)).toEqual(["scheduled","blocked"]);
    expect(v).toMatchObject({wantedLitres:6,missingLitres:0});
  });
  it("does not compare mixed or unknown recipes, disconnected cycles, or legacy areas", () => {
    expect(getKqIrrigationNextPasses(network([link("a",{programKind:"nutrition"})]),tank,[need("a",4)]).wantedLitres).toBeNull();
    expect(getKqIrrigationNextPasses(network([link("a")]),tank,[need("a")]).wantedLitres).toBeNull();
    expect(getKqIrrigationNextPasses(network([link("a",{status:"invalid"})],[cycle("a","queued")]),tank,[need("a",6)]).wantedLitres).toBeNull();
  });
  it("does not promise supply while a tank is unavailable and supports an empty agenda", () => {
    expect(getKqIrrigationNextPasses(network([link("a")]),{...tank,status:"unpowered"},[need("a",4)]).wantedLitres).toBeNull();
    expect(getKqIrrigationNextPasses(network([]),tank,[])).toEqual({passes:[],connected:0,wantedLitres:null,missingLitres:null});
  });
});

describe("consequences before rinsing", () => {
  it("only lists newly affected local beds, once each, and prioritises ongoing work", () => {
    const n = network([link("scheduled"), link("busy"), link("stopped", { nextAt:null, reason:"Cuve vide." }),
      link("disconnected", { status:"invalid" }), link("other", { stationId:"other" })], [
      cycle("busy", "queued"), cycle("busy", "running"), cycle("waiting", "queued"),
      { ...cycle("past","running"), status:"completed" }, { ...cycle("remote","running"), stationId:"other" },
    ]);
    const before = structuredClone(n);
    expect(getKqIrrigationRinseImpact(n, tank.stationId)).toEqual([
      { zoneId:"busy", phase:"running" }, { zoneId:"waiting", phase:"queued" }, { zoneId:"scheduled", phase:"scheduled" },
    ]);
    expect(getKqIrrigationRinseImpact(n, "absent")).toEqual([]);
    expect(n).toEqual(before);
  });
});
