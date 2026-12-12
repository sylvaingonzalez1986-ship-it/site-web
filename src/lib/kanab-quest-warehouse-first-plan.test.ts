import { describe, expect, it } from "vitest";
import { KQ_STARTING_CASH_CENTS } from "./kanab-quest-equipment";
import { KQ_WAREHOUSE_UNLIT_CODE, createKqWarehouseEmpty, getKqWarehouseQuote, getKqWarehouseSummary, isKqWarehouseZoneOperational, validateKqWarehouseState } from "./kanab-quest-warehouse";
import { getKqWarehouseSpatialLayout, validateKqWarehouseSpatialTransition } from "./kanab-quest-warehouse-spatial";
import { getKqPostHarvestRoomView } from "./kanab-quest-post-harvest-room";
import { getKqFirstHarvestPreparation, proposeFirstWarehousePlan } from "./kanab-quest-warehouse-first-plan";

describe("Première installation du Quartier", () => {
  it("fits the starting wallet, the whole first cycle and both harvest capacities", () => {
    const empty = createKqWarehouseEmpty();
    const draft = proposeFirstWarehousePlan(empty)!;
    const quote = getKqWarehouseQuote(draft, empty);
    const summary = getKqWarehouseSummary(quote.nextState);
    expect(validateKqWarehouseState(draft)).toEqual([]);
    expect(validateKqWarehouseSpatialTransition(empty, quote.nextState)).toEqual([]);
    expect(quote.nextState.postHarvestLayout).toBe(1);
    expect(getKqWarehouseSpatialLayout(quote.nextState).items.map(item => item.id)).toEqual(["premiere-zone"]);
    expect(getKqPostHarvestRoomView(quote.nextState, "drying").zones.map(zone => zone.id)).toEqual(["premier-sechage"]);
    expect(getKqPostHarvestRoomView(quote.nextState, "storage").zones.map(zone => zone.id)).toEqual(["premier-stockage"]);
    expect(summary.activeAreaM2).toBe(1);
    expect(summary.estimatedHarvestGrams).toBeGreaterThan(0);
    expect(summary.storageCapacityGrams).toBeGreaterThanOrEqual(summary.estimatedHarvestGrams);
    expect(summary.dryingCapacityGrams).toBeGreaterThanOrEqual(summary.estimatedHarvestGrams);
    expect(draft.airPlacements).toMatchObject([{ code: "SIM-AIR-01" }]);
    expect(quote.purchases.some(item => item.code === "SIM-AIR-01")).toBe(true);
    expect(quote.totalCostCents + summary.operatingCostCents).toBeLessThanOrEqual(KQ_STARTING_CASH_CENTS);
    expect(getKqFirstHarvestPreparation(quote.nextState)).toMatchObject({ missing: [] });
    expect(empty).toEqual(createKqWarehouseEmpty());
    expect(draft.equipment).toEqual([]);
    expect(proposeFirstWarehousePlan(quote.nextState)).toBeNull();
    expect(getKqWarehouseQuote(quote.nextState, quote.nextState).totalCostCents).toBe(0);
  });

  it("distinguishes a manually equipped zone from the post-harvest plan, using the same wallet", () => {
    const empty = createKqWarehouseEmpty();
    const complete = proposeFirstWarehousePlan(empty)!;
    const unlit = getKqWarehouseQuote({ ...empty, zones: complete.zones.map(zone => ({
      ...zone, active: false, lightingCode: KQ_WAREHOUSE_UNLIT_CODE,
    })) }, empty).nextState;
    expect(isKqWarehouseZoneOperational(unlit.zones[0])).toBe(false);
    expect(proposeFirstWarehousePlan(unlit)).toBeNull();
    const manual = { ...empty, zones: complete.zones };
    const manualQuote = getKqWarehouseQuote(manual, empty);
    expect(manualQuote.nextState.zones.some(isKqWarehouseZoneOperational)).toBe(true);
    expect(getKqFirstHarvestPreparation(manualQuote.nextState)).toEqual({
      drying: 0, storage: 0, missing: ["un espace de séchage", "des contenants de stockage"],
    });
    const upgrade = getKqWarehouseQuote({
      ...manualQuote.nextState, serviceZones: complete.serviceZones,
    }, manualQuote.nextState);
    const completeQuote = getKqWarehouseQuote(complete, empty);
    expect(manualQuote.totalCostCents).toBeLessThan(completeQuote.totalCostCents);
    const afterManualAndServices = KQ_STARTING_CASH_CENTS - manualQuote.totalCostCents - upgrade.totalCostCents;
    expect(afterManualAndServices).toBeGreaterThan(getKqWarehouseSummary(upgrade.nextState).operatingCostCents);
    expect(getKqFirstHarvestPreparation(upgrade.nextState).missing).toEqual([]);
  });
});
