export type ResourcePoints = Record<"n" | "p" | "k" | "mg", number>;

export type KqBedResources = {
  version: 1;
  legacy: boolean;
  projected?: true;
  opening: ResourcePoints;
  available: ResourcePoints;
  slow: ResourcePoints;
  inputs: ResourcePoints;
  plant: ResourcePoints;
  /** Cumulative transfer into companion biomass, not current live biomass. */
  companionUptake?: ResourcePoints;
  exports: ResourcePoints;
  observed: Pick<ResourcePoints, "p" | "k">;
  nextStep: number;
  mycoTakenP: number;
  savedN: number;
  surfaceTakenN: number;
  compostSteps: number;
};

function points(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
}

export function isKqBedResources(raw: unknown): raw is KqBedResources {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as KqBedResources;
  return r.version === 1 && (r.projected === undefined || r.projected === true) && typeof r.legacy === "boolean"
    && [r.nextStep, r.mycoTakenP, r.savedN, r.surfaceTakenN, r.compostSteps,
      r.observed?.p, r.observed?.k].every(points)
    && r.nextStep <= 3 && r.savedN % 12 === 0 && r.compostSteps % 2 === 0
    && (["n", "p", "k", "mg"] as const).every(i => {
      if (![r.opening, r.inputs, r.available, r.slow, r.plant, r.exports].every(v => points(v?.[i]))) return false;
      if (r.companionUptake !== undefined && !points(r.companionUptake?.[i])) return false;
      const total = r.opening[i] + r.inputs[i];
      return points(total) && total === r.available[i] + r.slow[i] + r.plant[i] + r.exports[i] + (r.companionUptake?.[i] ?? 0) + (i === "n" ? r.savedN : 0);
    }) && r.surfaceTakenN + r.savedN <= r.inputs.n;
}
