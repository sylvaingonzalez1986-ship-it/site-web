import type { KqCultureCycle } from "./kanab-quest-culture-cycle";
import { KQ_DRYING_ROOM_HEIGHT_M } from "./kanab-quest-drying-climate";
import { getKqPostHarvestDimensions, type KqWarehouseState } from "./kanab-quest-warehouse";
import { getKqDryerAppliances, normalizeKqDryerSwitches } from "./kq-dryer-appliances";
import { getKqDryingSupportCapacity } from "./kq-dryer-airflow";
import { projectKqDryerHumidity } from "./kq-dryer-humidity";
import { getKqDryingRunProgress } from "./kq-drying-run-progress";

type RoomRun = { stageIndex: number; phase: string; campaignId?: string; cultureCycle?: KqCultureCycle };

/** Read-only, from the saved plan and current wet manual load. Never used to settle a lot. */
export function getKqDryerRoomForecast(layout: KqWarehouseState, runs: readonly RoomRun[], now: number) {
  const relevant = runs.filter(run => !run.campaignId && run.stageIndex === 5 && run.phase !== "complete");
  if (!relevant.length) return { status: "empty" } as const;

  let grams = 0;
  let lots = 0;
  for (const { cultureCycle: cycle } of relevant) {
    const progress = cycle && getKqDryingRunProgress(cycle, now);
    if (!progress) return { status: "unavailable" } as const;
    if (progress.phase !== "drying") continue;
    const load = cycle?.dryingMethod?.reservedGrams; // The frozen equivalent dry input, not a current wet weight.
    if (!Number.isSafeInteger(load) || load === undefined || load <= 0) return { status: "unavailable" } as const;
    grams += load;
    lots++;
  }

  if (!lots) return { status: "empty" } as const;
  const capacity = getKqDryingSupportCapacity(layout, "net-dry-trim") + getKqDryingSupportCapacity(layout, "rack-wet-trim");
  if (!layout.dryingClimate || layout.postHarvestLayout !== 1 || !(capacity > 0)) return { status: "unavailable" } as const;
  const { columns, rows } = getKqPostHarvestDimensions(layout, "drying");
  const settings = normalizeKqDryerSwitches(layout.dryingClimate, getKqDryerAppliances(layout));
  return { status: "forecast", grams, lots,
    humidity: projectKqDryerHumidity(grams, capacity, columns * rows * KQ_DRYING_ROOM_HEIGHT_M,
      settings.dehumidify, settings.exhaust === true) } as const;
}

export type KqDryerRoomForecast = ReturnType<typeof getKqDryerRoomForecast>;
