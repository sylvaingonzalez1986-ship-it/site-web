import type { ContestEntrySummary } from "@/types/contest";

export function getProductTastingNotebookHref(
  entry: Pick<ContestEntrySummary, "id" | "track" | "season">,
  editNotes = false,
): string {
  const params = new URLSearchParams({ entry: entry.id });
  if (entry.season?.code) params.set("season", entry.season.code);
  if (editNotes) params.set("edit", "notes");
  return `/arene/carnet/${entry.track}?${params.toString()}`;
}

export function getContestFlowerRankingHref(entry: Pick<ContestEntrySummary, "category" | "track" | "season">): string {
  const params = new URLSearchParams({ category: entry.category, track: entry.track });
  if (entry.season?.code) params.set("season", entry.season.code);
  return `/arene/carnet/classement?${params.toString()}`;
}

/** Only declare an exhausted lot when a tracked, variant-free product has a known zero balance. */
export function isContestLotConfirmedSoldOut(trackStock: unknown, quantity: unknown, variants: unknown): boolean {
  return trackStock === true && quantity === 0 && (variants === null || (Array.isArray(variants) && variants.length === 0));
}

function timestamp(value: string | undefined): number {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

const SOUR_RNA_PRODUCT_ID = "product-1773870065552";
const UNVERIFIED_SOUR_RNA_ENTRY_ID = "contest-entry-regular-001-product-1773870065552";

function isVerifiedStorefrontTastingAssociation(entry: ContestEntrySummary): boolean {
  // The public entry names Platinium Panther 2026, not Sour RNA.
  // Suppress this specific association in the storefront, not the historical Carnet.
  return !(entry.productId === SOUR_RNA_PRODUCT_ID && entry.id === UNVERIFIED_SOUR_RNA_ENTRY_ID);
}

export function selectContestProductTastingEntry(
  entries: ContestEntrySummary[],
): ContestEntrySummary | null {
  return entries.filter(isVerifiedStorefrontTastingAssociation).sort((left, right) => {
    const leftActive = left.season?.isActive && !left.season.isArchived ? 1 : 0;
    const rightActive = right.season?.isActive && !right.season.isArchived ? 1 : 0;
    if (leftActive !== rightActive) {
      return rightActive - leftActive;
    }
    // Editorial changes to an archive must not make it the current tasting lot.
    return (right.season?.year ?? 0) - (left.season?.year ?? 0)
      || timestamp(right.season?.harvestEnd ?? right.season?.harvestStart) - timestamp(left.season?.harvestEnd ?? left.season?.harvestStart)
      || timestamp(right.season?.createdAt) - timestamp(left.season?.createdAt)
      || timestamp(right.createdAt) - timestamp(left.createdAt)
      || left.id.localeCompare(right.id);
  })[0] ?? null;
}
