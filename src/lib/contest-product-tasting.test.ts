import { describe, expect, it } from "vitest";
import { getContestFlowerRankingHref, getProductTastingNotebookHref, isContestLotConfirmedSoldOut, selectContestProductTastingEntry } from "@/lib/contest-product-tasting";
import type { ContestEntrySummary } from "@/types/contest";

function entry(
  id: string,
  updatedAt: string,
  season: { isActive: boolean; isArchived: boolean },
): ContestEntrySummary {
  return { id, createdAt: updatedAt, updatedAt, season } as ContestEntrySummary;
}

describe("product tasting notebook links", () => {
  it.each(["regular", "concours"] as const)("opens the chosen %s flower in the editor with its season", track => {
    const href = getProductTastingNotebookHref({ id: "flower & lot", track, season: { code: "2026/été" } as ContestEntrySummary["season"] }, true);
    const url = new URL(href, "https://example.test");
    expect(url.pathname).toBe(`/arene/carnet/${track}`);
    expect(Object.fromEntries(url.searchParams)).toEqual({ entry: "flower & lot", season: "2026/été", edit: "notes" });
  });
});

describe("selectContestProductTastingEntry", () => {
  it("prefers the active non-archived season over a newer inactive lot", () => {
    const active = entry("active", "2026-01-01T00:00:00.000Z", { isActive: true, isArchived: false });
    const newer = entry("newer", "2026-07-01T00:00:00.000Z", { isActive: false, isArchived: false });

    expect(selectContestProductTastingEntry([newer, active])?.id).toBe("active");
  });

  it("uses the most recently created lot when no season is active", () => {
    const older = entry("older", "2025-01-01T00:00:00.000Z", { isActive: false, isArchived: true });
    const newer = entry("newer", "2026-01-01T00:00:00.000Z", { isActive: false, isArchived: false });

    expect(selectContestProductTastingEntry([older, newer])?.id).toBe("newer");
  });

  it("does not promote an older season after editing its image or description", () => {
    const older = entry("older", "2025-01-01T00:00:00Z", { isActive: false, isArchived: true });
    const newer = entry("newer", "2026-01-01T00:00:00Z", { isActive: false, isArchived: false });
    older.updatedAt = "2027-01-01T00:00:00Z";
    older.season!.year = 2025;
    newer.season!.year = 2026;
    expect(selectContestProductTastingEntry([older, newer])?.id).toBe("newer");
  });

  it("prefers the newer season even if its entry was imported before an archive", () => {
    const older = entry("older", "2026-09-01T00:00:00Z", { isActive: false, isArchived: true });
    const newer = entry("newer", "2026-01-01T00:00:00Z", { isActive: false, isArchived: true });
    older.season!.year = 2025;
    newer.season!.year = 2026;
    expect(selectContestProductTastingEntry([older, newer])?.id).toBe("newer");
  });

  it("excludes the unverified Sour RNA association without hiding another entry", () => {
    const season = { isActive: true, isArchived: false };
    const wrong = entry("contest-entry-regular-001-product-1773870065552", "2026-12-01T00:00:00Z", season);
    wrong.productId = "product-1773870065552";
    const reviewed = entry("documented-lot", "2026-09-01T00:00:00Z", season);
    reviewed.productId = wrong.productId;

    expect(selectContestProductTastingEntry([wrong])).toBeNull();
    expect(selectContestProductTastingEntry([wrong, reviewed])).toBe(reviewed);
    const otherProduct = { ...reviewed, productId: "another-product" };
    expect(selectContestProductTastingEntry([otherProduct])).toBe(otherProduct);
  });

  it("returns null when the product has no published tasting lot", () => {
    expect(selectContestProductTastingEntry([])).toBeNull();
  });
});

it("keeps culture, track and season when returning to the flower rankings", () => {
  const href = getContestFlowerRankingHref({ category: "greenhouse", track: "concours", season: { code: "2026/été" } as ContestEntrySummary["season"] });
  const url = new URL(href, "https://shop.test");
  expect(url.pathname).toBe("/arene/carnet/classement");
  expect(Object.fromEntries(url.searchParams)).toEqual({ category: "greenhouse", track: "concours", season: "2026/été" });
});

it("only declares a lot exhausted when zero is authoritative", () => {
  expect(isContestLotConfirmedSoldOut(true, 0, [])).toBe(true);
  expect(isContestLotConfirmedSoldOut(true, 0, null)).toBe(true);
  expect(isContestLotConfirmedSoldOut(false, 0, [])).toBe(false);
  expect(isContestLotConfirmedSoldOut(true, 0, [{ stockQuantity: 2 }])).toBe(false);
  expect(isContestLotConfirmedSoldOut(true, null, [])).toBe(false);
});
