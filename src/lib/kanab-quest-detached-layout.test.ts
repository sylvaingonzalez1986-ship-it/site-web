import { describe, expect, it } from "vitest";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseSummary, validateKqWarehouseState, compactKqWarehouseToStarterFloor, type KqWarehouseState } from "./kanab-quest-warehouse";
import { getKqWarehouseSpatialLayout } from "./kanab-quest-warehouse-spatial";
import { getKqPostHarvestRoomView, proposeKqPostHarvestPost } from "./kanab-quest-post-harvest-room";

describe("separate post-harvest floors", () => {
  const before = createKqWarehouseStarter(true);
  const x = before.zones[0].x, y = before.zones[0].y;
  const sharedCell: KqWarehouseState = { ...before, serviceZones: before.serviceZones!.map(zone => ({ ...zone, x, y })) };
  const detached: KqWarehouseState = { ...sharedCell, postHarvestLayout: 1 };

  it("reuses equivalent coordinates across three rooms without changing capacity, device, invoice or investment", () => {
    expect(validateKqWarehouseState(sharedCell)).not.toEqual([]);
    expect(validateKqWarehouseState(detached)).toEqual([]);
    const quote = getKqWarehouseQuote(detached, before);
    expect(quote.totalCostCents).toBe(0);
    expect(quote.nextState.equipment).toEqual(before.equipment);
    expect(quote.nextState.storageClimateCode).toEqual(before.storageClimateCode);
    const old = getKqWarehouseSummary(before), after = getKqWarehouseSummary(quote.nextState);
    expect(after.dryingCapacityGrams).toBe(old.dryingCapacityGrams);
    expect(after.storageCapacityGrams).toBe(old.storageCapacityGrams);
    expect(after.freeAreaM2).toBe(old.freeAreaM2 + old.dryingAreaM2 + old.storageAreaM2);
    expect(getKqWarehouseSpatialLayout(quote.nextState).items.every(item => item.kind !== "storage" && item.kind !== "drying")).toBe(true);
    expect(getKqPostHarvestRoomView(quote.nextState, "drying").zones.map(zone => zone.id)).toEqual(["starter-drying"]);
    expect(getKqWarehouseQuote(before, quote.nextState).nextState.postHarvestLayout).toBe(1);
  });

  it("keeps local overlap, bounded coordinates, stable identifiers and no downgrade by reopening", () => {
    const drying = detached.serviceZones!.find(zone => zone.kind === "drying")!;
    expect(validateKqWarehouseState({ ...detached, serviceZones: [...detached.serviceZones!, { ...drying, id: "another-dryer" }] })).toContain("Deux postes de la même salle ne peuvent pas se superposer.");
    expect(validateKqWarehouseState({ ...detached, serviceZones: [{ ...drying, x: 10 }] })).not.toEqual([]);
    expect(validateKqWarehouseState({ ...detached, serviceZones: [{ ...drying, id: before.zones[0].id }] })).not.toEqual([]);
    expect(validateKqWarehouseState({ ...detached, postHarvestLayout: "1" })).not.toEqual([]);
    expect(compactKqWarehouseToStarterFloor(detached)).toBeNull();
  });

  it("lets a full culture floor coexist with a new paid dryer post", () => {
    const state = { ...before, zones: [{ ...before.zones[0], x: 0, y: 0, width: 10, height: 10 }], serviceZones: [], preparedAreaM2: 100 };
    const next = proposeKqPostHarvestPost(state, { id: "new-drying", kind: "drying", name: "Séchoir", deviceCode: "SJ-DRYIT90", width: 1, height: 1 });
    expect(next?.postHarvestLayout).toBe(1);
    expect(next?.serviceZones?.[0]).toMatchObject({ x: 0, y: 0 });
    const quote = getKqWarehouseQuote(next!, state);
    expect(quote.nextState.preparedAreaM2).toBe(101);
    expect(quote.preparationCostCents).toBe(12000);
    expect(quote.nextState.zones).toEqual(state.zones);
  });
});
