import { describe, expect, it } from "vitest";
import { getJournalHeadline, getJournalLabel } from "./blog-categories";

describe("Journal cards", () => {
  const post = {
    title: "LES HYPOTHÈSES DU CHAMP — ÉPISODE 1",
    category: "chronique" as const,
    excerpt: "LA PLANTE ÉTAIT BONNE. LE PAYSAN ÉTAIT DE TROP.\n\nFiction dystopique.",
  };
  it("keeps the fiction and episode labels when separating the headline from its teaser", () => {
    expect(getJournalLabel(post)).toBe("Fiction · Ép. 1");
    expect(getJournalHeadline(post)).toEqual({
      title: "LES HYPOTHÈSES DU CHAMP",
      intro: "La plante était bonne. Le paysan était de trop.",
    });
  });
  it("does not label other serials as fiction", () => {
    expect(getJournalLabel({ ...post, title: "Saison — Épisode 12", excerpt: "Chronique de saison." })).toBe("Chronique · Ép. 12");
  });
  it("keeps the editorial spelling on standalone guides", () => {
    const guide = { category: "guide" as const, title: "Chanvre — CBD", excerpt: "CBD et CBG" };
    expect(getJournalLabel(guide)).toBe("Guide");
    expect(getJournalHeadline(guide)).toEqual({ title: guide.title, intro: guide.excerpt });
  });
});
