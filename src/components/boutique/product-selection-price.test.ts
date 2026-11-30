import { describe, expect, it } from "vitest";
import type { Product } from "@/data/products";
import { addCartItem } from "@/lib/cart-mutations";
import { formatPrice } from "@/lib/utils";
import { describeProductSelection } from "./product-selection-price";

const flower: Product = {
  id: "flower",
  name: "Fleur",
  category: "fleurs",
  price: 1,
  image: "/product_flower.jpg",
  description: "",
  weightGrams: 1,
};

describe("le sous-total de la sélection", () => {
  it.each([1, 2])("compte %i g au prix du gramme", quantity => {
    expect(describeProductSelection(flower, quantity)).toEqual({
      amount: quantity,
      calculation: `${quantity} g × ${formatPrice(1)}/g`,
    });
  });

  it("compte les conditionnements au prix de chacun, avec la promotion", () => {
    const bag = { ...flower, price: 4.9, originalPrice: 6, weightGrams: 3 };
    expect(describeProductSelection(bag, 2)).toEqual({
      amount: 9.8,
      calculation: `2 × 3 g à ${formatPrice(4.9)} le format`,
    });
  });

  it("emploie la pièce, le pack ou l’unité quand le poids est inconnu", () => {
    const accessory: Product = { ...flower, category: "accessoires", price: 3 };
    expect(describeProductSelection(accessory, 2).calculation).toBe(`2 unités × ${formatPrice(3)}`);
    expect(describeProductSelection({ ...flower, weightGrams: undefined }, 1).calculation)
      .toBe(`1 unité × ${formatPrice(1)}`);
    expect(describeProductSelection({ ...flower, isPack: true }, 2).calculation)
      .toBe(`2 packs × ${formatPrice(1)}`);
  });

  it("utilise le prix du format choisi comme le panier, même sans poids", () => {
    const variants = [
      { id: "3g", label: "3 g", price: 6, stockQuantity: 0 },
      { id: "box", label: "Boîte découverte", price: 7.5, stockQuantity: 4 },
    ];
    const product = { ...flower, variantOptions: variants };
    const { amount, calculation } = describeProductSelection(product, 2, variants[1]);
    const cart = addCartItem([], product, "box", 2);

    expect(cart.result).toEqual({ ok: true });
    expect(amount).toBe(cart.items[0].price * cart.items[0].quantity);
    expect(calculation).toBe(`2 × Boîte découverte à ${formatPrice(7.5)} le format`);
    expect(addCartItem([], product, "3g", 2).result.ok).toBe(false);
  });
});
