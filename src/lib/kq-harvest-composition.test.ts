import { describe, expect, it } from "vitest";
import { getKqCannabinoidReport } from "./kanab-quest-care";
import { getKqHarvestComposition, type KqHarvestCompositionInput } from "./kq-harvest-composition";

const cannabinoid = {
  basis: "dry-matter",
  rates: { cbd: 1, cbda: 10 },
  totals: { cbd: 9.77 },
} as const;
const dry = { freshGrams: 500, dryGrams: 100, marketableDryGrams: 90 };
const cbd = (result: ReturnType<typeof getKqHarvestComposition>) => result.cannabinoids!.families.find(family => family.code === "cbd")!;

describe("Kanab Quest · reporting composition, not a new cultivation engine", () => {
  it("uses the documented dry harvest rather than the fresh or sale mass, with separate forms", () => {
    const result = getKqHarvestComposition({ status: "final", yield: dry, cannabinoids: cannabinoid });
    expect(result.yield).toMatchObject(dry);
    expect(cbd(result)).toMatchObject({
      neutral: { percent: 1, mgPerDryGram: 10, harvestMg: 1000 },
      acid: { percent: 10, mgPerDryGram: 100, harvestMg: 10000 },
      neutralEquivalent: { percent: 9.77, mgPerDryGram: 97.7, harvestMg: 9770 },
    });
  });
  it("represents dilution: concentration may fall while the harvest amount rises", () => {
    const result = (dryGrams: number, pct: number) => cbd(getKqHarvestComposition({
      status: "estimate", yield: { dryGrams }, cannabinoids: { ...cannabinoid, totals: { cbd: pct } },
    })).neutralEquivalent;
    expect(result(60, 10)).toMatchObject({ mgPerDryGram: 100, harvestMg: 6000 });
    expect(result(100, 8)).toMatchObject({ mgPerDryGram: 80, harvestMg: 8000 });
  });
  it("does not promote current historic simulated reports to a documented dry basis", () => {
    const report = getKqCannabinoidReport({ varietyCode: "HH2026-001" });
    const result = getKqHarvestComposition({ status: "final", yield: dry, cannabinoids: { basis: "unspecified", ...report } });
    expect(cbd(result).neutralEquivalent).toEqual({ percent: report.totals.cbd, mgPerDryGram: null, harvestMg: null });
    expect(getKqHarvestComposition({ status: "final", cannabinoids: cannabinoid }).cannabinoids!.families[0].neutral.harvestMg).toBeNull();
  });
  it("preserves known zero and does not invent missing portions, percentages or dry mass", () => {
    const result = getKqHarvestComposition({
      status: "final", yield: { dryGrams: 0 },
      cannabinoids: { ...cannabinoid, totals: { cbd: 0 } },
    });
    expect(result.yield).toMatchObject({ dryGrams: 0, freshGrams: null, marketableDryGrams: null });
    expect(cbd(result).neutralEquivalent.harvestMg).toBe(0);
    expect(result.cannabinoids!.families.find(family => family.code === "cbg")!.acid.percent).toBeNull();
    expect(getKqHarvestComposition({ status: "estimate" })).toMatchObject({ cannabinoids: null, terpenes: null, flavonoids: { analyticalConcentration: null, gameIndex: null } });
  });
  it("keeps aroma notes, score retention and optional game index distinct from concentrations", () => {
    const result = getKqHarvestComposition({
      status: "final", yield: dry,
      terpenes: { basis: "dry-matter", report: { totalPercent: 1.5, notes: ["pin"] }, scoreRetentionPercent: 80 },
      flavonoidGameIndex: 63,
    });
    expect(result.terpenes).toMatchObject({ concentration: { mgPerDryGram: 15, harvestMg: 1500 }, sensoryNotes: ["pin"], compoundProfile: null, scoreRetentionPercent: 80 });
    expect(result.flavonoids).toEqual({ analyticalConcentration: null, gameIndex: { value: 63, scale: 100 } });
  });
  it("rejects incoherent mass, non-finite quantities, invalid percentages, and out-of-range index", () => {
    const input: KqHarvestCompositionInput = {
      status: "estimate", yield: { freshGrams: 20, dryGrams: 30, marketableDryGrams: -1, potentialDryGrams: 10, permanentDryLossGrams: 40 },
      cannabinoids: { ...cannabinoid, totals: { cbd: NaN }, rates: { cbd: Infinity, cbda: 101 } },
      flavonoidGameIndex: 101,
    };
    const result = getKqHarvestComposition(input);
    expect(result.yield).toEqual({ freshGrams: 20, dryGrams: null, marketableDryGrams: null, potentialDryGrams: 10, permanentDryLossGrams: null });
    expect(cbd(result)).toMatchObject({ acid: { percent: null }, neutral: { percent: null }, neutralEquivalent: { percent: null } });
    expect(result.flavonoids.gameIndex).toBeNull();
    expect(getKqHarvestComposition({ status: "final", yield: { dryGrams: 5, marketableDryGrams: 6 } }).yield.marketableDryGrams).toBeNull();
  });
});
