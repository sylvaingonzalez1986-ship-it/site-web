import { getKqCommerceStockQuality, getKqRawShopUnitCents, quoteKqCommerce, type KqCommerceOffer, type KqCommerceState, type KqCommerceStock } from "./kanab-quest-commerce";
import { KQ_SHOP_CATALOG } from "./kanab-quest-shop-catalog";

const profiles = [
  ["Commerce de quartier", 250, 6.5, 0],
  ["Boutique à fort débit", 800, 7.5, 12],
  ["Boutique spécialisée", 400, 8, 30],
  ["Boutique indépendante", 600, 7, 6],
] as const;
export type KqProspectedShop = { id: string; name: string; city: string; profile: string; capacityUnits: number; minimumQuality: number; served: boolean; remainingUnits?: number; nextAvailableAt?: string };

export function getKqProspectedShopName(id: string | null | undefined) {
  if (!id || !/^[a-z-]+:(?:[1-9]|10)$/.test(id)) return undefined;
  const [cityId, ordinal] = id.split(":");
  return KQ_SHOP_CATALOG.find(row => row.id === cityId)?.names[Number(ordinal) - 1];
}

export function getKqProspectedShops(prospecting: Record<string, unknown>, used: string[], relations?: Record<string, unknown>): KqProspectedShop[] {
  return KQ_SHOP_CATALOG.flatMap(city => {
    const n = prospecting[city.id];
    if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1) return [];
    return Array.from({ length: Math.min(n, city.names.length) }, (_, index) => {
      const [profile, capacityUnits, minimumQuality] = profiles[index % profiles.length];
      const id = `${city.id}:${index + 1}`;
      const data = relations?.[id] as {remainingUnits?: unknown; nextAvailableAt?: unknown} | null | undefined;
      const remaining = typeof data?.remainingUnits === "number" && Number.isSafeInteger(data.remainingUnits)
        ? Math.max(0, Math.min(capacityUnits, data.remainingUnits)) : relations ? (used.includes(id) ? 0 : capacityUnits) : undefined;
      const next = typeof data?.nextAvailableAt === "string" && Number.isFinite(Date.parse(data.nextAvailableAt)) ? data.nextAvailableAt : undefined;
      return { id, name: city.names[index], city: city.city, profile, capacityUnits, minimumQuality,
        served: used.includes(id), ...(remaining !== undefined ? {remainingUnits: remaining} : {}), ...(next ? {nextAvailableAt: next} : {}) };
    });
  });
}


export const KQ_SHOP_PRICE_MIN_CENTS = 210;
export const KQ_SHOP_PRICE_MAX_CENTS = 500;
export const KQ_SHOP_PRICE_REFERENCE_CENTS = getKqRawShopUnitCents();

export function isKqShopAskPrice(cents: unknown): cents is number {
  return typeof cents === "number" && Number.isSafeInteger(cents)
    && cents >= KQ_SHOP_PRICE_MIN_CENTS && cents <= KQ_SHOP_PRICE_MAX_CENTS;
}

export function parseKqShopAskPrice(value: string) {
  const match = /^(\d{1,2})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return undefined;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return isKqShopAskPrice(cents) ? cents : undefined;
}

/** Integer cents mirror kq_named_shop_price_ceiling. This is a balancing rule,
 * not a prediction about actual retailers. All eligible buyers accept €3 TTC. */
export function getKqShopPriceCeiling(shop: KqProspectedShop, quality: number, reputation: number) {
  const index = Number(shop.id.split(":")[1]) - 1;
  const profilePremium = profiles[index % profiles.length]?.[3] ?? 0;
  return KQ_SHOP_PRICE_REFERENCE_CENTS + profilePremium
    + Math.floor(Math.max(0, Math.round(quality * 100) - 700) * 30 / 100)
    + Math.min(45, Math.max(0, Math.floor(reputation / 100)) * 5);
}

function getKqShopRejection(state: KqCommerceState, stock: KqCommerceStock, shop: KqProspectedShop, ask?: number) {
  return shop.served ? shop.remainingUnits !== undefined && shop.remainingUnits > 0 && shop.nextAvailableAt
    ? "Cette boutique attend son prochain réapprovisionnement." : "Cette boutique a déjà été livrée sur ce cycle."
    : stock.route !== "raw" ? "Cette boutique reprend uniquement des fleurs entières."
    : getKqCommerceStockQuality(stock) < shop.minimumQuality ? `Il faut une qualité actuelle d’au moins ${shop.minimumQuality.toLocaleString("fr-FR")}/10 pour cette boutique.`
    : ask !== undefined && (!state.online || state.online.version !== 1 || !isKqShopAskPrice(ask)) ? "Ce prix ne peut pas être utilisé pour ce lot."
    : ask !== undefined && ask > getKqShopPriceCeiling(shop, getKqCommerceStockQuality(stock), state.reputation)
      ? "Cette boutique ne reprend pas ce lot au prix proposé." : null;
}

export function quoteKqProspectedShop(state: KqCommerceState, stock: KqCommerceStock, shop: KqProspectedShop, units?: number, now?: number, ask?: number): KqCommerceOffer {
  const reason = getKqShopRejection(state, stock, shop, ask);
  const capacity = shop.remainingUnits ?? shop.capacityUnits;
  const offer = quoteKqCommerce(state, stock, "cbd-shop", "advised", reason ? 0 : Math.min(units ?? capacity, capacity), now,
    reason ? undefined : ask);
  return reason || offer.reason ? {...offer, reason: offer.reason ?? reason, units:0, maxUnits:0, payoutCents:0}
    : {...offer, ...(ask !== undefined ? {shopAskCentsPerGram:ask} : {}), maxUnits:Math.min(offer.maxUnits, capacity)};
}

export function previewKqShopNetwork(state: KqCommerceState, stock: KqCommerceStock, shops: KqProspectedShop[], ask: number, now?: number) {
  const base = quoteKqCommerce(state, stock, "cbd-shop", "advised", 0, now);
  const interested = base.reason ? [] : shops.filter(shop => !getKqShopRejection(state, stock, shop, ask));
  return {
    interested,
    maxUnits: Math.min(base.maxUnits, interested.reduce((sum, shop) => sum + (shop.remainingUnits ?? shop.capacityUnits), 0)),
  };
}
