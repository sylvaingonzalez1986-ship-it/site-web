import { describe, expect, it } from "vitest";
import { createKqWarehouseEmpty, validateKqWarehouseState, getKqWarehouseQuote, getKqWarehouseSummary, getKqPostHarvestDimensions, KQ_DRYER_BAY_COST_CENTS, type KqWarehouseServiceZone } from "./kanab-quest-warehouse";
import { getKqPostHarvestRoomView, projectKqPostHarvestRoom, proposeKqPostHarvestPost } from "./kanab-quest-post-harvest-room";

describe("dryer bays", () => {
  const base = { ...createKqWarehouseEmpty(), postHarvestLayout: 1 as const };
  it("adds one paid strip per confirmation without adding dry capacity or occupying storage", () => {
    let saved = base;
    for (let dryerBays = 1; dryerBays <= 5; dryerBays++) {
      const quote = getKqWarehouseQuote({ ...saved, dryerBays }, saved);
      saved = quote.nextState as typeof saved;
      expect(quote.totalCostCents).toBe(KQ_DRYER_BAY_COST_CENTS);
      expect(getKqPostHarvestDimensions(saved, "drying")).toEqual({ columns: 10 + dryerBays * 2, rows: 10 });
      expect(getKqPostHarvestDimensions(saved, "storage")).toEqual({ columns: 10, rows: 10 });
      expect(getKqWarehouseSummary(saved)).toMatchObject({ totalAreaM2: 100, dryingCapacityGrams: 0 });
      expect(getKqWarehouseQuote(saved, saved).totalCostCents).toBe(0);
    }
    expect(() => getKqWarehouseQuote({ ...saved, dryerBays: 6 }, saved)).toThrow();
    expect(() => getKqWarehouseQuote({ ...saved, dryerBays: 4 }, saved)).toThrow();
    expect(() => getKqWarehouseQuote({ ...base, dryerBays: 2 }, base)).toThrow();
    expect(getKqWarehouseQuote(base, saved).nextState.dryerBays).toBe(5);
  });
  it("admits a new support at x=10 only after expansion and preserves the existing support", () => {
    const rack: KqWarehouseServiceZone = { kind: "drying", id: "original", name: "Claies", x: 0, y: 0, width: 10, height: 1, deviceCode: "SIM-DRYING-02" };
    const installed = getKqWarehouseQuote({ ...base, serviceZones:[rack] }, base).nextState;
    const expanded = getKqWarehouseQuote({ ...installed, dryerBays: 1 }, installed).nextState;
    const next = proposeKqPostHarvestPost(expanded, { ...rack, id: "side", width: 2 });
    expect(next?.serviceZones?.[1]).toMatchObject({x:10,y:0});
    expect(next?.serviceZones?.[0]).toEqual(rack);
    expect(validateKqWarehouseState({ ...installed, serviceZones: next?.serviceZones })).not.toEqual([]);
    const built = getKqWarehouseQuote(next!,expanded);
    expect(built.dryerExtensionCostCents).toBeUndefined();
    expect(getKqWarehouseSummary(built.nextState).dryingCapacityGrams).toBeGreaterThan(getKqWarehouseSummary(expanded).dryingCapacityGrams);
    expect(projectKqPostHarvestRoom(getKqPostHarvestRoomView(expanded, "drying")).width).toBe(16);
  });
});
