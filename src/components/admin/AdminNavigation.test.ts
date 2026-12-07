import { describe, expect, it } from "vitest";
import { ADMIN_TABS } from "@/lib/admin-view";
import { getAdminNavigationGroups } from "./AdminNavigation";

describe("administration navigation", () => {
  it("keeps all previous destinations and gives the game a separate entry", () => {
    const groups = getAdminNavigationGroups(true);
    const entries = groups.flatMap((group) => group.items.map((item) => item.id));
    expect(new Set(entries).size).toBe(entries.length);
    expect(entries.slice().sort()).toEqual([...ADMIN_TABS].sort());
    expect(groups.find((group) => group.label === "Jeu")?.items.map(({ id }) => id)).toEqual(["jeu"]);
    expect(groups.find((group) => group.label === "Outils")?.items.map(({ id }) => id))
      .toEqual(["printful", "newsletter", "parrainage"]);
  });

  it("keeps the existing feature flag on both surfaces without empty groups", () => {
    const groups = getAdminNavigationGroups(false);
    expect(groups.every((group) => group.items.length > 0)).toBe(true);
    expect(groups.flatMap((group) => group.items.map(({ id }) => id))).not.toContain("concours");
    expect(groups.flatMap((group) => group.items.map(({ id }) => id))).not.toContain("jeu");
  });
});
