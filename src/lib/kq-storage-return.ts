import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { getKqCommerceMinimumQuality } from "./kanab-quest-commerce";
import { kqGameDeadlineMs } from "./kanab-quest-game-clock";
import { changeKqStorageCapacity, KQ_STORAGE_CONTAINERS, projectKqStorageLot, type KqStorageLot, type KqStorageProjection } from "./kanab-quest-storage";

export const KQ_STORAGE_RETURN_HOURS = [4, 12, 24, 48] as const;
export type KqStorageReturnHours = typeof KQ_STORAGE_RETURN_HOURS[number];
export const KQ_STORAGE_WATCH_HOURS = 168;
export const KQ_STORAGE_SHOP_MINIMUM = getKqCommerceMinimumQuality("raw", "cbd-shop")!;
export type KqStorageReturn = {
  scores: Record<KqStorageReturnHours, number>;
  /** First projection below the threshold after curing, within the observation period. */
  belowAt: string | null;
};

/** All comparison dates are anchored to the same server snapshot. Curing can
 * still raise quality, so the search starts at maturity. Once mature, quality
 * can only fall at whole game days. Search those days, including the cutover. */
export function projectKqStorageReturn(
  lot: KqStorageLot, nowMs: number, juryScore?: number, cutoverMs?: number,
): KqStorageReturn {
  const hourMs = 3_600_000;
  const project = (at: number) => projectKqStorageLot(lot, at, juryScore, cutoverMs);
  const scores = {} as KqStorageReturn["scores"];
  for (const h of KQ_STORAGE_RETURN_HOURS) scores[h] = project(nowMs + h * hourMs).conditionScore;

  const end = nowMs + KQ_STORAGE_WATCH_HOURS * hourMs;
  const last = project(end);
  if (last.conditionScore >= KQ_STORAGE_SHOP_MINIMUM || Date.parse(last.readyAt) > end) {
    return { scores, belowAt: null };
  }
  const start = Math.max(nowMs, Date.parse(last.readyAt));
  const first = project(start);
  if (first.conditionScore < KQ_STORAGE_SHOP_MINIMUM) {
    return { scores, belowAt: new Date(start).toISOString() };
  }

  const origin = Date.parse(lot.curingStartedAt);
  const dayAt = (day: number) => kqGameDeadlineMs(origin, day * KQ_GAME_DAY_MS, cutoverMs);
  let low = first.elapsedGameDays, high = last.elapsedGameDays;
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2);
    if (project(dayAt(mid)).conditionScore < KQ_STORAGE_SHOP_MINIMUM) high = mid;
    else low = mid;
  }
  return { scores, belowAt: new Date(dayAt(high)).toISOString() };
}

/** Compare the same lot and age in the online game and in the local lesson. */
export function projectKqStoragePlacement(
  lot: KqStorageLot, projection: KqStorageProjection, installed: Readonly<Record<string, number>>,
  jury?: number, cutover?: number,
) {
  const capacity = lot.capacity;
  if (!capacity?.totalUnits) return undefined;
  const at = projection.nextChangeAt;
  const nowMs = Date.parse(projection.serverNow);
  const scores: Record<string, number> = {};
  const returns: Record<string, KqStorageReturn> = {};
  const byMethod = new Map<string, KqStorageReturn>();
  for (const container of KQ_STORAGE_CONTAINERS) {
    const quantity = Math.ceil(capacity.totalUnits / container.capacityUnits);
    if ((installed?.[container.code] ?? 0) < quantity) continue;
    const used = capacity.allocations[0];
    const unchanged = capacity.allocations.length === 1 && used.containerCode === container.code
      && used.quantity === quantity && used.storedUnits === capacity.totalUnits;
    const state = unchanged ? lot : changeKqStorageCapacity(lot, {
      ...capacity, allocations: [{ containerCode: container.code, quantity, storedUnits: capacity.totalUnits }],
    }, nowMs, cutover);
    scores[container.code] = projectKqStorageLot(state, Date.parse(at), jury, cutover).conditionScore;
    // The full lot uses one protection family. Keeping its present model
    // skips reallocation and therefore retains the original checkpoint.
    const key = unchanged ? "unchanged" : container.methodCode;
    const outlook = byMethod.get(key) ?? projectKqStorageReturn(state, nowMs, jury, cutover);
    byMethod.set(key, outlook);
    returns[container.code] = outlook;
  }
  return { at, scores, returns };
}
