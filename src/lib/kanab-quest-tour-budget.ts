import { KQ_STAFF_CITIES } from "./kanab-quest-prospecting";
import { KQ_TOUR_HOTELS, type KqTourHotel } from "./kanab-quest-tour-quote";

export type KqTourSelection = { cityId: string; appointments: number; hotel: KqTourHotel };
type Cost = { totalCents: number; km: number; nights: number };

export function limitKqTourEnvelope(cashCents: number, draftCents: number | null) {
  const maxCents = Math.min(50_000, Math.max(0, cashCents));
  return { maxCents, envelopeCents: Math.min(maxCents, Math.max(0, draftCents ?? 25_000)) };
}

export function getKqTourBudgetAlternative(selection: KqTourSelection, current: Cost, envelopeCents: number,
  preview: (selection: KqTourSelection) => Cost | null) {
  function fits(candidate: KqTourSelection, reason: "hotel" | "visits" | "city") {
    const quote = preview(candidate);
    return quote && quote.totalCents <= envelopeCents ? { selection: candidate, reason, quote } : null;
  }
  if (current.totalCents <= envelopeCents) return null;
  // Preserve the city and the number of meetings before proposing a smaller trip.
  if (current.nights) {
    for (const hotel of (["comfort", "budget"] as const)) {
      if (KQ_TOUR_HOTELS[hotel].cents >= KQ_TOUR_HOTELS[selection.hotel].cents) continue;
      const option = fits({ ...selection, hotel }, "hotel");
      if (option) return option;
    }
  }
  for (let appointments = selection.appointments - 1; appointments > 0; appointments--) {
    for (const hotel of new Set([selection.hotel, "budget" as const])) {
      const option = fits({ ...selection, appointments, hotel }, "visits");
      if (option) return option;
    }
  }
  return KQ_STAFF_CITIES.filter(city => city.id !== selection.cityId).flatMap(city => {
    const option = fits({ ...selection, cityId: city.id, hotel: "budget" }, "city");
    return option && option.quote.km < current.km ? [option] : [];
  }).sort((a, b) => a.quote.km - b.quote.km || a.quote.totalCents - b.quote.totalCents)[0] ?? null;
}
