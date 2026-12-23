import { describe, expect, it } from "vitest";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { albumStoryMentions, albumStoryNeighbors } from "./albumStories";

describe("Album stories", () => {
  it("only links to stories in the current collection, including uncollected entries", () => {
    const slots = KQ_BUDDIES.map(card => ({ ...card, isOwned: false }));
    const names = (code: string) => albumStoryMentions(code, slots).map(entry => entry.name);
    expect(names("HH2026-020")).toEqual(["Dinamed CBD", "Dancehall"]);
    expect(names("HH2026-032")).not.toContain("Lemon Haze CBD");
    expect(names("HH2026-001")).toEqual([]);
    expect(names("unknown")).toEqual([]);
    expect(albumStoryMentions("HH2026-020", slots.filter(card => card.name !== "Dancehall"))).toHaveLength(1);
    expect(albumStoryMentions("HH2026-005", slots.map(card => ({ ...card, name: card.name.replace("’", "'") })))
      .some(card => card.code === "HH2026-012")).toBe(true);
  });

  it("wraps within the filtered results and skips cards without a story", () => {
    const [a, b, c] = KQ_BUDDIES;
    const sequence = [b, { ...c, code: "other" }, c, a];
    expect(albumStoryNeighbors(b.code, sequence)).toEqual({ previous: a, next: c });
    expect(albumStoryNeighbors(a.code, sequence)).toEqual({ previous: c, next: b });
    expect(albumStoryNeighbors(c.code, [c])).toBeNull();
    expect(albumStoryNeighbors(a.code, [b, c])).toBeNull();
  });
});
