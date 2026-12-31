import { describe, expect, it } from "vitest";
import type { KqCommerceSnapshot, KqCommerceStock } from "@/lib/kanab-quest-commerce";
import { createKqOnlinePreview } from "@/lib/kanab-quest-online";
import { getKqProspectedShops, KQ_SHOP_PRICE_REFERENCE_CENTS as reference } from "@/lib/kanab-quest-prospected-shops";
import { getBuyerChoices } from "./KqBuyerChoices";

const now = Date.parse("2026-12-31T09:00:00Z");
const stock: KqCommerceStock = {
  id: "stock", flowerId: "flower", name: "Essai", route: "raw", batchRoute: "raw", juryScore: 9, initialUnits: 1200,
  remainingUnits: 1200, equivalentUnits: 1200, originalUnits: 1200, baseUnitCents: 180, repExact: 0, repRounded: 0,
  professionalUnits: 0, counted: false,
};
function snapshot(served: string[] = []): KqCommerceSnapshot {
  return {
    revision: 1, cashCents: 100000, reputation: 0, clients: 0, computerOwned: true, internetRenew: true,
    campaign: { id: "cycle", revision: 1, reputation: 0, clientsStart: 0, event: "normal", internetPaid: true,
      directUsed: 0, shopUsed: 0, goodUnits: 0, disappointmentUnits: 0 },
    stocks: [stock], receipts: [], marketVolumes: {}, ownVolumes: {}, routeSales: {}, rawLots: [],
    electricityOutstandingCents: 0, online: createKqOnlinePreview(now), shopPricingVersion: 1,
    prospectedShops: getKqProspectedShops({ rennes: 2 }, served),
  };
}
describe("Réglages proposés avant le devis", () => {
  const selectedId = "rennes:1";
  it("propose précisément la capacité du contact choisi, même si un autre prend toute la demande", () => {
    const input = {data:snapshot(), stock, now, ask:reference, selectedId, units:300};
    const before = getBuyerChoices(input);
    expect(before.available.map(row => row.shop.id)).toEqual(["rennes:2"]);
    expect(before.adjustment).toEqual({field:"quantity",value:250});
    expect(getBuyerChoices({...input,units:250}).available[0].shop.id).toBe(selectedId);
    expect(input.units).toBe(300);
  });
  it("propose le prix de référence seulement si la quantité saisie convient toujours", () => {
    const input = {data:snapshot(), stock, now, selectedId, ask:500};
    expect(getBuyerChoices({...input,units:250}).adjustment).toEqual({field:"price",value:reference});
    expect(getBuyerChoices({...input,units:251}).adjustment).toBeUndefined();
  });
  it("ne réoriente ni une boutique déjà livrée ni une boutique absente", () => {
    for (const id of [selectedId,"missing"]) {
      const result = getBuyerChoices({data:snapshot([selectedId]),stock,now,ask:500,selectedId:id});
      expect(result.adjustment).toBeUndefined();
      expect(result.targetReason).toBeTruthy();
    }
  });
  it("ne présente pas le prix comme solution si la qualité ou la saisie bloque la vente", () => {
    const input = {data:snapshot(),stock,now,selectedId,ask:500};
    expect(getBuyerChoices({...input,stock:{...stock,juryScore:4}}).adjustment).toBeUndefined();
    expect(getBuyerChoices({...input,ask:undefined}).adjustment).toBeUndefined();
    expect(getBuyerChoices({...input,ask:reference}).adjustment).toBeUndefined();
  });
});
