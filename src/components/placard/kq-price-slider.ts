export const KQ_PRICE_SLIDER_MIN = 50;
export const KQ_PRICE_SLIDER_MAX = 250;

export function getKqPriceSliderValue(priceCents: number, referenceCents: number) {
  const ratio = Number.isSafeInteger(priceCents) && priceCents > 0
    ? Math.round(priceCents / referenceCents * 100) : 100;
  return Math.min(KQ_PRICE_SLIDER_MAX, Math.max(KQ_PRICE_SLIDER_MIN, ratio));
}

export function priceFromKqSlider(percent: number, referenceCents: number) {
  return Math.max(1, Math.min(1_000_000, Math.round(referenceCents * percent / 100)));
}

export function hasKqPriceLoyaltyRisk(isSelling: boolean, forecast: { ordersPerDay: number; satisfactionLabel: string } | null) {
  return isSelling && !!forecast && forecast.ordersPerDay > 0 && forecast.satisfactionLabel === "disappointed";
}
