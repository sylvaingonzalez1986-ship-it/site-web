import { KQ_GAME_DAY_MS } from "@/lib/kanab-quest-business";
import { getKqFarmDate } from "@/lib/kanab-quest-farm-calendar";
import { kqGameDeadlineMs, kqGameElapsedMs } from "@/lib/kanab-quest-game-clock";

const MINUTES_PER_DAY = 24 * 60;
export const VILLAGE_GAME_MINUTE_MS = KQ_GAME_DAY_MS / MINUTES_PER_DAY;

export const VILLAGE_PHASE_START = { dawn: 300, day: 480, dusk: 1080, night: 1260 } as const;

export type VillageCalendar = {
  year: number;
  day: number;
  month: number;
  dayOfMonth: number;
  minuteOfDay: number;
  progress: number;
  season: "spring" | "summer" | "autumn" | "winter";
  /** Fractional month in [0,12), used only to interpolate landscape art. */
  landscapeMonth: number;
  weather: "clear" | "rain";
  phase: keyof typeof VILLAGE_PHASE_START;
};

function describeDay(date: ReturnType<typeof getKqFarmDate>, elapsedTodayMs: number): VillageCalendar {
  const progress = elapsedTodayMs / KQ_GAME_DAY_MS;
  const minuteOfDay = Math.floor(elapsedTodayMs / VILLAGE_GAME_MINUTE_MS);
  const { dawn, day: daylight, dusk, night } = VILLAGE_PHASE_START;
  const phase = minuteOfDay < dawn || minuteOfDay >= night ? "night"
    : minuteOfDay < daylight ? "dawn" : minuteOfDay < dusk ? "day" : "dusk";
  const monthLength = new Date(Date.UTC(date.year, date.month, 0)).getUTCDate();
  // Two-day coastal fronts are a scenery convention. They never deliver irrigation.
  const front = Math.floor((date.day - 1) / 2);
  const weather = (Math.imul(front ^ (front >>> 4), 2654435761) >>> 0) % 7 < 2 ? "rain" : "clear";
  return { ...date, minuteOfDay, progress, phase, weather,
    landscapeMonth: date.month - 1 + (date.dayOfMonth - 1) / monthLength };
}

export function getVillageCalendar(startedAt: string, nowMs: number, cutoverMs?: number): VillageCalendar | null {
  const origin = Date.parse(startedAt);
  if (!Number.isFinite(origin) || !Number.isFinite(nowMs)) return null;
  return describeDay(getKqFarmDate(startedAt, nowMs, cutoverMs), kqGameElapsedMs(origin, nowMs, cutoverMs) % KQ_GAME_DAY_MS);
}

/** Schedule the next whole game minute on the same continuous clock, including the cutover. */
export function getVillageNextMinuteAt(startedAt: string, nowMs: number, cutoverMs?: number): number | null {
  const origin = Date.parse(startedAt);
  if (!Number.isFinite(origin) || !Number.isFinite(nowMs)) return null;
  const next = (Math.floor(kqGameElapsedMs(origin, nowMs, cutoverMs) / VILLAGE_GAME_MINUTE_MS) + 1) * VILLAGE_GAME_MINUTE_MS;
  return kqGameDeadlineMs(origin, next, cutoverMs);
}

export function getVillageCalendarPreview(search: string): VillageCalendar | null {
  const params = new URLSearchParams(search);
  const rawDay = params.get("villageDay");
  const rawMinute = params.get("villageMinute");
  if (!rawDay || !rawMinute || !/^\d+$/.test(rawDay) || !/^\d+$/.test(rawMinute)) return null;
  const day = Number(rawDay);
  const minute = Number(rawMinute);
  const simulatedTime = ((day - 1) * MINUTES_PER_DAY + minute) * VILLAGE_GAME_MINUTE_MS;
  if (!Number.isSafeInteger(day) || day < 1 || minute >= MINUTES_PER_DAY || day > 99_000_000) return null;
  const calendar = getVillageCalendar("1970-01-01T00:00:00.000Z", simulatedTime);
  const weather = params.get("villageWeather");
  return calendar && (weather === "clear" || weather === "rain") ? { ...calendar, weather } : calendar;
}
