import { KQ_CANNABINOID_FAMILIES, type KqCannabinoidFamily, type KqCannabinoidRates, type KqCannabinoidTotals, type KqTerpeneReport } from "./kanab-quest-care";

export type KqCompositionBasis = "dry-matter" | "unspecified";
type KqConcentration = { percent: number | null; mgPerDryGram: number | null; harvestMg: number | null };

export type KqHarvestCompositionInput = {
  status: "estimate" | "final";
  yield?: {
    freshGrams?: number | null;
    dryGrams?: number | null;
    marketableDryGrams?: number | null;
    potentialDryGrams?: number | null;
    permanentDryLossGrams?: number | null;
  } | null;
  cannabinoids?: {
    basis: KqCompositionBasis;
    rates: Partial<KqCannabinoidRates>;
    totals: Partial<KqCannabinoidTotals>;
  } | null;
  terpenes?: {
    basis: KqCompositionBasis;
    report: Pick<KqTerpeneReport, "totalPercent" | "notes">;
    /** From the storage simulation. An index ratio, not a measured mass retention. */
    scoreRetentionPercent?: number | null;
  } | null;
  /** Optional value from a future, versioned game rule. Never an analytical percentage. */
  flavonoidGameIndex?: number | null;
};

export type KqHarvestComposition = {
  simulated: true;
  status: KqHarvestCompositionInput["status"];
  yield: Required<NonNullable<KqHarvestCompositionInput["yield"]>>;
  cannabinoids: {
    basis: KqCompositionBasis;
    families: Array<{
      code: KqCannabinoidFamily;
      label: string;
      neutralLabel: string;
      acidLabel: string;
      neutral: KqConcentration;
      acid: KqConcentration;
      neutralEquivalent: KqConcentration;
    }>;
  } | null;
  terpenes: {
    basis: KqCompositionBasis;
    concentration: KqConcentration;
    sensoryNotes: string[];
    /** No persisted, by-molecule concentrations exist for the current model. */
    compoundProfile: null;
    scoreRetentionPercent: number | null;
  } | null;
  flavonoids: {
    analyticalConcentration: null;
    gameIndex: { value: number; scale: 100 } | null;
  };
};

function bounded(value: unknown, max = Number.MAX_SAFE_INTEGER): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}

function concentration(value: unknown, basis: KqCompositionBasis, dryGrams: number | null): KqConcentration {
  const percent = bounded(value, 100);
  const mgPerDryGram = percent !== null && basis === "dry-matter" ? Number((percent * 10).toFixed(8)) : null;
  const harvestMg = dryGrams === null || mgPerDryGram === null ? null : bounded(dryGrams * mgPerDryGram);
  return { percent, mgPerDryGram, harvestMg };
}

/**
 * Read-only presentation adapter; does not award benefits or recompute historic lots.
 * Callers must supply the actual dry mass of the same harvested material, not
 * fresh mass, residual stock, an unqualified harvestGrams field or a capacity.
 * The upstream model already applies acid factors to family totals. We neither
 * recalculate these totals nor sum neutral-equivalent totals and their components.
 */
export function getKqHarvestComposition(input: KqHarvestCompositionInput): KqHarvestComposition {
  const freshGrams = bounded(input.yield?.freshGrams);
  const dryCandidate = bounded(input.yield?.dryGrams);
  const dryGrams = freshGrams !== null && dryCandidate !== null && dryCandidate > freshGrams ? null : dryCandidate;
  const marketableCandidate = bounded(input.yield?.marketableDryGrams);
  const marketableDryGrams = dryGrams !== null && marketableCandidate !== null && marketableCandidate > dryGrams ? null : marketableCandidate;
  const potentialDryGrams = bounded(input.yield?.potentialDryGrams);
  const lossCandidate = bounded(input.yield?.permanentDryLossGrams);
  const permanentDryLossGrams = potentialDryGrams !== null && lossCandidate !== null && lossCandidate > potentialDryGrams ? null : lossCandidate;
  const c = input.cannabinoids;
  const t = input.terpenes;
  const flavonoidGameIndex = bounded(input.flavonoidGameIndex, 100);

  return {
    simulated: true,
    status: input.status,
    yield: { freshGrams, dryGrams, marketableDryGrams, potentialDryGrams, permanentDryLossGrams },
    cannabinoids: c ? {
      basis: c.basis,
      families: KQ_CANNABINOID_FAMILIES.map(family => ({
        code: family.code,
        label: family.name,
        neutralLabel: family.neutralLabel,
        acidLabel: family.acidLabel,
        neutral: concentration(c.rates[family.neutralCode], c.basis, dryGrams),
        acid: concentration(c.rates[family.acidCode], c.basis, dryGrams),
        neutralEquivalent: concentration(c.totals[family.code], c.basis, dryGrams),
      })),
    } : null,
    terpenes: t ? {
      basis: t.basis,
      concentration: concentration(t.report.totalPercent, t.basis, dryGrams),
      sensoryNotes: [...t.report.notes],
      compoundProfile: null,
      scoreRetentionPercent: bounded(t.scoreRetentionPercent, 100),
    } : null,
    flavonoids: {
      analyticalConcentration: null,
      gameIndex: flavonoidGameIndex === null ? null : { value: flavonoidGameIndex, scale: 100 },
    },
  };
}
