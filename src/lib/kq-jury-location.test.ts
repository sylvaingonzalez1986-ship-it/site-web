import { describe, expect, it } from "vitest";
import { normalizeKqJuryLocation } from "./kq-jury-location";
describe("single jury location", () => {
  it.each(["?view=arena", "?view=hub&room=arena"])("redirects %s to the jury filter", (input) => {
    const p = new URLSearchParams(normalizeKqJuryLocation(input));
    expect(p.get("view")).toBe("harvests"); expect(p.get("filter")).toBe("jury"); expect(p.has("room")).toBe(false);
  });
  it("preserves the exact lot, drops the obsolete return and does not open a duel", () => {
    const p = new URLSearchParams(normalizeKqJuryLocation("?view=arena&flower=lot-2&from=workshop&fromSection=storage&fromFlower=lot-2&duel=old"));
    expect(Object.fromEntries(p)).toEqual({view:"harvests", flower:"lot-2", section:"storage"});
  });
  it.each(["?view=competition&section=duels","?view=harvests&section=storage&flower=a","?view=game&zone=a"])("leaves independent routes unchanged: %s", (input)=>expect(normalizeKqJuryLocation(input)).toBe(input));
});
