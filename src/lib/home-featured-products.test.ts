import { describe, expect, it } from "vitest";
import type { Product } from "@/data/products";
import { getHomeFeaturedProducts } from "./home-featured-products";
import { SMALL_BUD_MIX_ID } from "./product-discovery";
import { getProductRotationDay } from "./product-rotation";

const flower: Product = {
  id: "flower", name: "Fleur", category: "fleurs", price: 2,
  image: "/flower.jpg", description: "", trackStock: true, stockQuantity: 2,
};
const smallBud: Product = { ...flower, id: SMALL_BUD_MIX_ID, name: "Small Bud Mix", price: 1, weightGrams: 1 };
const day = 20_000;

function flowers(count: number): Product[] {
  return Array.from({ length: count }, (_, index) => ({
    ...flower,
    id: `flower-${index}`,
    name: `Fleur ${index}`,
    producerId: index % 2 ? "partner" : undefined,
  }));
}

describe("home featured products", () => {
  it("pins the actual Small Bud product first without altering its price, and rotates three other flowers", () => {
    const products = [...flowers(7), smallBud];
    const today = getHomeFeaturedProducts(products, day);
    const tomorrow = getHomeFeaturedProducts(products, day + 1);
    expect(today).toHaveLength(4);
    expect(today[0]).toBe(smallBud);
    expect(tomorrow[0]).toBe(smallBud);
    expect(today[0].price).toBe(1);
    expect(tomorrow.slice(1).every(product => !today.includes(product))).toBe(true);
    expect(getHomeFeaturedProducts([...products].reverse(), day)).toEqual(today);
  });

  it("changes the selection at midnight in Paris (not at UTC midnight)", () => {
    const products = [...flowers(6), smallBud];
    const rotation = (date: string) => getHomeFeaturedProducts(products, getProductRotationDay(new Date(date)));
    expect(rotation("2026-12-05T07:00:00Z")).toEqual(rotation("2026-12-05T22:59:59Z"));
    expect(rotation("2026-12-05T23:00:00Z")).not.toEqual(rotation("2026-12-05T22:59:59Z"));
  });

  it.each([3, 4, 5, 6, 7, 8, 9, 12])("gives all %i rotating flowers equal exposure in every slot", count => {
    const selection = flowers(count);
    const appearances = [new Set<Product>(), new Set<Product>(), new Set<Product>()];
    for (let offset = 0; offset < count; offset++) {
      const current = getHomeFeaturedProducts([smallBud, ...selection], day + offset);
      expect(current).toHaveLength(4);
      expect(new Set(current).size).toBe(4);
      expect(current[0]).toBe(smallBud);
      current.slice(1).forEach((product, slot) => appearances[slot].add(product));
    }
    for (const slot of appearances) expect(slot).toEqual(new Set(selection));
  });

  it("fills all four slots when Small Bud is sold out and rotates both mobile positions fairly", () => {
    const selection = flowers(8);
    const products = [...selection, { ...smallBud, stockQuantity: 0 }];
    const cycle = selection.map((_, offset) => getHomeFeaturedProducts(products, day + offset));
    for (const current of cycle) expect(current).toHaveLength(4);
    expect(cycle[1].every(product => !cycle[0].includes(product))).toBe(true);
    for (const slot of [0, 1]) {
      expect(new Set(cycle.map(current => current[slot]))).toEqual(new Set(selection));
    }
  });

  it("handles an empty catalogue and a single pinned product", () => {
    expect(getHomeFeaturedProducts([], day)).toEqual([]);
    expect(getHomeFeaturedProducts([smallBud], day)).toEqual([smallBud]);
  });

  it("does not display a sold-out featured product or use non-flowers and packs to fill gaps", () => {
    const products: Product[] = [
      { ...smallBud, stockQuantity: 0 },
      { ...flower, price: 1 },
      { ...flower, id: "pack", isPack: true },
      { ...flower, id: "resin", category: "resines" },
      { ...flower, id: "soldout", stockQuantity: 0 },
      { ...flower, id: "restocking", stockNotice: "restocking", stockQuantity: 0 },
      { ...flower, id: "disabled", variantOptions: [{ id: "5g", label: "5 g", price: 10, enabled: false, stockQuantity: 9 }] },
    ];
    expect(getHomeFeaturedProducts(products, day).map(p => p.id)).toEqual([flower.id]);
  });

  it("deduplicates the Small Bud card and daily cards without losing a purchasable variant", () => {
    const available = {
      ...flower,
      stockQuantity: 0,
      variantOptions: [{ id: "5g", label: "5 g", price: 10, stockQuantity: 2 }],
    };
    expect(getHomeFeaturedProducts([
      { ...smallBud, id: "duplicate-small" }, smallBud, available, { ...available, id: "duplicate-flower" },
    ], day)).toEqual([smallBud, available]);
  });

  it("changes as many cards as possible when only four other flowers are available", () => {
    const products = [smallBud, ...flowers(4)];
    const today = getHomeFeaturedProducts(products, day);
    const tomorrow = getHomeFeaturedProducts(products, day + 1);
    expect(tomorrow).toHaveLength(4);
    expect(tomorrow.slice(1).filter(product => !today.includes(product))).toHaveLength(1);
  });
});
