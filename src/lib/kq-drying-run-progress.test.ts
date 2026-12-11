import { describe, expect, it } from "vitest";
import { getKqDryingRunProgress } from "./kq-drying-run-progress";

const start = Date.parse("2026-12-09T12:00:00Z");
const iso = (offset: number) => new Date(start + offset * 60_000).toISOString();
const lot = { harvestedAt: iso(0), dryingReadyAt: iso(110), spedUpAt: iso(-240),
  dryingMethod: { version: 1 as const, code: "rack-wet-trim" as const, preparationMinutes: 30, dryingMinutes: 300, aromaLoss: 6, reservedGrams: 250, activeWh: 300 },
  dryingAir: { version: 2 as const, cells: 1, stillCells: 1, spoilagePermille: 168, humidity: { start: 58, peak: 80, mid: 72, end: 57 } },
};
const at = (offset: number) => start + offset * 60_000;

describe("current drying progress from a saved lot and the server clock", () => {
  it("shows fresh trim first, then the early peak, the midpoint and readiness at the actual deadline", () => {
    expect(getKqDryingRunProgress(lot, at(9))).toEqual({ phase: "preparing", remaining: 101 * 60_000, percent: 0, humidity: undefined });
    expect(getKqDryingRunProgress(lot, at(10))).toMatchObject({ phase: "drying", percent: 0, humidity: 58 });
    expect(getKqDryingRunProgress(lot, at(25))).toMatchObject({ phase: "drying", percent: 15, humidity: 80 });
    expect(getKqDryingRunProgress(lot, at(65))).toMatchObject({ phase: "drying", percent: 55, humidity: 72 });
    expect(getKqDryingRunProgress(lot, at(110) - 1)).toMatchObject({ phase: "drying", percent: 99 });
    expect(getKqDryingRunProgress(lot, at(110))).toEqual({ phase: "ready", remaining: 0, percent: 100, humidity: undefined });
    expect(getKqDryingRunProgress(lot, at(1200))).toEqual(getKqDryingRunProgress(lot, at(110)));
  });
  it("does not invent a humidity reading for old lots or a clock when none is available", () => {
    const historical = { ...lot, dryingAir: undefined, spedUpAt: undefined, dryingReadyAt: iso(330) };
    expect(getKqDryingRunProgress(historical, at(29))?.phase).toBe("preparing");
    expect(getKqDryingRunProgress(historical, at(60))).toMatchObject({ phase: "drying", percent: 10, humidity: undefined });
    expect(getKqDryingRunProgress(lot, Number.NaN)).toBeNull();
    expect(getKqDryingRunProgress({ ...lot, dryingReadyAt: iso(1) }, at(1))).toBeNull();
  });
});
