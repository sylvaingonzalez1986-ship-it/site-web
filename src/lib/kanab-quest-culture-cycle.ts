import { getKqCultivationSchedule, type KqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { getKqFarmDate } from "./kanab-quest-farm-calendar";
import type { KqWarehouseNutritionCode } from "./kanab-quest-warehouse-care";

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
  irrigation?: { zoneId: string; waterPercent: number; nutritionStatus?: "recent" | null;
    lastNutritionAt?: string | null; lastNutritionProduct?: KqWarehouseNutritionCode | null };
};

export type KqCultureCycle = {
  version: 1;
  profileVersion: KqBuddieCultivationProfile["version"];
  plantedAt: string;
  stage: KqCultureEventKind;
  events: KqCultureEvent[];
  migratedAt?: string;
  legacyStartedAt?: string;
  harvestedAt?: string;
  dryingReadyAt?: string;
};

const isDate = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
const iso = (value: number) => new Date(value).toISOString();

export function isKqCultureCycle(value: unknown): value is KqCultureCycle {
  if (!value || typeof value !== "object") return false;
  const cycle = value as KqCultureCycle;
  const { events, stage, plantedAt } = cycle;
  return cycle.version === 1 && (cycle.profileVersion === 1 || cycle.profileVersion === 2)
    && isDate(plantedAt) && KQ_CULTURE_EVENTS.includes(stage)
    && (cycle.migratedAt === undefined || isDate(cycle.migratedAt))
    && (cycle.legacyStartedAt === undefined || isDate(cycle.legacyStartedAt))
    && (cycle.harvestedAt === undefined || isDate(cycle.harvestedAt))
    && (cycle.dryingReadyAt === undefined || (isDate(cycle.dryingReadyAt) && isDate(cycle.harvestedAt)
      && Date.parse(cycle.dryingReadyAt) > Date.parse(cycle.harvestedAt)))
    && Array.isArray(events) && events.length === KQ_CULTURE_EVENTS.length
    && events.every((event, index) => event && event.id === KQ_CULTURE_EVENTS[index] && event.kind === event.id
      && isDate(event.opensAt) && isDate(event.closesAt)
      && Date.parse(event.opensAt) >= Date.parse(plantedAt) && Date.parse(event.closesAt) > Date.parse(event.opensAt)
      && (index === 0 || Date.parse(event.opensAt) >= Date.parse(events[index - 1].closesAt))
      && (event.status === "upcoming" || event.status === "available" || event.status === "resolved" || event.status === "expired")
      && (event.openedAt === undefined || isDate(event.openedAt))
      && (event.settledAt === undefined || isDate(event.settledAt))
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
}): KqCultureCycle {
  const schedule = getKqCultivationSchedule(input.profile, {
    mode: input.mode ?? "indoor",
    plantedOn: getKqFarmDate(input.businessStartedAt, input.plantedAt).isoDate,
    controlledLighting: input.controlledLighting ?? (input.mode === undefined || input.mode === "indoor"),
  });
  return {
    version: 1, profileVersion: input.profile.version, plantedAt: iso(input.plantedAt), stage: "installation",
    events: schedule.map(({ id, opensDay, closesDay }) => ({
      id, kind: id, status: "upcoming",
      opensAt: iso(input.plantedAt + opensDay * KQ_GAME_DAY_MS),
      closesAt: iso(input.plantedAt + closesDay * KQ_GAME_DAY_MS),
    })),
  };
}

export function getKqCultureCycleView(cycle: KqCultureCycle, serverNowMs: number) {
  const events = cycle.events.map((event): KqCultureEvent => {
    if (event.status === "resolved" || event.status === "expired") return event;
    const status = serverNowMs >= Date.parse(event.closesAt) ? "expired"
      : serverNowMs >= Date.parse(event.opensAt) ? "available" : "upcoming";
    return { ...event, status };
  });
  return {
    stage: events.findLast(event => event.status !== "upcoming")?.kind ?? cycle.stage,
    ageDays: Math.floor(Math.max(0, serverNowMs - Date.parse(cycle.plantedAt)) / KQ_GAME_DAY_MS),
    events,
    nextEvent: events.find(event => event.status === "available" || event.status === "upcoming") ?? null,
    resolvedCount: events.filter(event => event.status === "resolved").length,
    expiredCount: events.filter(event => event.status === "expired").length,
    readinessAt: events[4].opensAt,
    dryingReadyAt: cycle.dryingReadyAt ?? null,
  };
}
