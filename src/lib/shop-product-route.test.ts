import { describe, expect, it, vi } from "vitest";
import { defaultStore } from "@/data/default-store";
import type { Product } from "@/data/products";
import { DEFAULT_OWN_PRODUCER } from "./own-producer";
import { parseShopOrigin, shopProductHref, shopResultsHref, type ShopOrigin } from "./shop-origin";
import { productReturnContext } from "./shop-product-route";

vi.mock("@/lib/data-backend", () => ({ readPublicStoreByBackend: vi.fn() }));

const product: Product = {
  id: "fleur-b", name: "Fleur B", category: "fleurs", price: 2, image: "/fleur-b.jpg", description: "",
};
const producer = { ...DEFAULT_OWN_PRODUCER, id: "ferme-a", name: "Ferme A" };
const store = { ...defaultStore, products: [product], producers: [producer] };

describe("product return context", () => {
  it("keeps the home card reached before paging even when it has left the selection", () => {
    const origin: ShopOrigin = { surface: "home", selection: "featured", entry: "fleur-a" };
    const sibling = new URL(shopProductHref(`/boutique/fleurs-cbd/${product.id}`, origin), "https://shop.invalid");
    const context = productReturnContext(parseShopOrigin(sibling.searchParams), product, store);

    expect(context.origin).toEqual(origin);
    expect(shopResultsHref(context.origin!)).toBe("/#shop-card-home-fleur-a");
  });

  it("keeps a known producer in the global Market and rejects a missing producer", () => {
    const origin: ShopOrigin = { surface: "producer", selection: "all", producer: producer.id, entry: "fleur-a" };
    expect(productReturnContext(origin, product, store)).toEqual({ origin, originProducerName: producer.name });
    expect(productReturnContext({ ...origin, producer: "ferme-inconnue" }, product, store)).toEqual({ origin: null });
  });

  it("keeps the comparison origin when paging through flowers after a row disappears", () => {
    const origin: ShopOrigin = { surface: "comparison", selection: "by-price", entry: "fleur-a" };
    const sibling = new URL(shopProductHref(`/boutique/fleurs-cbd/${product.id}`, origin), "https://shop.invalid");
    const context = productReturnContext(parseShopOrigin(sibling.searchParams), product, store);
    expect(context.origin).toEqual(origin);
    expect(shopResultsHref(context.origin!)).toBe("/cbd-pas-cher#shop-card-comparison-fleur-a");
    expect(productReturnContext(origin, { ...product, category: "resines" }, store)).toEqual({ origin: null });
  });

  it("keeps the category fallback for direct arrivals and mismatched categories", () => {
    const origin: ShopOrigin = { surface: "category", selection: "products", categorySlug: "resines-cbd", entry: product.id };
    expect(productReturnContext(null, product, store)).toEqual({ origin: null });
    expect(productReturnContext(origin, product, store)).toEqual({ origin: null });
  });
});
