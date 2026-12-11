import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { getKqWarehousePostHarvestProfile } from "./kanab-quest-post-harvest";
import { createKqStorageLot, projectKqStorageLot, type KqStorageProjection } from "./kanab-quest-storage";
import type { KqWarehouseState } from "./kanab-quest-warehouse";

const START = Date.parse("2026-10-10T12:00:00Z");
export const KQ_STORAGE_PROTECTION_DEMO_DAYS = 90;

/** A fully protected fictive baseline, not a quotation or a real player's lot.
 * Keep the same standard container on both lines to isolate the room settings. */
export function getKqStorageProtectionPreview(state: KqWarehouseState): { withoutClimate: KqStorageProjection; planned: KqStorageProjection } | null {
  if (!state.serviceZones?.some(zone => zone.kind === "storage")) return null;
  const project = (plan: KqWarehouseState) => projectKqStorageLot(createKqStorageLot({
    flowerId: "comparison-only", harvestedAt: new Date(START).toISOString(),
    baseline: { juryScore: 8, aroma: 90, varietyCode: "KANAB-001",
      care: { terpenes: 90, cannabinoidExpression: 90, cannabinoidConversion: 0, cannabinoidOxidation: 0 } },
    capacity: { totalUnits: 500, allocations: [{ containerCode: "GLASS-1L", quantity: 1, storedUnits: 500 }], overflowDeadlineAt: null },
    postHarvest: getKqWarehousePostHarvestProfile(plan),
  }), START + KQ_STORAGE_PROTECTION_DEMO_DAYS * KQ_GAME_DAY_MS);
  return { withoutClimate: project({ ...state, storageClimateCode: undefined }), planned: project(state) };
}
