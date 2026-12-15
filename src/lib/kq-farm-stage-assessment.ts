import type { KqOutcome } from "./kanab-quest-game";

/**
 * Versioned game convention, not a crop model. Use snapshots already settled
 * by the server, once. This readout must never apply their damages again.
 */
export type KqFarmStageMeasurement = {
  vitality: number | null;
  waterPercent: number | null;
  appliedYieldLossPercent: number | null;
};
export type KqFarmStageAssessment = {
  version: 1;
  outcome: Exclude<KqOutcome, "critical"> | null;
  factors: Array<"vitality-low" | "vitality-limited" | "water-low" | "water-excess" | "damage-recorded">;
  measurement: KqFarmStageMeasurement;
};

const readable = (value: number | null): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;

export function assessFarmStage(input: KqFarmStageMeasurement): KqFarmStageAssessment {
  const vitality = readable(input.vitality) ? input.vitality : null;
  const waterPercent = readable(input.waterPercent) ? input.waterPercent : null;
  const appliedYieldLossPercent = readable(input.appliedYieldLossPercent) ? input.appliedYieldLossPercent : null;
  const measurement = { vitality, waterPercent, appliedYieldLossPercent };
  const factors: KqFarmStageAssessment["factors"] = [];
  if (vitality !== null && vitality < 30) factors.push("vitality-low");
  else if (vitality !== null && vitality < 65) factors.push("vitality-limited");
  if (waterPercent !== null && waterPercent < 25) factors.push("water-low");
  if (waterPercent !== null && waterPercent >= 90) factors.push("water-excess");
  if (appliedYieldLossPercent !== null && appliedYieldLossPercent > 0) factors.push("damage-recorded");
  if (vitality === null) return { version: 1, outcome: null, factors, measurement };
  return {
    version: 1,
    outcome: vitality < 30 ? "failure" : factors.some(f => f !== "damage-recorded") ? "fragile" : "success",
    factors, measurement,
  };
}

/** Independently timed, soil/room-backed game. Untimed teaching and old shared campaigns keep their own rules. */
export function usesKqFarmObservation(state: Pick<import("./kanab-quest-game").KqGameState,"rulesVersion"|"cultureCycle"|"campaign"|"warehouse">) {
  return state.rulesVersion === 3 && !!state.cultureCycle && !!state.warehouse?.zoneId && !state.campaign;
}

export function isKqFarmStageAssessment(value: unknown): value is KqFarmStageAssessment {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const source = value as KqFarmStageAssessment;
  if (source.version !== 1 || !source.measurement || !Array.isArray(source.factors)) return false;
  const valid = (metric: unknown) => metric === null || (typeof metric === "number" && readable(metric));
  if (![source.measurement.vitality, source.measurement.waterPercent, source.measurement.appliedYieldLossPercent].every(valid)) return false;
  const expected = assessFarmStage(source.measurement);
  return expected.outcome === source.outcome && expected.factors.length === source.factors.length
    && expected.factors.every((factor, index) => source.factors[index] === factor);
}
