import { describe, expect, it } from "vitest";
import retail from "./kanab-quest-warehouse-retail-equipment.json";
import { initializeKqWarehouseCondition, reconcileKqWarehouseCondition } from "./kanab-quest-warehouse-condition";
import {
  createKqWarehouseEmpty, createKqWarehouseStarter, getKqWarehousePlanQuote, getKqWarehouseQuote, getKqWarehouseRunSnapshot,
  getKqWarehouseSummary, isKqWarehouseRunSnapshot, validateKqWarehouseState, type KqWarehouseState,
} from "./kanab-quest-warehouse";
import { adoptKqWarehouseStations, getKqWarehouseStationCoverage, getKqWarehouseStationEntrance, getKqWarehouseStationReach, hasKqWarehouseIrrigationStation } from "./kanab-quest-warehouse-stations";
import { proposeFirstWarehousePlan } from "./kanab-quest-warehouse-first-plan";

const water = { id: "water", code: "SIM-WATER-03", x: 5, y: 2 } as const;
const sas = { id: "sas", code: "SIM-HYGIENE-03", x: 5, y: 9 } as const;
const starter = createKqWarehouseStarter(true);
const empty = createKqWarehouseEmpty();
const patch = { ...starter.zones[0], id: "bed", x: 5, y: 6, width: 4, height: 1 };

