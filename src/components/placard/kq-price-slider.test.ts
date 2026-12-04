import { describe, expect, it } from "vitest";
import { estimateKqOnlineOffer, createKqOnlinePreview } from "@/lib/kanab-quest-online";
import { getKqPriceSliderValue, hasKqPriceLoyaltyRisk, priceFromKqSlider } from "./kq-price-slider";

describe("jauge de prix en ligne", () => {
  it("utilise le prix TTC par paquet, sans altérer la saisie manuelle", () => {
    expect(priceFromKqSlider(100, 5000)).toBe(5000);
    expect(priceFromKqSlider(105, 5000)).toBe(5250);
    expect(getKqPriceSliderValue(5250, 5000)).toBe(105);
    expect(getKqPriceSliderValue(10000, 3000)).toBe(250);
    expect(getKqPriceSliderValue(NaN, 3000)).toBe(100);
  });
  it("s’appuie sur la demande réelle et signale une déception possible uniquement si la vente est active", () => {
    const offer = (quality: number, packetPriceCents: number) => estimateKqOnlineOffer({
      route: "raw", quality, baseUnitCents: 500, formatGrams: 5, packagingCode: "kraft-5", packetPriceCents,
      reputation: 40, clients: 12, online: createKqOnlinePreview(Date.UTC(2026, 11, 4))
    });
    const reference = offer(6, 1).referencePacketPriceCents;
    const good = offer(6, reference);
    const expensive = offer(6, Math.round(reference * 1.8));
    expect(expensive.ordersPerDay).toBeLessThan(good.ordersPerDay);
    expect(hasKqPriceLoyaltyRisk(true, expensive)).toBe(true);
    expect(hasKqPriceLoyaltyRisk(false, expensive)).toBe(false);
    expect(hasKqPriceLoyaltyRisk(true, offer(6, 100000))).toBe(false);
    expect(offer(4.5, 2500).ordersPerDay).toBe(0);
  });
});
