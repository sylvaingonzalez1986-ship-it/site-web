import type { Product } from "@/data/products";
import type { Producer } from "@/types/store";
import { dedupeProducts } from "./product-dedup";
import { isProductInStock } from "./product-stock";

/** Stored in the existing boutique JSON content, separately from the "Nouveauté" badge. */
export type MarketShelfConfig = {
  enabled: boolean;
  mode: "weekly" | "manual";
  /** Empty in weekly mode = all eligible flowers. In manual mode = none. */
  productIds: string[];
  producerId: string | null;
};
export const DEFAULT_MARKET_SHELF: MarketShelfConfig = { enabled: true, mode: "weekly", productIds: [], producerId: null };
export const MARKET_SHELF_SLOTS = 4;
const ID = /^[\w-]{1,160}$/;
export function normalizeMarketShelf(value: unknown): MarketShelfConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...DEFAULT_MARKET_SHELF, productIds: [] };
  const entry = value as Record<string, unknown>;
  return {
    enabled: entry.enabled !== false,
    mode: entry.mode === "manual" ? "manual" : "weekly",
    productIds: Array.isArray(entry.productIds) ? [...new Set(entry.productIds.filter((id): id is string => typeof id === "string" && ID.test(id)))].slice(0, 400) : [],
    producerId: typeof entry.producerId === "string" && ID.test(entry.producerId) ? entry.producerId : null,
  };
}
export function isMarketShelfCandidate(product: Product): boolean {
  return product.category === "fleurs" && !product.isPack && !product.withdrawnFromSale && product.source !== "printful" && !product.id.startsWith("printful-") && product.stockNotice !== "sold_out" && product.stockNotice !== "restocking";
}
/** 1970-01-05 (civil day 4) was a Monday; use server Paris civil day. */
export function marketShelfWeek(day: number): number { return Math.floor((day - 4) / 7); }
export function getMarketShelfProducts(products: readonly Product[], value: unknown, day: number): Product[] {
  const config = normalizeMarketShelf(value);
  if (!config.enabled) return [];
  const eligible = dedupeProducts([...products]).filter(p => isMarketShelfCandidate(p) && isProductInStock(p));
  const map = new Map(eligible.map(p => [p.id, p]));
  const pool = config.productIds.length > 0 || config.mode === "manual"
    ? config.productIds.flatMap(id => map.get(id) ? [map.get(id)!] : [])
    : [...eligible].sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const unique = dedupeProducts(pool);
  if (config.mode === "manual" || unique.length <= 1) return unique.slice(0, MARKET_SHELF_SLOTS);
  // A full shelf changes when the pool has ample stock. Smaller pools rotate the lead.
  const step = unique.length <= MARKET_SHELF_SLOTS ? 1 : MARKET_SHELF_SLOTS;
  const offset = ((marketShelfWeek(day) * step % unique.length) + unique.length) % unique.length;
  return [...unique.slice(offset), ...unique.slice(0, offset)].slice(0, MARKET_SHELF_SLOTS);
}
/** Only feature a producer with at least one currently available real catalogue item. */
export function getMarketShelfProducer(configValue: unknown, products: readonly Product[], selected: readonly Product[], producers: readonly Producer[], ownProducer: Producer): Producer | null {
  const config = normalizeMarketShelf(configValue);
  if (!config.enabled) return null;
  const available = products.filter(p=>isMarketShelfCandidate(p)&&isProductInStock(p));
  const producerOf = (p: Product) => p.producerId || "";
  const farms = [ownProducer, ...producers.filter(p=>p.id!==ownProducer.id)];
  const allowed = new Set(available.map(producerOf));
  const manual = config.producerId && farms.find(p=>p.id===config.producerId && allowed.has(p.id));
  if (manual) return manual;
  for (const product of selected) {
    const farm=farms.find(p=>p.id===producerOf(product) && allowed.has(p.id));
    if(farm)return farm;
  }
  return null;
}
