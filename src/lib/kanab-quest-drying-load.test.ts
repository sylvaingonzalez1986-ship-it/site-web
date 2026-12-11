import { describe, it, expect } from "vitest";
import { projectKqDryingClimate, isKqDryingClimateBatch } from "./kanab-quest-drying-climate";

const air = { heat: false, dehumidify: false, airflow: true };
const dehu = { ...air, dehumidify: true };
const load = { estimatedDryGrams: 250, capacityGrams: 1_000, roomM3: 250 };
describe("virtual drying decisions depend on the batch and the room", () => {
  it("reverses the quality preference between a light and crowded load", () => {
    const crowded = { ...load, estimatedDryGrams: 850 };
    expect(projectKqDryingClimate(air, load)).toMatchObject({ version: 2, baseMinutes: 360, qualityDeltaCenti: 15, wattHours: 270 });
    expect(projectKqDryingClimate(dehu, load).qualityDeltaCenti).toBe(0);
    expect(projectKqDryingClimate(air, crowded)).toMatchObject({ baseMinutes: 450, qualityDeltaCenti: -30 });
    expect(projectKqDryingClimate(dehu, crowded)).toMatchObject({ baseMinutes: 330, qualityDeltaCenti: 15, wattHours: 1348 });
    expect(projectKqDryingClimate({ ...dehu, heat: true }, crowded)).toMatchObject({ baseMinutes: 270, qualityDeltaCenti: -10 });
  });
  it("does not confuse adding rack capacity with moving the air in a larger volume", () => {
    const crowded = { ...load, estimatedDryGrams: 850 };
    expect(projectKqDryingClimate(dehu, { ...crowded, capacityGrams: 2000 }).baseMinutes).toBe(300);
    expect(projectKqDryingClimate(dehu, { ...crowded, roomM3: 2500 }).baseMinutes).toBe(360);
    expect(projectKqDryingClimate(air, { ...crowded, capacityGrams: 2000, roomM3: 100 }).baseMinutes).toBe(420);
  });
  it("accepts frozen old batches without rebalancing and checks contextual snapshots", () => {
    const v1 = projectKqDryingClimate(air);
    const v2 = projectKqDryingClimate(air, load);
    expect(isKqDryingClimateBatch(v1)).toBe(true);
    expect(isKqDryingClimateBatch(v2)).toBe(true);
    expect(isKqDryingClimateBatch({ ...v2, qualityDeltaCenti: 932 })).toBe(false);
    expect(isKqDryingClimateBatch({ ...v2, load: { ...load, roomM3: -1 } })).toBe(false);
    expect(projectKqDryingClimate(air, { ...load, roomM3: 0 })).toEqual(v1);
  });
});
