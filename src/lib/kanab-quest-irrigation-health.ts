import { getKqCareProblem, type KqCareEvent, type KqCareProblem } from "./kanab-quest-care";
import { getKqCultivationWaterLimits, type KqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { getKqCareProblemPlants } from "./kanab-quest-care-spatial";
import type { KqGameState } from "./kanab-quest-game";
import type { KqWarehouseCareSnapshot, KqWarehouseNutritionCode } from "./kanab-quest-warehouse-care";

/** Evaluated by the server once, with the other effects of resolving a growing stage. */
type KqIrrigationAssessment = {
  needs: readonly Pick<KqWarehouseCareSnapshot["needs"][number], "zoneId" | "waterPercent" | "status" | "nutritionStatus">[];
  network: { zones: readonly Pick<KqWarehouseCareSnapshot["network"]["zones"][number], "zoneId" | "lastNutritionAt" | "lastNutritionProduct">[] };
};

export function assessKqIrrigation(state: KqGameState, snapshot: KqIrrigationAssessment,
  profile?: KqBuddieCultivationProfile): KqGameState {
  if (!state.care || !state.warehousePreparations || !snapshot.network || state.stageIndex >= 5) return state;
  const preparations = { ...state.warehousePreparations };
  const feed = new Map<string, KqWarehouseNutritionCode>();
  const notes: string[] = [];
  const zoneNames = new Map(state.warehouse?.sourceState.zones.map(zone => [zone.id, zone.name]));
  const limits = profile?.version === 2 ? getKqCultivationWaterLimits(profile) : undefined;
  for (const need of snapshot.needs) {
    if (!Object.hasOwn(preparations, need.zoneId)) continue;
    const record = { ...preparations[need.zoneId] };
    const zone = snapshot.network.zones.find(entry => entry.zoneId === need.zoneId);
    const excess = limits ? need.waterPercent >= limits.excessAtPercent : need.status === "excess";
    if (state.warehouse?.preparationVersion === 2 && (need.waterPercent <= (limits?.deficitAtPercent ?? 35) || excess)) {
      record.waterStressLossPercent = Math.min(5, (record.waterStressLossPercent ?? 0) + 1);
      notes.push(`${zoneNames.get(need.zoneId) ?? need.zoneId} · ${excess ? "excès" : "manque"} d’eau au bilan, perte hydrique cumulée ${record.waterStressLossPercent} %.`);
    } else if (zone?.lastNutritionAt && zone.lastNutritionProduct && need.nutritionStatus === "recent"
      && zone.lastNutritionAt !== record.assessedNutritionAt) {
      feed.set(need.zoneId, zone.lastNutritionProduct);
      record.assessedNutritionAt = zone.lastNutritionAt;
    }
    preparations[need.zoneId] = record;
  }
  const problems = state.care.problems.flatMap((problem): KqCareProblem[] => {
    if (!feed.size || getKqCareProblem(problem.code)?.family !== "nutrition") return [problem];
    let treated = 0;
    const plants = getKqCareProblemPlants(state, problem).flatMap(plant => {
      const code = feed.get(plant.zoneId);
      if (!code || (code === "WAREHOUSE-NUTRITION-SUPPLEMENT" && !["CALCIUM", "MAGNESIUM"].includes(problem.code))) return [plant];
      treated++;
      return plant.severity > 1 ? [{ ...plant, severity: (plant.severity - 1) as 1 | 2 }] : [];
    });
    if (!treated) return [problem];
    notes.push(`${getKqCareProblem(problem.code)!.name} · apport pris en compte sur ${treated} plant(s).`);
    return plants.length ? [{ ...problem, plants, severity: Math.max(...plants.map(p => p.severity)) as 1 | 2 | 3, trend: "recovering" }] : [];
  });
  const events = notes.map((message): KqCareEvent => ({ stageIndex: state.stageIndex, kind: "resolution", message,
    vitalityDelta: 0, terpenesDelta: 0 }));
  return { ...state, warehousePreparations: preparations, care: { ...state.care, problems,
    history: events.length ? [...state.care.history, ...events].slice(-48) : state.care.history } };
}
