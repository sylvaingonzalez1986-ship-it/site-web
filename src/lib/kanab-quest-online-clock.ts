import { kqGameDeadlineMs, kqGameElapsedMs } from "./kanab-quest-game-clock";
import { getKqOnlineSaleableHours, type KqOnlineListing } from "./kanab-quest-online";

export const KQ_ONLINE_HOUR_MS = 3_600_000;
export const KQ_ONLINE_DAY_MS = 24 * KQ_ONLINE_HOUR_MS;
export const KQ_ONLINE_QUALITY_TICK_MS = 4 * KQ_ONLINE_HOUR_MS;

export function getKqOnlineClock(serverNow: string, gameClockCutoverAt?: string) {
  const at = Date.parse(serverNow);
  const parsed = gameClockCutoverAt ? Date.parse(gameClockCutoverAt) : NaN;
  const cutover = Number.isFinite(parsed) ? parsed : undefined;
  const elapsed = (from: number, to: number) => kqGameElapsedMs(from, to, cutover);
  const deadline = (origin: number, gameMs: number) => kqGameDeadlineMs(origin, gameMs, cutover);
  return {
    at, elapsed, deadline,
    dailyFactor: elapsed(at, at + KQ_ONLINE_DAY_MS) / KQ_ONLINE_DAY_MS,
    actualHours: (gameHours: number) => (deadline(at, gameHours * KQ_ONLINE_HOUR_MS) - at) / KQ_ONLINE_HOUR_MS,
  };
}

export function getKqOnlineRemainingSaleableMs(
  listing: Pick<KqOnlineListing, "qualityScore" | "packagingCode" | "createdAt">,
  clock: ReturnType<typeof getKqOnlineClock>,
) {
  // The snapshot includes all past ticks. Count only the ticks still needed,
  // but anchor them to the listing's original clock, not a fresh preparation.
  const remaining = getKqOnlineSaleableHours(listing.qualityScore, listing.packagingCode);
  if (!remaining) return 0;
  const created = Date.parse(listing.createdAt);
  if (!Number.isFinite(created) || !Number.isFinite(clock.at)) return null;
  const ticks = Math.floor(clock.elapsed(created, clock.at) / KQ_ONLINE_QUALITY_TICK_MS);
  return Math.max(0, clock.deadline(created, ticks * KQ_ONLINE_QUALITY_TICK_MS + remaining * KQ_ONLINE_HOUR_MS) - clock.at);
}
