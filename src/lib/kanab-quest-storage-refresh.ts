import type { KqStaffPostHarvestLot } from "./kanab-quest-api";

export const KQ_STORAGE_REFRESH_MS = 120_000;

type RefreshSnapshot = {
  serverNow: string;
  lots: readonly { projection: { nextChangeAt: string } }[];
  staffPostHarvest?: readonly KqStaffPostHarvestLot[];
};

/** Use the server clock so a wrong device clock cannot delay a due surplus sale. */
export function getKqStorageRefreshDelay(snapshot: RefreshSnapshot | null, elapsedMs = 0): number {
  if (!snapshot) return KQ_STORAGE_REFRESH_MS;
  const serverNow = Date.parse(snapshot.serverNow);
  let delay = KQ_STORAGE_REFRESH_MS;
  const consider = (deadline?: string) => {
    const next = Date.parse(deadline ?? "");
    if (Number.isFinite(next) && next > serverNow) {
      delay = Math.min(delay, next - serverNow - Math.max(0, elapsedMs));
    }
  };
  for (const lot of snapshot.lots) consider(lot.projection.nextChangeAt);
  for (const lot of snapshot.staffPostHarvest ?? []) consider(lot.stage === "drying" ? lot.readyAt : lot.workEndsAt);
  // Small grace for the response trip, and a floor preventing retry bursts.
  return Math.max(1_000, Math.min(KQ_STORAGE_REFRESH_MS, delay + 100));
}
