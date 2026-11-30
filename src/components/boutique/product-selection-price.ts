import type { Product } from "@/data/products";
import { formatPrice } from "@/lib/utils";

type SelectionVariant = NonNullable<Product["variantOptions"]>[number];

export function describeProductSelection(
  product: Product,
  quantity: number,
  variant?: SelectionVariant,
) {
  const price = variant?.price ?? product.price;
  const weight = product.weightGrams;
  const hasUnitWeight = !variant && !product.isPack && (product.category === "fleurs" || product.category === "resines")
    && typeof weight === "number" && Number.isFinite(weight) && weight > 0;
  const format = variant?.label.trim() || (hasUnitWeight && weight !== 1
    ? `${weight.toLocaleString("fr-FR")} g`
    : null);
  const unitPrice = formatPrice(price);
  const amount = Number((price * quantity).toFixed(2));

  if (hasUnitWeight && weight === 1) {
    return { amount, calculation: `${quantity} g × ${unitPrice}/g` };
  }
  if (format) {
    return { amount, calculation: `${quantity} × ${format} à ${unitPrice} le format` };
  }
  const unit = product.isPack
    ? (quantity === 1 ? "pack" : "packs")
    : (quantity === 1 ? "unité" : "unités");
  return { amount, calculation: `${quantity} ${unit} × ${unitPrice}` };
}
