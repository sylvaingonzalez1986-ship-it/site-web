import { quoteKqCommerce, type KqCommerceState, type KqCommerceStock } from "./kanab-quest-commerce";
import { KQ_SHOP_CATALOG } from "./kanab-quest-shop-catalog";

const profiles = [
  ["Commerce de quartier", 250, 6.5],
  ["Boutique à fort débit", 800, 7.5],
  ["Boutique spécialisée", 400, 8],
  ["Boutique indépendante", 600, 7],
] as const;
export type KqProspectedShop = { id: string; name: string; city: string; profile: string; capacityUnits: number; minimumQuality: number; served: boolean };

export function getKqProspectedShopName(id: string | null | undefined) {
  if (!id || !/^[a-z-]+:(?:[1-9]|10)$/.test(id)) return undefined;
  const [cityId, ordinal] = id.split(":");
  return KQ_SHOP_CATALOG.find(row => row.id === cityId)?.names[Number(ordinal) - 1];
}

export function getKqProspectedShops(prospecting: Record<string, unknown>, used: string[]): KqProspectedShop[] {
  return KQ_SHOP_CATALOG.flatMap(city => {
    const n = prospecting[city.id];
    if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1) return [];
    return Array.from({ length: Math.min(n, city.names.length) }, (_, index) => {
      const [profile, capacityUnits, minimumQuality] = profiles[index % profiles.length];
      const id = `${city.id}:${index + 1}`;
      return { id, name: city.names[index], city: city.city, profile, capacityUnits, minimumQuality, served: used.includes(id) };
    });
  });
}

export function quoteKqProspectedShop(state: KqCommerceState, stock: KqCommerceStock, shop: KqProspectedShop, units?: number, now?: number) {
  const offer = quoteKqCommerce(state, stock, "cbd-shop", "advised", Math.min(units ?? shop.capacityUnits, shop.capacityUnits), now);
  const reason = offer.reason ?? (shop.served ? "Cette boutique a déjà été livrée sur ce cycle."
    : stock.route !== "raw" ? "Cette boutique reprend uniquement des fleurs entières."
      : stock.juryScore < shop.minimumQuality ? `Il faut une note du jury d’au moins ${shop.minimumQuality.toLocaleString("fr-FR")}/10 pour cette boutique.` : null);
  return reason ? {...offer, reason, units:0, maxUnits:0, payoutCents:0}
    : {...offer, maxUnits:Math.min(offer.maxUnits, shop.capacityUnits)};
}
