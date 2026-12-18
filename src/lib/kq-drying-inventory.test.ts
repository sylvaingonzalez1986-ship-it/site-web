import { describe, expect, it } from "vitest";
import { formatKqDryingGrams, getKqDryingInventory, uniqueKqActiveDryingLots } from "./kq-drying-inventory";

describe("quantités du Séchoir", () => {
  it("keeps ready lots on supports and deduplicates a stale in-progress copy", () => {
    const view = getKqDryingInventory([
      { id: "x", phase: "drying", reservedDryGrams: 250 },
      { id: "x", phase: "ready" },
      { id: "y", phase: "drying", reservedDryGrams: 150 },
    ], true, 600, { bulkUnits: 6045, packedUnits: 170 });
    expect(view).toMatchObject({ drying: { count: 1 }, ready: { count: 1 }, partial: false,
      occupiedDryGrams: 400, freeDryGrams: 200, stockGrams: 621.5 });
  });

  it("never substitutes a known subtotal or confirmed dry for missing occupancy", () => {
    expect(getKqDryingInventory([
      { id: "a", phase: "drying", reservedDryGrams: 250 },
      { id: "b", phase: "ready" },
    ], true, 600)).toMatchObject({ partial: true, occupiedDryGrams: 250,
      freeDryGrams: undefined, stockGrams: undefined });
    expect(getKqDryingInventory([], false, 600)).toMatchObject({ partial: true, occupiedDryGrams: undefined,
      freeDryGrams: undefined });
  });

  it("uses the campaign leader and retains unrelated runs of the same variety", () => {
    const runs = [
      {runId:"b", leaderRunId:"a", variety:"same"}, {runId:"a", leaderRunId:"a", variety:"same"},
      {runId:"c", variety:"same"}, {runId:"d", variety:"same"},
    ];
    expect(uniqueKqActiveDryingLots(runs, []).map(row=>row.runId)).toEqual(["a","c","d"]);
    expect(uniqueKqActiveDryingLots(runs, ["a", "c"]).map(row=>row.runId)).toEqual(["d"]);
    expect(getKqDryingInventory([], true, 600, {bulkUnits:580,packedUnits:0}).stockGrams).toBe(58);
  });

  it("distinguishes known zero from a missing mass", () => {
    expect(getKqDryingInventory([], true, 600, { bulkUnits: 0, packedUnits: 0 })).toMatchObject({
      partial: false, occupiedDryGrams: 0, freeDryGrams: 600, stockGrams: 0 });
    expect(formatKqDryingGrams(undefined, "Non enregistré")).toBe("Non enregistré");
    expect(formatKqDryingGrams(0)).toMatch(/^0\s*g$/);
  });
});
