import { isKqDryerAirSnapshot, type KqDryerAirSnapshot } from "./kq-dryer-airflow";
import { isKqFrozenDryingMethod, type KqFrozenDryingMethod } from "./kq-drying-method";
import { isKqDryingClimateBatch, type KqDryingClimateBatch } from "./kanab-quest-drying-climate";
import { getKqCultivationSchedule, type KqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { getKqFarmDate } from "./kanab-quest-farm-calendar";
import { KQ_FAST_GAME_DAY_MS, kqAccelerateDeadline, kqGameElapsedMs } from "./kanab-quest-game-clock";
import type { KqWarehouseNutritionCode } from "./kanab-quest-warehouse-care";
import {isKqRootNitrogen,isKqRootPK,isKqRootMg,type KqRootNitrogen,type KqRootPK,type KqRootMineral} from "./kq-root-nitrogen";

export const KQ_CULTURE_EVENTS = ["installation", "growth", "flowering", "maturation", "harvest"] as const;
export type KqCultureEventKind = (typeof KQ_CULTURE_EVENTS)[number];
export type KqCultureEventStatus = "upcoming" | "available" | "resolved" | "expired";

export type KqCultureEvent = {
  id: KqCultureEventKind;
  kind: KqCultureEventKind;
  opensAt: string;
  closesAt: string;
  status: KqCultureEventStatus;
  openedAt?: string;
  settledAt?: string;
  /** Server-side balance coefficient, relative to a witness canopy (1000 = unchanged). */
  rootDemandPermille?: number;
  /** Vitality observed at opening, separate from root uptake. */
  plantVitality?: number;
  rootNitrogen?:KqRootNitrogen;
  rootPK?:KqRootPK;
  rootMg?:KqRootMineral;
  irrigation?: { zoneId: string; waterPercent: number; nutritionStatus?: "recent" | null;
    lastNutritionAt?: string | null; lastNutritionProduct?: KqWarehouseNutritionCode | null };
};

export type KqCultureCycle = {
  version: 1;
  profileVersion: KqBuddieCultivationProfile["version"];
  rootNitrogenVersion?:1;
  rootPKVersion?:1;
  rootMgVersion?:1;
  rootHarvestVersion?:1|2;
  /** Frozen game renderer/simulation model for new, server-authorized cycles. */
  plantModelVersion?:2;
  spedUpAt?: string;
  plantedAt: string;
  stage: KqCultureEventKind;
  events: KqCultureEvent[];
  migratedAt?: string;
  legacyStartedAt?: string;
  harvestedAt?: string;
  dryingReadyAt?: string;
  dryingClimate?: KqDryingClimateBatch;
  dryingMethod?: KqFrozenDryingMethod;
  dryingAir?: KqDryerAirSnapshot;
  spoiledDryGrams?: number;
};

const isDate = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
const iso = (value: number) => new Date(value).toISOString();

export function isKqCultureCycle(value: unknown): value is KqCultureCycle {
  if (!value || typeof value !== "object") return false;
  const cycle = value as KqCultureCycle;
  const { events, stage, plantedAt } = cycle;
  return cycle.version === 1 && (cycle.profileVersion === 1 || cycle.profileVersion === 2)
    && (cycle.rootNitrogenVersion===undefined||cycle.rootNitrogenVersion===1)
    && (cycle.rootPKVersion===undefined||(cycle.rootPKVersion===1&&cycle.rootNitrogenVersion===1))
    && (cycle.rootMgVersion===undefined||(cycle.rootMgVersion===1&&cycle.rootNitrogenVersion===1))
    && (cycle.rootHarvestVersion===undefined||((cycle.rootHarvestVersion===1||cycle.rootHarvestVersion===2)&&cycle.rootNitrogenVersion===1))
    && (cycle.plantModelVersion===undefined||(cycle.plantModelVersion===2&&!cycle.migratedAt&&!cycle.legacyStartedAt))
    && (cycle.spedUpAt === undefined || isDate(cycle.spedUpAt))
    && isDate(plantedAt) && KQ_CULTURE_EVENTS.includes(stage)
    && (cycle.migratedAt === undefined || isDate(cycle.migratedAt))
    && (cycle.legacyStartedAt === undefined || isDate(cycle.legacyStartedAt))
    && (cycle.harvestedAt === undefined || isDate(cycle.harvestedAt))
    && (cycle.dryingReadyAt === undefined || (isDate(cycle.dryingReadyAt) && isDate(cycle.harvestedAt)
      && Date.parse(cycle.dryingReadyAt) > Date.parse(cycle.harvestedAt)))
    && (cycle.dryingClimate === undefined || (!!cycle.dryingReadyAt && isKqDryingClimateBatch(cycle.dryingClimate)))
    && (cycle.dryingMethod === undefined || ((cycle.dryingClimate?.version === 2 || cycle.dryingClimate?.version === 3 || cycle.dryingClimate?.version === 4 || cycle.dryingClimate?.version === 5) && isKqFrozenDryingMethod(cycle.dryingMethod)))
    && (cycle.dryingAir === undefined || (!!cycle.dryingMethod && isKqDryerAirSnapshot(cycle.dryingAir)))
    && (cycle.spoiledDryGrams === undefined || (!!cycle.dryingAir && typeof cycle.spoiledDryGrams === "number"
      && Number.isFinite(cycle.spoiledDryGrams) && Math.abs(Math.round(cycle.spoiledDryGrams * 10) - cycle.spoiledDryGrams * 10) < 1e-6 && cycle.spoiledDryGrams >= 0))
    && Array.isArray(events) && events.length === KQ_CULTURE_EVENTS.length
    && events.every((event, index) => event && event.id === KQ_CULTURE_EVENTS[index] && event.kind === event.id
      && isDate(event.opensAt) && isDate(event.closesAt)
      && Date.parse(event.opensAt) >= Date.parse(plantedAt) && Date.parse(event.closesAt) > Date.parse(event.opensAt)
      && (index === 0 || (cycle.spedUpAt
        ? Date.parse(event.opensAt) > Date.parse(events[index - 1].opensAt)
        : Date.parse(event.opensAt) >= Date.parse(events[index - 1].closesAt)))
      && (event.status === "upcoming" || event.status === "available" || event.status === "resolved" || event.status === "expired")
      && (event.openedAt === undefined || isDate(event.openedAt))
      && (event.settledAt === undefined || isDate(event.settledAt))
      && (event.rootDemandPermille === undefined || (index > 0 && index < 4 && isDate(event.openedAt)
        && Number.isInteger(event.rootDemandPermille) && event.rootDemandPermille >= 250 && event.rootDemandPermille <= 1250))
      && (event.plantVitality === undefined || (isDate(event.openedAt)
        && Number.isInteger(event.plantVitality) && event.plantVitality >= 0 && event.plantVitality <= 100))
      && (event.rootNitrogen===undefined||(cycle.rootNitrogenVersion===1&&index<4&&isKqRootNitrogen(event.rootNitrogen)
        &&isDate(event.openedAt)&&Date.parse(event.openedAt)===Date.parse(event.rootNitrogen.at)))
      && (event.rootPK===undefined||(cycle.rootPKVersion===1&&!!event.rootNitrogen&&isKqRootPK(event.rootPK,event.rootNitrogen.at)))
      && (event.rootMg===undefined||(cycle.rootMgVersion===1&&!!event.rootNitrogen&&isKqRootMg(event.rootMg,event.rootNitrogen.at)))
      && (event.irrigation === undefined || (event.irrigation && typeof event.irrigation.zoneId === "string"
        && Number.isFinite(event.irrigation.waterPercent) && event.irrigation.waterPercent >= 0 && event.irrigation.waterPercent <= 100
        && (event.irrigation.lastNutritionAt == null || isDate(event.irrigation.lastNutritionAt))
        && (event.irrigation.nutritionStatus == null || event.irrigation.nutritionStatus === "recent")
        && (event.irrigation.lastNutritionProduct == null || event.irrigation.lastNutritionProduct === "WAREHOUSE-NUTRITION-BASE"
          || event.irrigation.lastNutritionProduct === "WAREHOUSE-NUTRITION-SUPPLEMENT"))));
}

export function createKqCultureCycle(input: {
  profile: KqBuddieCultivationProfile;
  businessStartedAt: string;
  plantedAt: number;
  mode?: "indoor" | "outdoor" | "greenhouse";
  controlledLighting?: boolean;
  accelerated?: boolean;
  worldCutoverMs?: number;
}): KqCultureCycle {
  const schedule = getKqCultivationSchedule(input.profile, {
    mode: input.mode ?? "indoor",
    plantedOn: getKqFarmDate(input.businessStartedAt, input.plantedAt, input.worldCutoverMs).isoDate,
    controlledLighting: input.controlledLighting ?? (input.mode === undefined || input.mode === "indoor"),
  });
  const dayMs = input.accelerated ? KQ_FAST_GAME_DAY_MS : KQ_GAME_DAY_MS;
  return {
    ...(input.accelerated ? { spedUpAt: iso(input.plantedAt) } : {}),
    version: 1, profileVersion: input.profile.version, plantedAt: iso(input.plantedAt), stage: "installation",
    events: schedule.map(({ id, opensDay, closesDay }) => ({
      id, kind: id, status: "upcoming",
      opensAt: iso(input.plantedAt + opensDay * dayMs),
      closesAt: iso(input.plantedAt + closesDay * dayMs),
    })),
  };
}

const PLAY_WINDOW_MS = 86_400_000;

/** The biological date is independent of the preceding die’s play window. */
export function getKqCultureEventWindow(cycle: KqCultureCycle, index: number) {
  const event = cycle.events[index];
  const cutover = Date.parse(cycle.spedUpAt ?? "");
  const planned = Date.parse(event.opensAt);
  const oldClose = Date.parse(event.closesAt);
  const legacyFloor = Date.parse(cycle.migratedAt ?? cycle.plantedAt);
  const priorSettled = Date.parse(cycle.events[index - 1]?.settledAt ?? "");
  const opensAt = Math.max(planned, legacyFloor,
    Number.isFinite(cutover) && oldClose > cutover && Number.isFinite(priorSettled) ? priorSettled : planned);
  const closesAt = Number.isFinite(cutover) && oldClose > cutover
    ? Math.max(oldClose, opensAt + PLAY_WINDOW_MS) : oldClose;
  return { opensAt, closesAt };
}

export function accelerateKqCultureCycle(cycle: KqCultureCycle, at: number): KqCultureCycle {
  if (cycle.spedUpAt) return cycle;
  const spedUpAt = iso(at);
  const events = cycle.events.map((event): KqCultureEvent => {
    const opens = Date.parse(event.opensAt);
    const closes = Date.parse(event.closesAt);
    if (event.status === "resolved" || event.status === "expired" || closes <= at) return event;
    if (opens <= at) {
      // Preserve a die's existing deadline, and give any unfinished window a full day at cutover.
      return { ...event, closesAt: iso(Math.max(closes, at + PLAY_WINDOW_MS)) };
    }
    const opensAt = kqAccelerateDeadline(opens, at);
    return { ...event, opensAt: iso(opensAt), closesAt: iso(Math.max(opensAt + 1, kqAccelerateDeadline(closes, at))) };
  });
  return { ...cycle, spedUpAt, events, ...(cycle.dryingReadyAt ? {
    dryingReadyAt: iso(kqAccelerateDeadline(Date.parse(cycle.dryingReadyAt), at)),
  } : {}) };
}

export function getKqCultureCycleView(cycle: KqCultureCycle, serverNowMs: number) {
  const events = cycle.events.map((event, index): KqCultureEvent => {
    if (event.status === "resolved" || event.status === "expired") return event;
    const previous = cycle.events[index - 1];
    if (cycle.spedUpAt && previous && previous.status !== "resolved" && previous.status !== "expired") return { ...event, status: "upcoming" };
    const { opensAt, closesAt } = getKqCultureEventWindow(cycle, index);
    const status = serverNowMs >= closesAt ? "expired" : serverNowMs >= opensAt ? "available" : "upcoming";
    return { ...event, status, closesAt: iso(closesAt) };
  });
  return {
    stage: events.findLast(event => event.status !== "upcoming")?.kind ?? cycle.stage,
    ageDays: getKqCultureAgeDays(cycle, serverNowMs),
    events,
    nextEvent: events.find(event => event.status === "available" || event.status === "upcoming") ?? null,
    resolvedCount: events.filter(event => event.status === "resolved").length,
    expiredCount: events.filter(event => event.status === "expired").length,
    readinessAt: events[4].opensAt,
    dryingReadyAt: cycle.dryingReadyAt ?? null,
  };
}

export function getKqCultureAgeDays(cycle: KqCultureCycle, serverNowMs: number) {
  return Math.floor(kqGameElapsedMs(Date.parse(cycle.plantedAt), serverNowMs,
    cycle.spedUpAt ? Date.parse(cycle.spedUpAt) : undefined) / KQ_GAME_DAY_MS);
}
