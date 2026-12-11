import { expect, it } from "vitest";
import { advanceKqIncidents, createKqIncidentState, getKqIncidentZoneImpact, queueKqIncidentIntervention, seedKqIncident } from "./kanab-quest-incidents";
import { getKqWarehouseInputPack } from "./kanab-quest-warehouse-preparations";
import { createKqWarehouseEmpty, getKqWarehouseQuote, getKqWarehouseSummary } from "./kanab-quest-warehouse";
import { proposeFirstWarehousePlan } from "./kanab-quest-warehouse-first-plan";
import { KQ_STARTING_CASH_CENTS } from "./kanab-quest-equipment";
const sku = "CARE-TERRALBA-LC1";
it("preserves the first 1 m² plan and applies the source pack price in virtual money", () => {
  const empty = createKqWarehouseEmpty();
  const first = getKqWarehouseQuote(proposeFirstWarehousePlan(empty)!, empty);
  const service = getKqWarehouseSummary(first.nextState).operatingCostCents;
  const pack = getKqWarehouseInputPack(sku)!;
  expect(pack.packPriceCents).toBe(690);
  expect(pack.chargesPerPack).toBe(10);
  expect(KQ_STARTING_CASH_CENTS - first.totalCostCents - service - pack.packPriceCents).toBeGreaterThan(0);
  process.stderr.write(JSON.stringify({starterCash:KQ_STARTING_CASH_CENTS,firstInstallation:first.totalCostCents,operating:service,newPack:pack.packPriceCents})+"\n");
});
it("has a delayed effect on a compatible incident and none on thrips", () => {
  const simulate = (cause: "NITROGEN" | "THRIPS", product?: string) => {
    const s = seedKqIncident(createKqIncidentState(0), { id: "in", zoneId: "a", cause, day: 0 });
    const withInput = product ? queueKqIncidentIntervention(s,{ id:"1",incidentId:"in",action:product,roll:"success" }) : s;
    return advanceKqIncidents(withInput,7,[]);
  };
  const yes=simulate("NITROGEN",sku), no=simulate("NITROGEN");
  expect(yes.interventions[0]).toMatchObject({dueDay:2,effect:"effective"});
  expect(getKqIncidentZoneImpact(yes,"a").yieldLoss).toBeLessThan(getKqIncidentZoneImpact(no,"a").yieldLoss);
  const wrong=simulate("THRIPS",sku);
  expect(wrong.interventions[0].effect).toBe("unmatched");
  expect(getKqIncidentZoneImpact(wrong,"a")).toEqual(getKqIncidentZoneImpact(simulate("THRIPS"),"a"));
  process.stderr.write(JSON.stringify({with: getKqIncidentZoneImpact(yes,"a"), without:getKqIncidentZoneImpact(no,"a")})+"\n");
});
