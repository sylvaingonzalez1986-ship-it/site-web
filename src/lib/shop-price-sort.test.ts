import { describe, expect, it } from "vitest";
import type { Product } from "@/data/products";
import { DEFAULT_OWN_PRODUCER } from "./own-producer";
import { buildRegionCatalogue } from "./region-catalogue";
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
  it("place les ruptures en dernier dans les deux sens en tenant compte des formats", () => {
    const products = [
      offer("épuisé", 1, { trackStock: true, stockQuantity: 0 }),
      offer("format-disponible", 20, {
        variantOptions: [
          { id: "sold", label: "1 g", price: 1, stockQuantity: 0 },
          { id: "large", label: "5 g", price: 10, stockQuantity: 1 },
        ],
      }),
      offer("désactivé", 15, { variantOptions: [{ id: "off", label: "1 g", price: 1, enabled: false }] }),
      offer("simple", 5, { trackStock: false, stockQuantity: 0 }),
      offer("réassort", 30, { trackStock: true, stockQuantity: 0, stockNotice: "restocking" }),
    ];
    expect(sortShopProductsByPrice(products, "prix-croissant").map(product => product.id))
      .toEqual(["simple", "format-disponible", "épuisé", "réassort", "désactivé"]);
    expect(sortShopProductsByPrice(products, "prix-decroissant").map(product => product.id))
      .toEqual(["format-disponible", "simple", "réassort", "épuisé", "désactivé"]);
  });

  it.each(["prix-croissant", "prix-decroissant"] as const)("garde les ruptures après le stock par région et par producteur en %s", sort => {
    const partner = { ...DEFAULT_OWN_PRODUCER, id: "partenaire" };
    const sold = { trackStock: true, stockQuantity: 0 };
    const partners = [
      offer("rupture-partenaire", 1, { ...sold, producerId: partner.id }),
      offer("partenaire", 8, { producerId: partner.id }),
    ];
    const own = [offer("rupture-maison", 15, sold), offer("maison", 6)];
    const region = buildRegionCatalogue("Bretagne", [partner], partners, DEFAULT_OWN_PRODUCER, own, 20_000, sort);
    expect(region.selectedProducts.map(product => product.id)).toEqual(sort === "prix-croissant"
      ? ["maison", "partenaire", "rupture-partenaire", "rupture-maison"]
      : ["partenaire", "maison", "rupture-maison", "rupture-partenaire"]);
    expect(region.selectedProductsByProducerId.get(partner.id)).toEqual([partners[1], partners[0]]);
    expect(region.selectedProductsByProducerId.get(DEFAULT_OWN_PRODUCER.id)).toEqual([own[1], own[0]]);
  });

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
