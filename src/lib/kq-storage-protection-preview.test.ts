import { describe, expect, it } from "vitest";
import { createKqWarehouseStarter } from "./kanab-quest-warehouse";
import { getKqStorageProtectionPreview, KQ_STORAGE_PROTECTION_DEMO_DAYS } from "./kq-storage-protection-preview";

describe("aged stock comparison from the existing storage engine", () => {
  it("isolates room climate for the same protected amount, age and initial quality", () => {
    const state = { ...createKqWarehouseStarter(), storageClimateCode: "SIM-STORAGE-CLIMATE-03" };
    const unchanged = structuredClone(state);
    const example = getKqStorageProtectionPreview(state)!;
    expect(example.withoutClimate.terpeneRetentionPercent).toBe(93.33);
    expect(example.planned.terpeneRetentionPercent).toBe(96.67);
    expect(example.planned.qualityLoss).toBeLessThan(example.withoutClimate.qualityLoss);
    expect(example.planned.capacity?.totalUnits).toBe(500);
    expect(example.planned.capacity?.allocations).toEqual(example.withoutClimate.capacity?.allocations);
    expect(example.planned.elapsedGameDays).toBe(KQ_STORAGE_PROTECTION_DEMO_DAYS);
    expect(example.planned.readyAt).toBe(example.withoutClimate.readyAt);
    expect(state).toEqual(unchanged);
  });
  it("does not simulate a climate-only room that has no storage", () => {
    const state = { ...createKqWarehouseStarter(), serviceZones: [], storageClimateCode: "SIM-STORAGE-CLIMATE-03" };
    expect(getKqStorageProtectionPreview(state)).toBeNull();
  });
});
