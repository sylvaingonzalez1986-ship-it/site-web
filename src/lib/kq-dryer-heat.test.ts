import { expect, it } from "vitest";
import { getKqDryerHeatCoverage, getKqDryerHeatCoveragePermille } from "./kq-dryer-heat";
import { isKqDryingClimateBatch, projectKqDryingClimate } from "./kanab-quest-drying-climate";
import type { KqWarehouseState } from "./kanab-quest-warehouse";

const tube = "KQ-DRY-HEAT-TUBE";
const blower = "KQ-DRY-HEAT-BLOWER";
const dimensions = { columns: 4, rows: 4 };
const climate = { heat: true, airflow: false, dehumidify: false, temperatureC: 24 };
const plan = (deviceCode = tube, x = 0, y = 0) => ({
  postHarvestLayout: 1, dryingApplianceLayout: 1, dryingClimate: climate,
  serviceZones: [
    { id: "heat", x, y, width: 1, height: 1, kind: "drying", deviceCode },
    { id: "net", x: 2, y: 0, width: 2, height: 1, kind: "drying", deviceCode: "SJ-DRYIT90" },
  ],
}) as Pick<KqWarehouseState, "postHarvestLayout" | "dryingApplianceLayout" | "dryingClimate" | "serviceZones">;

it("clips heater zones at the wall and distinguishes the two models by reach", () => {
  expect(getKqDryerHeatCoverage(plan(tube), dimensions)).toHaveLength(6);
  expect(getKqDryerHeatCoverage(plan(blower), dimensions)).toHaveLength(10);
  expect(getKqDryerHeatCoveragePermille(plan(tube), dimensions)).toBe(500);
  expect(getKqDryerHeatCoveragePermille(plan(blower), dimensions)).toBe(1000);
  expect(getKqDryerHeatCoveragePermille(plan(blower, 0, 3), dimensions)).toBe(0);
  const off = { ...plan(), dryingClimate: { ...climate, heat: false } };
  expect(getKqDryerHeatCoverage(off, dimensions)).toEqual([]);
  expect(getKqDryerHeatCoverage(off, dimensions, true)).toHaveLength(6);
  expect(getKqDryerHeatCoverage({ ...off, serviceZones: [] }, dimensions, true)).toEqual([]);
});

it("accelerates only the covered portion of the lot forecast and preserves earlier snapshots", () => {
  const load = { estimatedDryGrams: 250, capacityGrams: 2000, roomM3: 250 };
  const full = projectKqDryingClimate(climate, load, [tube], 1000);
  const partial = projectKqDryingClimate(climate, load, [tube], 500);
  const far = projectKqDryingClimate(climate, load, [tube], 0);
  const old = projectKqDryingClimate(climate, load, [tube]);
  expect(far.baseMinutes - full.baseMinutes).toBe(1440);
  expect(far.baseMinutes - partial.baseMinutes).toBe(720);
  expect(partial).toMatchObject({ heatAromaLoss: 6, heatCoveragePermille: 500, qualityDeltaCenti: far.qualityDeltaCenti });
  expect(far).toMatchObject({ heatAromaLoss: 0 });
  expect(far.wattHours).toBeGreaterThan(full.wattHours);
  expect(old).not.toHaveProperty("heatCoveragePermille");
  expect(old.baseMinutes).toBe(full.baseMinutes);
  expect([full, partial, far, old].every(isKqDryingClimateBatch)).toBe(true);
  expect(isKqDryingClimateBatch({ ...partial, heatCoveragePermille: 1001 })).toBe(false);
});