describe("warehouse service stations", () => {
  it.each([1, 5, 10] as const)("vend le premier bac de %i m² et le sas sans ajouter de centrale", area => {
    const plan = proposeFirstWarehousePlan(empty, area)!;
    const quote = getKqWarehousePlanQuote({ ...plan, stationPlacements: [sas] }, empty);
    expect(quote.optionPurchases.map(item => item.code).sort()).toEqual([sas.code, "SIM-SUBSTRATE-01"]);
    expect(hasKqWarehouseIrrigationStation(quote.nextState)).toBe(false);
    expect(quote.totalCostCents).toBe(getKqWarehouseQuote(plan, empty).totalCostCents + retail[sas.code].unitPriceCents);
  });
  it.each(["SIM-WATER-02", water.code])("refuse l’achat de %s en stock ou comme ancien module de zone", code => {
    expect(() => getKqWarehousePlanQuote({ ...empty, stationPlacements: [], optionInventory: [{ code, quantity: 1 }] }, empty)).toThrow(/goutte-à-goutte/);
    expect(() => getKqWarehousePlanQuote({ ...starter, zones: [{ ...patch, optionCodes: [code] }] }, starter)).toThrow(/goutte-à-goutte/);
  });
  it("refuse toute centrale à financer et permet de déplacer un exemplaire déjà acquis", () => {
    const plan = { ...empty, stationPlacements: [water] };
    expect(() => getKqWarehousePlanQuote(plan, empty)).toThrow(/goutte-à-goutte/);
    const installed = getKqWarehouseQuote(plan).nextState;
    expect(hasKqWarehouseIrrigationStation(installed)).toBe(true);
    const moved = getKqWarehousePlanQuote({ ...installed, stationPlacements: [{ ...water, x: 6 }] }, installed);
    expect(moved.totalCostCents).toBe(0);
    expect(moved.nextState.optionInventory).toEqual(installed.optionInventory);
    const stored = getKqWarehousePlanQuote({ ...installed, stationPlacements: [] }, installed).nextState;
    expect(hasKqWarehouseIrrigationStation(stored)).toBe(true);
    expect(getKqWarehousePlanQuote(plan, stored).optionPurchases).toEqual([]);
    expect(() => getKqWarehousePlanQuote({ ...installed, stationPlacements: [water, { ...water, id: "new", x: 6 }] }, installed)).toThrow(/goutte-à-goutte/);
  });
  it("isolates explicit connections, shares one funded pump and preserves automatic historical layouts", () => {
    const zones = [patch, { ...patch, id:"near", x:2, y:2, width:2, height:1 }];
    const automatic = getKqWarehouseQuote({ ...empty, zones, stationPlacements:[water] }).nextState;
    expect(automatic.stationService?.near.waterAreaM2).toBe(2);
    const link = (zoneIds:string[]) => getKqWarehouseQuote({ ...automatic,
      stationPlacements:[{ ...water, zoneIds }] }, automatic);
    expect(link([]).nextState.stationService?.bed.waterAreaM2).toBe(0);
    expect(link(["near"]).nextState.stationService?.bed.waterAreaM2).toBe(0);
    const shared = link(["bed","near"]);
    expect(shared.totalCostCents).toBe(0);
    expect(shared.nextState.stationService).toEqual(automatic.stationService);
    expect(() => link(["missing"])).toThrow();
    expect(() => link(["bed","bed"])).toThrow();
  });
  it("replays historical irrigation flooring and installation and fits the airlock to the existing entrance", () => {
    const draft = { ...empty, stationPlacements: [water, sas] };
    const paid = getKqWarehouseQuote(draft, empty);
    expect(() => getKqWarehouseQuote({ ...draft, optionInventory: [{ code: water.code, quantity: 2 }] }, empty)).toThrow(/Place les nouveaux postes/);
    const waterCost = retail[water.code].unitPriceCents, hygieneCost = retail[sas.code].unitPriceCents;
    const equipmentCostCents = waterCost + hygieneCost;
    const installationCostCents = Math.round(waterCost * 15 / 100);
    expect(paid).toMatchObject({ addedAreaM2: 1, preparationCostCents: 12_000, equipmentCostCents, installationCostCents,
      totalCostCents: 12_000 + equipmentCostCents + installationCostCents, optionPurchases: expect.arrayContaining([
        expect.objectContaining({ code: water.code, quantity: 1, totalCents: waterCost, unit: "station" }),
        expect.objectContaining({ code: sas.code, quantity: 1, totalCents: hygieneCost, unit: "station" }),
      ]) });
    expect(getKqWarehouseSummary(paid.nextState)).toMatchObject({ allocatedAreaM2: 2, optionReserve: [] });
    const release = getKqWarehouseQuote({ ...paid.nextState, stationPlacements: [] }, paid.nextState);
    expect(release.totalCostCents).toBe(0);
    expect(getKqWarehouseSummary(release.nextState).optionReserve).toEqual(paid.nextState.optionInventory);
  });

  it("respects reach, the south threshold, collisions and local options", () => {
    expect(getKqWarehouseStationEntrance({ columns: 10, rows: 10 })).toEqual({ x: 5, y: 9 });
    const wall = { id: "wall", axis: "x", x: 4, y: 4, length: 4 } as const;
    expect(getKqWarehouseStationReach(water, { columns: 10, rows: 10 }, [wall])).not.toContainEqual({ x: 5, y: 6 });
    const draft = { ...empty, zones: [patch], stationPlacements: [water, sas] };
    expect(getKqWarehouseStationCoverage(draft)?.zones.bed).toEqual({ waterAreaM2: 3, hygieneAreaM2: 4 });
    expect(getKqWarehouseStationCoverage({ ...draft, partitions: [wall] })?.zones.bed.waterAreaM2).toBe(0);
    expect(getKqWarehouseStationCoverage({ ...draft, zones: [{ ...patch, optionCodes: ["SIM-WATER-02"] }] })?.zones.bed.waterAreaM2).toBe(0);
    expect(getKqWarehouseStationCoverage({ ...draft, stationPlacements: [water, { ...water, id: "second", x: 6 }, sas] })?.zones.bed.waterAreaM2).toBe(4);
    for (const invalid of [
      { ...draft, stationPlacements: [{ ...sas, x: 4 }] },
      { ...draft, stationPlacements: [sas, { ...sas, id: "other" }] },
      { ...draft, stationPlacements: [{ ...water, y: 6 }] },
      { ...draft, airPlacements: [{ ...water, id: "fan", code: "SIM-AIR-01" }] },
      { ...draft, zones: [{ ...patch, optionCodes: [water.code] }] },
    ]) expect(validateKqWarehouseState(invalid)).not.toHaveLength(0);
  });

  it("scales recurring effects to the served area and freezes whole-floor shares in a selected-zone run", () => {
    const fitted = getKqWarehouseQuote({ ...empty, zones: [patch], stationPlacements: [water, sas] }).nextState;
    const run = getKqWarehouseRunSnapshot(fitted, 1, patch.id);
    expect(run.sourceState.stationService).toEqual({ bed: { waterAreaM2: 3, hygieneAreaM2: 4 } });
    expect(run).toMatchObject({ activeAreaM2: 4, estimatedHarvestGrams: 766.875, consumablesCostCents: 10560, qualityBonus: 3 });
    expect(isKqWarehouseRunSnapshot(run)).toBe(true);
    expect(isKqWarehouseRunSnapshot({ ...run, sourceState: { ...run.sourceState, stationService: {} } })).toBe(false);
  });

  it("reassigns funded historical units at their existing paid basis and keeps old runs valid", () => {
    const legacy = getKqWarehouseQuote({ ...starter, zones: [{ ...patch, optionCodes: [water.code, sas.code] }] }).nextState;
    const historicalRun = getKqWarehouseRunSnapshot(legacy);
    let ordinal = 0;
    const id = () => `asset-${++ordinal}`;
    const condition = initializeKqWarehouseCondition(legacy, false, id);
    condition.assets.find(asset => asset.code === water.code)!.purchaseUnitCents = 2500;
    condition.assets.find(asset => asset.code === water.code)!.wearPercent = 17;
    const draft: KqWarehouseState = { ...adoptKqWarehouseStations(legacy), stationPlacements: [water, sas] };
    const quote = getKqWarehouseQuote(draft, legacy);
    expect(quote.optionPurchases).toEqual([]);
    expect(quote.nextState.optionInventory).toEqual(legacy.optionInventory);
    const moved = reconcileKqWarehouseCondition(legacy, quote.nextState, condition, { requestKey: "conversion", fundedFraction: 1 }, id);
    expect(moved.assets.find(asset => asset.code === water.code)).toMatchObject({
      purchaseUnitCents: 2500, wearPercent: 17, zoneId: null, quantity: 4,
    });
    expect(getKqWarehouseSummary(quote.nextState).optionReserve.find(item => item.code === water.code)?.quantity).toBe(3);
    expect(isKqWarehouseRunSnapshot(historicalRun)).toBe(true);
  });
});
