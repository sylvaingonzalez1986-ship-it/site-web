import { KQ_WOOD_BED_CODE } from "./kq-wood-bed";

/** Only a confirmed, unique free bed can be opened on behalf of the player. */
export function getSingleFreeBed<T extends { id: string; optionCodes?: readonly string[] }>(
  zones: readonly T[], occupied: readonly string[], operational: (zone: T) => boolean,
) {
  const free = zones.filter(zone => !occupied.includes(zone.id) && operational(zone));
  return free.length === 1 && free[0].optionCodes?.includes(KQ_WOOD_BED_CODE) ? free[0] : undefined;
}

type BedRun = { stageIndex: number; bedReleasedForDrying?: boolean };
type BedDestination = "care" | "soil" | "zone";

export function getKqWarehouseBedDestination(
  codes: readonly string[] | undefined,
  run: BedRun | undefined,
  reserved: boolean,
): BedDestination {
  if (run && !run.bedReleasedForDrying) return run.stageIndex < 5 ? "care" : "zone";
  return !reserved && codes?.includes(KQ_WOOD_BED_CODE) ? "soil" : "zone";
}

export function getKqSoldLotBed(
  flowerId: string,
  snapshot: {
    state?: { zones: readonly { id: string; optionCodes?: readonly string[] }[] } | null;
    completedRuns?: readonly { zoneId?: string | null; flowerId?: string | null }[];
  },
): string | null {
  const sources = snapshot.completedRuns?.filter(run => run.flowerId === flowerId) ?? [];
  if (sources.length !== 1 || !sources[0].zoneId) return null;
  const zone = snapshot.state?.zones.find(item => item.id === sources[0].zoneId);
  return zone?.optionCodes?.includes(KQ_WOOD_BED_CODE) ? zone.id : null;
}
