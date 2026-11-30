import { describe, expect, it } from "vitest";
import type { Product } from "@/data/products";
import { getShopCardPrice, sortShopProductsByPrice } from "./shop-price-sort";

function offer(id: string, price: number, overrides?: Partial<Product>): Product {
  return { id, price, name: id, category: "fleurs", image: "/flower.jpg", description: "", ...overrides };
}

describe("le prix affiché des offres du Marché", () => {
  it("utilise le prix courant du conditionnement, même en rupture", () => {
    const product = offer("fleur", 8, { originalPrice: 12, weightGrams: 4, trackStock: true, stockQuantity: 0 });
    expect(getShopCardPrice(product)).toBe(8);
  });

  it("retient le moins cher des formats achetables", () => {
    const product = offer("formats", 20, {
      originalPrice: 30,
      variantOptions: [
        { id: "disabled", label: "1 g", price: 1, enabled: false },
        { id: "sold", label: "2 g", price: 2, stockQuantity: 0 },
        { id: "large", label: "5 g", price: 12 },
        { id: "small", label: "3 g", price: 7 },
      ],
    });
    expect(getShopCardPrice(product)).toBe(7);
    expect(getShopCardPrice({ ...product, variantOptions: product.variantOptions?.slice(0, 2) })).toBeNull();
  });

  it("accepte un prix à zéro et écarte les montants invalides", () => {
    expect(getShopCardPrice(offer("gratuit", 0))).toBe(0);
    expect(getShopCardPrice(offer("invalide", NaN))).toBeNull();
    expect(getShopCardPrice(offer("infini", Infinity))).toBeNull();
    expect(getShopCardPrice(offer("negatif", -1))).toBeNull();
  });
});

describe("le tri du Marché par prix", () => {
  it("trie dans les deux sens et garde les égalités dans l’ordre initial, sans modifier la liste", () => {
    const products = [
      offer("aucun-prix", NaN),
      offer("cher", 12),
      offer("milieu", 7),
      offer("abordable", 2),
      offer("meme-prix", 7),
      offer("formats-en-rupture", 4, { variantOptions: [{ id: "sold", label: "1 g", price: 1, inStock: false }] }),
    ];
    const initialIds = products.map(product => product.id);
    expect(sortShopProductsByPrice(products, "prix-croissant").map(product => product.id))
      .toEqual(["abordable", "milieu", "meme-prix", "cher", "aucun-prix", "formats-en-rupture"]);
    expect(sortShopProductsByPrice(products, "prix-decroissant").map(product => product.id))
      .toEqual(["cher", "milieu", "meme-prix", "abordable", "aucun-prix", "formats-en-rupture"]);
    expect(products.map(product => product.id)).toEqual(initialIds);
    expect(sortShopProductsByPrice(products)).toBe(products);
  });
});
