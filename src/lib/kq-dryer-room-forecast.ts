import type { KqStaffPostHarvestLot } from "./kanab-quest-api";
import type { KqCultureCycle } from "./kanab-quest-culture-cycle";
import { KQ_DRYING_ROOM_HEIGHT_M } from "./kanab-quest-drying-climate";
import { getKqPostHarvestDimensions, type KqWarehouseState } from "./kanab-quest-warehouse";
import { getKqDryerAppliances, normalizeKqDryerSwitches } from "./kq-dryer-appliances";
import { getKqDryingSupportCapacity } from "./kq-dryer-airflow";
import { projectKqDryerHumidity } from "./kq-dryer-humidity";
import { getKqDryingRunProgress } from "./kq-drying-run-progress";

type RoomRun = { stageIndex: number; phase: string; campaignId?: string; cultureCycle?: KqCultureCycle };

/** Read-only estimate from confirmed room occupants. It does not settle a lot or change its own frozen duration. */
export function getKqDryerRoomForecast(layout: KqWarehouseState, runs: readonly RoomRun[], now: number, staff: readonly KqStaffPostHarvestLot[] = []) {
  const relevant = runs.filter(run => !run.campaignId && run.stageIndex === 5 && run.phase !== "complete");


  let grams = 0;
  let lots = 0;
  const staffIds = new Set<string>();
  for (const { cultureCycle: cycle } of relevant) {
    const progress = cycle && getKqDryingRunProgress(cycle, now);
    if (!progress) return { status: "unavailable" } as const;
    if (progress.phase !== "drying") continue;
    const load = cycle?.dryingMethod?.reservedGrams; // The frozen equivalent dry input, not a current wet weight.
    if (!Number.isSafeInteger(load) || load === undefined || load <= 0) return { status: "unavailable" } as const;
    grams += load;
    lots++;
  }

  for (const lot of staff) {
    if (lot.stage !== "drying" || !lot.dryingStartedAt || staffIds.has(lot.id)) continue;
    const start=Date.parse(lot.dryingStartedAt), end=Date.parse(lot.readyAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(now)
      || end<=start || !Number.isFinite(lot.grams) || lot.grams<=0) return {status:"unavailable"} as const;
    if (start>now || end<=now) continue;
    staffIds.add(lot.id);
    lots++; grams+=lot.grams;
  }

  if (!lots) return { status: "empty" } as const;
  const capacity = getKqDryingSupportCapacity(layout, "net-dry-trim") + getKqDryingSupportCapacity(layout, "rack-wet-trim");
  if (!layout.dryingClimate || layout.postHarvestLayout !== 1 || !(capacity > 0)) return { status: "unavailable" } as const;
  const { columns, rows } = getKqPostHarvestDimensions(layout, "drying");
  const settings = normalizeKqDryerSwitches(layout.dryingClimate, getKqDryerAppliances(layout));
  return { status: "forecast", grams, lots, ...(staffIds.size ? {staffLots:staffIds.size} : {}),
    humidity: projectKqDryerHumidity(grams, capacity, columns * rows * KQ_DRYING_ROOM_HEIGHT_M,
      settings.dehumidify, settings.exhaust === true) } as const;
}

export type KqDryerRoomForecast = ReturnType<typeof getKqDryerRoomForecast>;
