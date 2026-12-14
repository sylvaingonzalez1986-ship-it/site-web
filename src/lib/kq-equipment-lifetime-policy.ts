import { KQ_LEGACY_GAME_DAY_MS } from "./kanab-quest-game-clock";

/** Durability budget, in cumulative game days of actual operation. */
export const KQ_MIN_EQUIPMENT_LIFETIME_GAME_DAYS = 2 * 365;
export const KQ_MIN_EQUIPMENT_LIFETIME_SECONDS =
  KQ_MIN_EQUIPMENT_LIFETIME_GAME_DAYS * KQ_LEGACY_GAME_DAY_MS / 1000;

export function getKqEquipmentLifetimeSeconds(requestedGameDays = KQ_MIN_EQUIPMENT_LIFETIME_GAME_DAYS): number {
  const days = Number.isSafeInteger(requestedGameDays) ? requestedGameDays : KQ_MIN_EQUIPMENT_LIFETIME_GAME_DAYS;
  return Math.max(KQ_MIN_EQUIPMENT_LIFETIME_SECONDS, Math.min(10_000, days) * KQ_LEGACY_GAME_DAY_MS / 1000);
}
