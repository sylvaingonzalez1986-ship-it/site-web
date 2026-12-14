import type { KqBedMixQuote, KqMediumSnapshot } from "./kq-medium-recipes";

type SeedKit = NonNullable<KqMediumSnapshot["rules"]["seedKit"]>;
const valid = (value: number | null): value is number =>
  value !== null && Number.isSafeInteger(value) && value >= 0;

// Preview only. A kit also contains ingredients sold separately. Count all
// of them before rounding shortages up to whole packs (mL or g as quoted).
// The second transaction always requires a fresh server quote.
export function estimateBedWithKits(rows: KqBedMixQuote["rows"], kit?: SeedKit) {
  if (!kit || !valid(kit.priceCents)) return null;
  let quantity = 0;
  for (const row of rows) {
    if (!valid(row.required) || !valid(row.onHand)) return null;
    if (row.packSize !== null || row.onHand >= row.required) continue;
    const size = kit.contents[row.code];
    if (!valid(size) || size === 0) return null;
    quantity = Math.max(quantity, Math.ceil((row.required - row.onHand) / size));
  }
  if (!quantity || quantity > 5000) return null;

  const kitCents = quantity * kit.priceCents;
  let fillCents = 0;
  const packs: Record<string, number> = {};
  for (const row of rows) {
    const included = kit.contents[row.code] ?? 0;
    if (!valid(included)) return null;
    const shortage = row.required - row.onHand - quantity * included;
    if (shortage <= 0) continue;
    if (!valid(row.packSize) || !row.packSize || !valid(row.packCents)) return null;
    packs[row.code] = Math.ceil(shortage / row.packSize);
    fillCents += packs[row.code] * row.packCents;
  }
  const totalCents = kitCents + fillCents;
  return valid(totalCents) ? { quantity, kitCents, fillCents, totalCents, packs } : null;
}
