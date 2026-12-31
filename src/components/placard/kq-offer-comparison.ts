import { previewKqBusinessPayment } from "@/lib/kanab-quest-business";
import type { KqCommerceOffer, KqCommerceSnapshot } from "@/lib/kanab-quest-commerce";

type Amount = Pick<KqCommerceOffer, "unitCents" | "payoutCents" | "units" | "reason" | "maxUnits">;
export type NamedOffer = { name: string; offer: Amount };

export function offerNet(data: KqCommerceSnapshot, payoutCents: number) {
  return data.business && Number.isSafeInteger(data.electricityOutstandingCents)
    ? previewKqBusinessPayment(payoutCents, data.business, data.electricityOutstandingCents).netPayoutCents
    : undefined;
}

/** Compare the same prices and totals the player sees. The quote already includes any demand bonus. */
export function compareKqOffers(offers: NamedOffer[], units: number | undefined, net: (payoutCents: number) => number | undefined) {
  const valid = offers.filter(({ offer }) => !offer.reason && offer.units > 0 && offer.units <= offer.maxUnits
    && (units === undefined || offer.units === units));
  if (valid.length < 2) return null;
  const rows = valid.map(({ name, offer }) => ({
    name, offer, units: offer.units, rate: Math.round(offer.unitCents), gross: offer.payoutCents, net: net(offer.payoutCents),
  }));
  const netKnown = rows.every(row => Number.isSafeInteger(row.net));
  const total = (row: typeof rows[number]) => netKnown ? row.net! : row.gross;
  const rate = Math.max(...rows.map(row => row.rate));
  const amount = Math.max(...rows.map(total));
  const priceLeaders = rows.filter(row => row.rate === rate);
  const totalLeaders = rows.filter(row => total(row) === amount);
  if (priceLeaders.length === rows.length && totalLeaders.length === rows.length) return null;
  return { rate, amount, netKnown, priceLeaders, totalLeaders, count: rows.length };
}

export type OfferComparison = ReturnType<typeof compareKqOffers>;

/** Match the exact eligible quote, even when two shops have the same name or tariff. */
export function offerHighlight(comparison: OfferComparison, offer: Amount) {
  if (!comparison) return null;
  const { count, priceLeaders, totalLeaders } = comparison;
  const price = priceLeaders.length < count && priceLeaders.some(row => row.offer === offer);
  const total = totalLeaders.length < count && totalLeaders.some(row => row.offer === offer);
  if (price && total) return "Meilleur prix et meilleur total";
  if (price) return "Meilleur prix au gramme";
  if (total) return "Meilleur total";
  return null;
}

// Rows are already eligible for the requested quantity. Keep the requested contact,
// one example of the best rate and one of the largest payments directly reachable.
// Prefer the higher payout on rate ties, then the existing contact order.
export function groupBuyerOffers<T extends { id: string; offer: Amount }>(
  rows: T[], selectedId: string | undefined, net: (cents: number) => number | undefined,
) {
  if (rows.length <= 2) return { primary: rows, others: [] as T[] };
  const ranked = rows.map(row => ({ row, rate: Math.round(row.offer.unitCents), net: net(row.offer.payoutCents) }));
  const netKnown = ranked.every(item => Number.isSafeInteger(item.net));
  const amount = (item: typeof ranked[number]) => netKnown ? item.net! : item.row.offer.payoutCents;
  ranked.sort((a, b) => amount(b) - amount(a) || b.rate - a.rate || b.row.offer.units - a.row.offer.units);
  const bestRate = ranked.reduce((best, item) => item.rate > best.rate ? item : best);
  const keep = new Set([bestRate.row.id, ranked[0].row.id]);
  if (selectedId) keep.add(selectedId);
  // A better network tariff should never hide every named contact.
  const contact = ranked.find(item => item.row.id);
  if (contact && keep.size === 1 && keep.has("")) keep.add(contact.row.id);
  const others = rows.filter(row => !keep.has(row.id));
  // A lone alternative takes up no more space than the expansion button.
  return others.length < 2 ? { primary: rows, others: [] as T[] } : { primary: rows.filter(row => keep.has(row.id)), others };
}
