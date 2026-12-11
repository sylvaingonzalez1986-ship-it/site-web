/** Cumulative exposure in parts per billion; the maximum equals 20% loss. */
export const KQ_DRYER_EXPOSURE_MAX = 200_000_000;
export const isKqDryerExposure = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= KQ_DRYER_EXPOSURE_MAX;

export function getKqDryerExposureSpoilage(grams: number, exposure: number) {
  const units = Math.round(grams * 10);
  const spoiled = Math.floor((units * exposure + 500_000_000) / 1_000_000_000);
  return { usableGrams: (units - spoiled) / 10, spoiledGrams: spoiled / 10 };
}

export type KqDryingLiveLoss = { incurredGrams: number; projectedGrams: number; changes: number; endHumidity?: number };
