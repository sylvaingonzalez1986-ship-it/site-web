import { describe, expect, it } from "vitest";
import { createKqWarehouseEmpty, createKqWarehouseStarter, getKqWarehouseQuote, validateKqWarehouseState } from "./kanab-quest-warehouse";
import { isKqDryingClimateBatch, isKqDryingClimateSettings, projectKqDryingClimate } from "./kanab-quest-drying-climate";

describe("fictional dryer controls", () => {
  const careful = { heat: false, dehumidify: true, airflow: true };
  const fast = { heat: true, dehumidify: true, airflow: true };
  it("trades time and energy for quality, without changing lot capacity", () => {
    expect(projectKqDryingClimate(careful)).toMatchObject({ baseMinutes: 300, qualityDeltaCenti: 20, wattHours: 1225 });
    expect(projectKqDryingClimate(fast)).toMatchObject({ baseMinutes: 240, qualityDeltaCenti: -5, wattHours: 2780 });
    expect(projectKqDryingClimate({ heat: true, dehumidify: false, airflow: false }).qualityDeltaCenti).toBe(-45);
    expect(projectKqDryingClimate({ heat: false, dehumidify: false, airflow: false }).wattHours).toBe(0);
  });
  it("rejects forged fields and frozen batch numbers", () => {
    expect(isKqDryingClimateSettings({ ...careful, heat: 1 })).toBe(false);
    expect(isKqDryingClimateSettings({ ...careful, price: 0 })).toBe(false);
    expect(isKqDryingClimateBatch({ ...projectKqDryingClimate(careful), baseMinutes: 1 })).toBe(false);
    expect(isKqDryingClimateBatch(projectKqDryingClimate(careful))).toBe(true);
  });
  it("persists confirmed settings for an installed dryer without silently billing or altering storage", () => {
    const initial = createKqWarehouseStarter();
    const draft = { ...initial, postHarvestLayout: 1 as const, dryingClimate: careful };
    const quote = getKqWarehouseQuote(draft, initial);
    expect(quote.totalCostCents).toBe(0);
    expect(quote.nextState.dryingClimate).toEqual(careful);
    expect(quote.nextState.serviceZones).toEqual(initial.serviceZones);
    expect(getKqWarehouseQuote(initial, quote.nextState).nextState.dryingClimate).toEqual(careful);
    expect(validateKqWarehouseState({ ...createKqWarehouseEmpty(), postHarvestLayout: 1, dryingClimate: careful })).not.toEqual([]);
  });
});

it("trades game days for aroma only with a real game heater and preserves legacy snapshots", () => {
  const load = { estimatedDryGrams: 250, capacityGrams: 1000, roomM3: 250 };
  const settings = { heat: true, airflow: true, dehumidify: false };
  const devices = ["KQ-DRY-FAN", "KQ-DRY-HEAT-TUBE"];
  const slow = projectKqDryingClimate({ ...settings, temperatureC: 18 }, load, devices);
  const fast = projectKqDryingClimate({ ...settings, temperatureC: 24 }, load, devices);
  expect(slow).toMatchObject({ version: 5, baseMinutes: 3840, heat: false, heatAromaLoss: 0 });
  expect(fast).toMatchObject({ version: 5, baseMinutes: 2400, heat: true, heatAromaLoss: 12 });
  expect(projectKqDryingClimate({ ...settings, temperatureC: 24 }, load, ["KQ-DRY-FAN"])).toMatchObject({ baseMinutes: 3840, heat: false, heatAromaLoss: 0 });
  expect(projectKqDryingClimate({ ...settings, temperatureC: 18 }, { ...load, estimatedDryGrams: 850 }, devices).baseMinutes).toBeGreaterThan(slow.baseMinutes);
  expect(isKqDryingClimateBatch(slow)).toBe(true);
  expect(isKqDryingClimateBatch(fast)).toBe(true);
  expect(isKqDryingClimateBatch({ ...fast, heatAromaLoss: 0 })).toBe(false);
  expect(isKqDryingClimateBatch(projectKqDryingClimate(settings, load, devices))).toBe(true);
});
