/** Cumulative exposure in parts per billion; the maximum equals 20% loss. */
export const KQ_DRYER_EXPOSURE_MAX = 200_000_000;
export const isKqDryerExposure = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= KQ_DRYER_EXPOSURE_MAX;

export function getKqDryerExposureSpoilage(grams: number, exposure: number) {
  const units = Math.round(grams * 10);
  const spoiled = Math.floor((units * exposure + 500_000_000) / 1_000_000_000);
  return { usableGrams: (units - spoiled) / 10, spoiledGrams: spoiled / 10 };
}

export type KqDryingLiveLoss = {
  incurredGrams: number;
  /** Total projected losses, including incurredGrams. */
  projectedGrams: number;
  /** Grams of dry matter before any drying losses; not the support reservation. */
  grossDryGrams?: number;
  usableDryGrams?: number;
  /** True when the base yield may not yet include all equipment service. */
  provisional?: boolean;
  changes: number;
  endHumidity?: number;
};

export function getKqDryingLiveLoss(
  grossDryGrams: number,
  journal: { incurredExposure: number; projectedExposure: number; changes: number; endHumidity?: number },
  provisional: boolean,
): KqDryingLiveLoss {
  const { usableGrams, spoiledGrams } = getKqDryerExposureSpoilage(grossDryGrams, journal.projectedExposure);
  return {
    grossDryGrams: Math.round(grossDryGrams * 10) / 10,
    incurredGrams: getKqDryerExposureSpoilage(grossDryGrams, journal.incurredExposure).spoiledGrams,
    projectedGrams: spoiledGrams,
    usableDryGrams: usableGrams,
    provisional,
    changes: journal.changes,
    ...(journal.endHumidity !== undefined ? { endHumidity: journal.endHumidity } : {}),
  };
}
