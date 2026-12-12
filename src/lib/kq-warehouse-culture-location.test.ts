import { describe, expect, it } from "vitest";
import { normalizeKqWarehouseCultureLocation as normalize } from "./kq-warehouse-culture-location";

describe("warehouse culture location", () => {
  it.each(["?view=game", "?view=game&section=active"])("maps a former directory to the warehouse plan", input => {
    expect(normalize(input)).toBe("?view=workshop");
  });
  it("preserves explicit zone and run, guide intent and contextual return without another page", () => {
    const next = normalize("?world=3d&view=game&zone=zone-2&run=run-1&focus=care&from=missions&guide=1");
    expect(Object.fromEntries(new URLSearchParams(next))).toEqual({
      world: "3d", view: "workshop", zone: "zone-2", run: "run-1", focus: "care", from: "missions", guide: "1", culture: "1",
    });
    expect(normalize(next)).toBe(next);
  });
  it("preserves preparation and leaves all other sections alone", () => {
    expect(normalize("?view=game&section=prepare&campaign=1")).toBe("?view=workshop&section=prepare&campaign=1&culture=1");
    for (const search of ["?view=workshop&section=drying", "?view=arena&zone=old", ""]) expect(normalize(search)).toBe(search);
  });
});
