import type { Product } from "@/data/products";
import { getSelectableVariantOptions, isProductInStock } from "./product-stock";
import type { ShopPriceSort } from "./shop-origin";

/** TTC amount shown for a unit or for the least expensive available format. */
export function getShopCardPrice(product: Product): number | null {
  if (product.variantOptions?.length) {
    const prices = getSelectableVariantOptions(product).map(option => option.price);
    return prices.length ? Math.min(...prices) : null;
  }
  return Number.isFinite(product.price) && product.price >= 0 ? product.price : null;
}

export function sortShopProductsByPrice(products: Product[], sort?: ShopPriceSort): Product[] {
  if (!sort) return products;

  const direction = sort === "prix-croissant" ? 1 : -1;
  return products
    .map(product => ({ product, inStock: isProductInStock(product), price: getShopCardPrice(product) }))
    .sort((left, right) => {
      if (left.inStock !== right.inStock) return left.inStock ? -1 : 1;
      if (left.price === right.price) return 0;
      if (left.price === null) return 1;
      if (right.price === null) return -1;
      return direction * (left.price - right.price);
    })
    .map(({ product }) => product);
}
