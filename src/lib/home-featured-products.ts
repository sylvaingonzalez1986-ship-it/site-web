import type { Product } from "@/data/products";
import { dedupeProducts, getProductDedupKey } from "./product-dedup";
import { SMALL_BUD_MIX_ID } from "./product-discovery";
import { rotateProductsForDay } from "./product-rotation";
import { isProductInStock } from "./product-stock";

const FEATURED_SLOTS = 4;

export function getHomeFeaturedProducts(products: Product[], day: number): Product[] {
  const availableFlowers = products.filter(product =>
    product.category === "fleurs" && !product.isPack && isProductInStock(product),
  );
  const smallBud = availableFlowers.find(product => product.id === SMALL_BUD_MIX_ID);
  const pinnedKey = smallBud ? getProductDedupKey(smallBud) : null;
  const rotatingFlowers = dedupeProducts(availableFlowers.filter(product =>
    product.id !== SMALL_BUD_MIX_ID && getProductDedupKey(product) !== pinnedKey,
  ));

  // Advance by one so every flower reaches the first mobile row. Space the
  // picks evenly so the entire rotating selection changes when stock allows.
  const rotated = rotateProductsForDay(rotatingFlowers, day, "home:featured");
  const slots = Math.min(FEATURED_SLOTS - (smallBud ? 1 : 0), rotated.length);
  const dailyFlowers = Array.from({ length: slots }, (_, index) =>
    rotated[Math.floor(index * rotated.length / slots)],
  );

  return smallBud ? [smallBud, ...dailyFlowers] : dailyFlowers;
}
