import { getKqCultureBudget } from "./kanab-quest-business";
import { getKqHarvestTier } from "./kanab-quest-harvest-tiers";
import type { KqGameState } from "./kanab-quest-game";
import type { KqHarvestMoment } from "./kanab-quest-harvest-moment";

export type KqHarvestRestart =
  | { kind: "empty" | "quality" }
  | { kind: "health"; gramsLost: number }
  | { kind: "window" | "roll"; stageIndex: number };

/** Offer one next step, from this lot's recorded outcome, never a forecast. */
export function getKqHarvestRestart(state: KqGameState, result: KqHarvestMoment | null): KqHarvestRestart | null {
  if (state.phase !== "complete" || !result || result.totalGrams === null) return null;
  if (result.outcome === "empty" || result.outcome === "dead") return { kind: "empty" };
  if (result.outcome !== "harvest" || result.rows.length !== 1) return null;
  const row = result.rows[0];
  const health = row.adjustments.find(item => item.label === "Santé et incidents" && Number.isFinite(item.grams) && item.grams < 0);
  if (health) return { kind: "health", gramsLost: -health.grams };
  // A missed window isn't a failed roll. A rescue doesn't erase the roll.
  const window = state.history.findIndex(entry => entry.expired);
  if (window >= 0) return { kind: "window", stageIndex: window };
  const failed = state.history.findIndex(entry => entry.outcome === "failure");
  if (failed >= 0) return { kind: "roll", stageIndex: failed };
  if (typeof row.quality === "number" && Number.isFinite(row.quality)
    && getKqHarvestTier(row.quality, state) === "Récolte artisanale") return { kind: "quality" };
  return null;
}

/** Guidance only: the analysis is conditional, and the reserve is not a debit. */
export function getKqRestartBudget(energy: number, supplies: number, cash: unknown) {
  const quote = getKqCultureBudget(energy, supplies, 1);
  return {
    ...quote,
    cashCents: typeof cash === "number" && Number.isSafeInteger(cash) ? cash : null,
    shortfallCents: typeof cash === "number" && Number.isSafeInteger(cash) ? Math.max(0, quote.reserveCents - cash) : null,
  };
}
