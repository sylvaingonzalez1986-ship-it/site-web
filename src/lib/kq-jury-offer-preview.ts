import { getKqMarketQualityBand, type KqMarketQuote } from "./kanab-quest-market";

export type KqJuryOfferPreview = {
  flowerId: string; units: number; offer: null | {
    route: string; policy: string; payoutCents: number; demand: number;
    inputGrams: number; remainderGrams: number; expiresAt: string;
  };
};
type MarketLot = { flowerId: string; status: string; harvestGrams: number;
  storage?: {capacity?: {totalUnits?: number}}; options: readonly KqMarketQuote[] };

/** A read-only recommendation from the current lot's server quotes. Never
 * use an unavailable route, a refused price or a guessed quantity. */
export function getKqJuryOfferPreview(flowerId: string, lots: readonly MarketLot[], now = Date.now()): KqJuryOfferPreview | null {
  const lot = lots.find(item => item.flowerId === flowerId && item.status === "ready");
  const units = lot?.storage?.capacity?.totalUnits;
  if (!lot || !Number.isSafeInteger(units) || units! <= 0 || !Number.isFinite(lot.harvestGrams) || Math.abs(lot.harvestGrams - units! / 10) > .11) return null;
  const offers = lot.options.flatMap(quote => {
    const market = quote.market;
    if (!quote.available || quote.blockedReason || !market || market.progressionReason || !(Date.parse(market.expiresAt) > now)
      || !(quote.processedInputGrams > 0) || quote.processedInputGrams > units! / 10 + .11
      || !Number.isFinite(quote.remainderGrams) || quote.remainderGrams < 0
      || Math.abs(quote.processedInputGrams + quote.remainderGrams - units! / 10) > .11) return [];
    return market.offers.flatMap(offer => offer.accepted && Number.isSafeInteger(offer.payoutCents) && offer.payoutCents >= 0
      && Number.isFinite(offer.demand) && offer.demand >= 0 && offer.demand <= 100
      ? [{route:quote.name,policy:offer.label,payoutCents:offer.payoutCents,demand:offer.demand,
          inputGrams:quote.processedInputGrams,remainderGrams:quote.remainderGrams,expiresAt:market.expiresAt}]
      : []);
  }).sort((a,b)=>b.payoutCents-a.payoutCents || b.inputGrams-a.inputGrams || b.demand-a.demand);
  return {flowerId, units: units!, offer: offers[0] ?? null};
}

export function getKqJuryReview(scoreTenths: number, lang: "fr" | "en" = "fr") {
  const en = lang === "en";
  switch (getKqMarketQualityBand(scoreTenths / 10)) {
    case "signature": return {label:"Signature",text:en?"High score: compare eligible high-end routes for this lot.":"Note élevée : compare les filières haut de gamme auxquelles ton lot est admissible."};
    case "premium": return {label:"Premium",text:en?"Very good selling score. Compare offers and preparation costs.":"Très bonne note de vente. Compare les offres et les coûts de préparation."};
    case "selection": return {label:en?"Selection":"Sélection",text:en?"Good selling score. Several routes may suit this lot.":"Bonne note de vente. Plusieurs circuits peuvent convenir à ce lot."};
    case "standard": return {label:"Standard",text:en?"Solid selling score. Compare bulk sale and available processing.":"Note de vente correcte. Compare l'écoulement brut et la transformation disponible."};
    default: return {label:en?"Biomass":"Biomasse",text:en?"Modest score. Check available outlets before preparing a sale.":"Note modeste. Vérifie les débouchés disponibles avant de préparer une vente."};
  }
}
