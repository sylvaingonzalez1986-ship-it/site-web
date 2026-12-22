"use client";

import { getShopPriceSort, type ShopPriceSort } from "@/lib/shop-origin";
import { changeShopUrl } from "@/lib/shop-panel-history";

export function ShopPriceSortControl({ value, inRegion = false, compactClassName }: { value?: ShopPriceSort; inRegion?: boolean; compactClassName?: string }) {
  return (
    <label className={compactClassName ?? "flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 font-bold text-ink"}>
      {compactClassName
        ? <span aria-hidden="true">Prix {value === "prix-croissant" ? "↑" : value ? "↓" : "↕"}</span>
        : "Trier par prix"}
      <select
        aria-label="Trier par prix"
        value={value ?? ""}
        className="min-h-11 max-w-full rounded-sm border border-ink bg-cream px-3 py-1 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
        onChange={event => changeShopUrl(
          { tri: getShopPriceSort(event.currentTarget.value) ?? null },
          inRegion ? "switch" : undefined,
        )}
      >
        <option value="">Ordre du Marché</option>
        <option value="prix-croissant">Du moins cher au plus cher</option>
        <option value="prix-decroissant">Du plus cher au moins cher</option>
      </select>
    </label>
  );
}
