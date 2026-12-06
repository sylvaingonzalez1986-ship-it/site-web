import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { kqGameElapsedMs } from "./kanab-quest-game-clock";

const CIVIL_DAY_MS = 86_400_000;
const FARM_EPOCH_MS = Date.UTC(2024, 0, 1);
export const KQ_SEASON_NAMES = { spring: "Printemps", summer: "Été", autumn: "Automne", winter: "Hiver" } as const;
export const KQ_MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"] as const;

export function formatKqFarmDate(startedAt: string, nowMs: number, cutoverMs?: number) {
  const date = getKqFarmDate(startedAt, nowMs, cutoverMs);
  return `${date.dayOfMonth} ${KQ_MONTH_NAMES[date.month - 1]} ${date.year}`;
}

export function getKqFarmDate(startedAt: string, nowMs: number, cutoverMs?: number) {
  const origin = Date.parse(startedAt);
  if (!Number.isFinite(origin) || !Number.isFinite(nowMs)) throw new Error("Horloge d’exploitation indisponible.");
  const elapsedDays = Math.floor(kqGameElapsedMs(origin, nowMs, cutoverMs) / KQ_GAME_DAY_MS);
  const date = new Date(FARM_EPOCH_MS + elapsedDays * CIVIL_DAY_MS);
  const month = date.getUTCMonth() + 1;
  const season = month < 3 || month === 12 ? "winter" : month < 6 ? "spring" : month < 9 ? "summer" : "autumn";
  return { year: date.getUTCFullYear(), month, dayOfMonth: date.getUTCDate(), day: elapsedDays + 1,
    isoDate: date.toISOString().split("T")[0], season: season as keyof typeof KQ_SEASON_NAMES };
}
