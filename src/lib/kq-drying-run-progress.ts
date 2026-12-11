import type { KqCultureCycle } from "./kanab-quest-culture-cycle";
import { KQ_GAME_CLOCK_ACCELERATION } from "./kanab-quest-game-clock";
import { estimateKqDryerRhAt } from "./kq-dryer-humidity";

type Timing = Pick<KqCultureCycle, "harvestedAt" | "dryingReadyAt" | "spedUpAt" | "dryingMethod" | "dryingAir">;

export function getKqDryingRunProgress(cycle: Timing, now: number) {
  const end = Date.parse(cycle.dryingReadyAt ?? "");
  const harvested = Date.parse(cycle.harvestedAt ?? "");
  if (!Number.isFinite(now) || !Number.isFinite(end) || !Number.isFinite(harvested) || end <= harvested) return null;
  const dryingStarts = harvested + (cycle.dryingMethod?.preparationMinutes ?? 0) * 60_000
    / (cycle.spedUpAt ? KQ_GAME_CLOCK_ACCELERATION : 1);
  if (dryingStarts >= end) return null;
  const remaining = Math.max(0, end - now);
  const phase = remaining === 0 ? "ready" : now < dryingStarts ? "preparing" : "drying";
  const progress = Math.max(0, Math.min(1, (now - dryingStarts) / (end - dryingStarts)));
  const humidity = cycle.dryingAir?.humidity;
  return { phase, remaining, percent: Math.floor(progress * 100),
    humidity: humidity && phase === "drying" ? estimateKqDryerRhAt(humidity, progress) : undefined };
}
