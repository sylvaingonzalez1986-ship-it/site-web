"use client";

import type { Product, ProductStockNotice } from "@/data/products";

const choices = [
  ["sold_out", "Rupture"],
  ["restocking", "Réapprovisionnement"],
] as const;

export function ProductStockNoticeField({ product, onChange }: {
  product: Pick<Product, "category" | "isPack" | "stockNotice">;
  onChange: (value: ProductStockNotice) => void;
}) {
  if (product.category !== "fleurs" || product.isPack) return null;

  return (
    <fieldset className="mt-3 rounded border border-current p-3 text-sm text-charcoal">
      <legend className="px-1 font-semibold">Statut de la fleur</legend>
      <div className="flex flex-wrap gap-x-4">
        {choices.map(([value, label]) => (
          <label key={value} className="inline-flex min-h-11 items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={product.stockNotice === value}
              onChange={(event) => onChange(event.target.checked ? value : "auto")}
            />
            {label}
          </label>
        ))}
      </div>
      <p className="text-xs">Affiché si aucun format n’est disponible. Sans case cochée, le statut suit le stock.</p>
    </fieldset>
  );
}
