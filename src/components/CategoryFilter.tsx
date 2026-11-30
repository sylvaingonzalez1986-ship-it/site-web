"use client";

import { categoryLabels, type ProductCategory } from "@/data/products";
import { cn } from "@/lib/utils";

type FilterValue = "all" | "promos" | ProductCategory;

type CategoryFilterProps = {
  selected: FilterValue;
  filters: FilterValue[];
  onChange: (value: FilterValue) => void;
};

export function CategoryFilter({ selected, filters, onChange }: CategoryFilterProps) {
  return (
    <div className="flex flex-wrap gap-2" data-tutorial="category-filter">
      {filters.map((filter) => {
        const label = filter === "all" ? "Toutes les catégories" : filter === "promos" ? "Promos" : categoryLabels[filter];

        return (
          <button
            data-ui-commerce="shop-filter"
            data-ui-shape="control"
            key={filter}
            type="button"
            aria-pressed={selected === filter}
            onClick={() => onChange(filter)}
            className={cn(
              "pill-cartoon min-h-[44px] px-4 py-2 text-sm uppercase tracking-wide transition",
              selected === filter
                ? "bg-[#d35400] text-white border-[#1a1a1a]"
                : "bg-[#f7f4ee] text-[#1a1a1a]",
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
