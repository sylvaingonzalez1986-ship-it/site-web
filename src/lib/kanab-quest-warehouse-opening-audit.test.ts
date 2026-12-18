import { expect, it } from "vitest";
import { createKqWarehouseEmpty, getKqWarehouseQuote, getKqWarehouseSummary, validateKqWarehouseState } from "./kanab-quest-warehouse";
import { getKqWarehousePlanCultureBudget } from "./kanab-quest-warehouse-plan-review";
import { getKqFirstWarehousePlanOptions, proposeFirstWarehousePlan } from "./kanab-quest-warehouse-first-plan";
import { validateKqWarehouseSpatialTransition } from "./kanab-quest-warehouse-spatial";

it("compares the starter budget for 1, 5 and 10 m² using existing warehouse quotes", () => {
  const empty = createKqWarehouseEmpty();
  const openingCashCents = 1_000_000;
  expect(getKqFirstWarehousePlanOptions(empty, openingCashCents).map(p => p.area)).toEqual([5, 1, 10]);
  expect(getKqFirstWarehousePlanOptions(empty, 200_000).map(p => p.area)).toEqual([1]);
  expect(getKqFirstWarehousePlanOptions(empty, 400_000).map(p => p.area)).toEqual([5, 1]);
  for (const area of [1, 5, 10] as const) {
    const draft = proposeFirstWarehousePlan(empty, area)!;
    expect(validateKqWarehouseState(draft)).toEqual([]);
    const quote = getKqWarehouseQuote(draft, empty);
    expect(getKqFirstWarehousePlanOptions(quote.nextState, openingCashCents)).toEqual([]);
    const spatialErrors = validateKqWarehouseSpatialTransition(empty, quote.nextState);
    const summary = getKqWarehouseSummary(quote.nextState);
    const reserve = getKqWarehousePlanCultureBudget(quote.nextState).reserveCents;
    const bill = quote.totalCostCents + reserve;
    if (process.env.KQ_SHOW_OPENING_AUDIT === "1") {
      process.stderr.write(JSON.stringify({
        area, installationCents: quote.totalCostCents, reserveCents: reserve,
        remainingCents: openingCashCents - bill,
      }) + "\n");
    }
    expect(spatialErrors).toEqual([]);
    expect(summary.activeAreaM2).toBe(area);
    expect(summary.dryingCapacityGrams).toBeGreaterThanOrEqual(summary.estimatedHarvestGrams);
    expect(summary.storageCapacityGrams).toBeGreaterThanOrEqual(summary.estimatedHarvestGrams);
    expect(bill).toBeLessThan(openingCashCents);
    if (area === 5) expect(openingCashCents - bill).toBeGreaterThan(500_000);
    if (area !== 1) expect(bill).toBeGreaterThan(200_000);
  }
});
