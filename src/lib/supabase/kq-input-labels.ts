import type { KqMediumSnapshot } from "@/lib/kq-medium-recipes";

// Older catalogues and purchase receipts still include the supplier in the label.
// Only format product names for display. Codes and player-chosen names stay intact.
export function kqInputLabel(label: string) {
  return label.replace(/(?:^Terralba\b\s*|\s+Terralba\b)/gi, "");
}

export function withKqInputLabel<T extends { name: string }>(item: T) {
  return { ...item, name: kqInputLabel(item.name) };
}

function catalogue<T extends { name: string }>(items: Record<string, T>) {
  return Object.fromEntries(Object.entries(items).map(([code, item]) => [code, withKqInputLabel(item)]));
}

export function withKqMediumLabels(snapshot: KqMediumSnapshot): KqMediumSnapshot {
  const { rules, lots, olla } = snapshot;
  return {
    ...snapshot,
    rules: rules && {
      ...rules,
      ingredients: catalogue(rules.ingredients),
      recipes: catalogue(rules.recipes),
      seedKit: rules.seedKit && withKqInputLabel(rules.seedKit),
    },
    lots: lots?.map(withKqInputLabel),
    olla: olla && { ...olla, models: catalogue(olla.models) },
  };
}
