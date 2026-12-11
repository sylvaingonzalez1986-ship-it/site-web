import { describe, expect, it } from "vitest";
import { createKqWarehouseEmpty, createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseSummary } from "./kanab-quest-warehouse";
import { getKqPostHarvestRoomView, projectKqPostHarvestRoom, proposeKqPostHarvestPost } from "./kanab-quest-post-harvest-room";

describe("detached post-harvest room observations", () => {
  it.each(["drying", "storage"] as const)("keeps %s equipment, capacity and local coordinates without rewriting the legacy plan", kind => {
    const state = createKqWarehouseStarter();
    const previous = structuredClone(state);
    const summary = getKqWarehouseSummary(state);
    const view = getKqPostHarvestRoomView(state, kind);
    expect(view.capacityGrams).toBe(kind === "drying" ? summary.dryingCapacityGrams : summary.storageCapacityGrams);
    expect(view.zones.map(zone => zone.id)).toEqual([`starter-${kind}`]);
    expect(view.zones.every(zone => zone.kind === kind)).toBe(true);
    expect(projectKqPostHarvestRoom(view).fittings[0].x).toBe(0);
    expect(state).toEqual(previous);
  });

  it("distinguishes no save, a historical capacity and a real empty room", () => {
    const historical = createKqWarehouseStarter();
    delete historical.serviceZones;
    expect(getKqPostHarvestRoomView(null, "drying")).toMatchObject({ capacityGrams: null, legacy: false, zones: [] });
    expect(getKqPostHarvestRoomView(historical, "drying")).toMatchObject({ capacityGrams: 5000, legacy: true, zones: [] });
    expect(getKqPostHarvestRoomView(createKqWarehouseEmpty(), "drying")).toMatchObject({ capacityGrams: 0, legacy: false, zones: [] });
  });

  it("does not display a storage-only climate unit in the dryer", () => {
    const state = { ...createKqWarehouseStarter(), storageClimateCode: "SIM-STORAGE-CLIMATE-02" };
    expect(getKqPostHarvestRoomView(state, "drying").climateCode).toBeNull();
    expect(getKqPostHarvestRoomView(state, "storage").climateCode).toBe(state.storageClimateCode);
  });
});

describe("room management on the historical save contract", () => {
  const post = { id: "new-drying", kind: "drying" as const, name: "Séchoir 2", deviceCode: "SJ-DRYIT90", width: 2, height: 1 };

  it("adds a dryer post with a real quote without touching cultivation or storage", () => {
    const state = createKqWarehouseStarter();
    const previous = structuredClone(state);
    const next = proposeKqPostHarvestPost(state, post);
    expect(next).not.toBeNull();
    expect(next!.zones).toEqual(previous.zones);
    expect(getKqPostHarvestRoomView(next!, "storage")).toEqual(getKqPostHarvestRoomView(previous, "storage"));
    const quote = getKqWarehouseQuote(next!, state);
    expect(quote.totalCostCents).toBeGreaterThan(0);
    expect(getKqPostHarvestRoomView(quote.nextState, "drying").capacityGrams).toBe(getKqPostHarvestRoomView(state, "drying").capacityGrams! + 2000);
    expect(state).toEqual(previous);
  });

  it("cannot place a storage device in a dryer or ignore occupied floor space", () => {
    const state = createKqWarehouseStarter(true);
    expect(proposeKqPostHarvestPost(state, { ...post, deviceCode: "CURTEC-60L" })).toBeNull();
    expect(proposeKqPostHarvestPost(state, { ...post, width: 10, height: 10 })).toBeNull();
    expect(proposeKqPostHarvestPost(state, { ...post, id: "starter" })).toBeNull();
    expect(proposeKqPostHarvestPost(state, { ...post, width: 0 })).toBeNull();
  });
});
