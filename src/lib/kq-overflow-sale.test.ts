import { describe, expect, it } from "vitest";
import type { KqStorageSnapshot } from "./kanab-quest-api";
import { getOverflowQuote, newOverflowReceipt } from "./kq-overflow-sale";

const serverNow = "2026-12-15T10:00:00Z";
const sale = { flowerId: "a", units: 25, payoutCents: 135, netPayoutCents: 110, automatic: false, soldAt: serverNow };
function snapshot(...overflowSales: KqStorageSnapshot["overflowSales"]) {
  return { serverNow, overflowSales, lots: [{ flowerId: "a", varietyName: "Test", flowerStatus: "burned",
    projection: { harvestedAt: serverNow, capacity: { overflowUnits: 200 } },
    overflowOffer: { units: 25, payoutCents: 135, netPayoutCents: 112 } }] } as KqStorageSnapshot;
}
describe("manual surplus", () => {
  it("uses the partial wholesale quote instead of all unprotected grams", () => {
    const s = snapshot();
    expect(getOverflowQuote(s, "a")?.units).toBe(25);
    s.lots[0].flowerStatus = "available";
    expect(getOverflowQuote(s, "a")).toBeNull();
    s.lots[0].individualJury = { units: 200, scoreTenths: 83, judgedAt: serverNow };
    expect(getOverflowQuote(s, "a")?.units).toBe(25);
    s.lots[0].overflowOffer!.units = 201;
    expect(getOverflowQuote(s, "a")).toBeNull();
  });
  it("reports the observed net instead of the estimate", () => {
    expect(newOverflowReceipt(snapshot(), snapshot(sale), "a")?.netPayoutCents).toBe(110);
  });
  it("does not mistake a 2xx, old, unrelated, automatic or ambiguous sale for a receipt", () => {
    for (const after of [snapshot(), snapshot({...sale,automatic:true}), snapshot({...sale,flowerId:"b"}),
      snapshot({...sale,soldAt:"2026-12-14T10:00:00Z"}),snapshot(sale,sale)]) {
      expect(newOverflowReceipt(snapshot(),after,"a")).toBeNull();
    }
    expect(newOverflowReceipt(snapshot(sale),snapshot(sale),"a")).toBeNull();
  });
});
