import type { Product } from "@/data/products";
import { dedupeProducts, getProductDedupKey } from "./product-dedup";
import { SMALL_BUD_MIX_ID } from "./product-discovery";
import { rotateProductsForDay } from "./product-rotation";
import { isProductInStock } from "./product-stock";

const ROTATING_SLOTS = 2;

export function getHomeFeaturedProducts(products: Product[], day: number): Product[] {
  const availableFlowers = products.filter(product =>
    product.category === "fleurs" && !product.isPack && isProductInStock(product),
  );
  const smallBud = availableFlowers.find(product => product.id === SMALL_BUD_MIX_ID);
  const pinnedKey = smallBud ? getProductDedupKey(smallBud) : null;
  const rotatingFlowers = dedupeProducts(availableFlowers.filter(product =>
    product.id !== SMALL_BUD_MIX_ID && getProductDedupKey(product) !== pinnedKey,
  ));

  // Advance by two when possible so both cards change at midnight in Paris.
  // With fewer than four candidates, change as much of the pair as stock allows.
  const dayOffset = day * (rotatingFlowers.length >= 2 * ROTATING_SLOTS ? ROTATING_SLOTS : 1);
  const dailyFlowers = rotateProductsForDay(rotatingFlowers, dayOffset, "home:featured")
    .slice(0, ROTATING_SLOTS);

  return smallBud ? [smallBud, ...dailyFlowers] : dailyFlowers;
}
