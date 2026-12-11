import { describe, expect, it } from "vitest";
import { assessKqIrrigation } from "./kanab-quest-irrigation-health";
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { createKqCareState } from "./kanab-quest-care";
import { startKqGame } from "./kanab-quest-game";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import type { KqWarehouseCareSnapshot } from "./kanab-quest-warehouse-care";

describe("bilan local pendant la culture", () => {
  const warehouse = getKqWarehouseRunSnapshot(createKqWarehouseStarter(), 1, "starter", 2, 2, 2, undefined, 2);
  const preparation = { used: {}, vacuum: false, mop: false, irrigatedM2: 0, hygieneM2: 0 };
  const state = { ...startKqGame(1, { warehouse }), care: createKqCareState(), warehousePreparations: { starter: preparation } };
  const at = "2026-12-01T10:00:00Z";
  const snapshot: KqWarehouseCareSnapshot = {
    serverNow: at, missions: [], programs: [],
    needs: [{ zoneId: "starter", runId: "run", waterPercent: 70, targetPercent: 75, status: "good",
      nutritionStatus: "recent", pending: null, nutritionAvailable: 0 }],
    network: { cashCents: 0, lineUnitsAvailable: 0, lineUnitsOwned: 0, linePriceCents: 271, spareInjectors: 0, nutritionDosesAvailable: 0,
      nutritionStock: { "WAREHOUSE-NUTRITION-BASE": 0, "WAREHOUSE-NUTRITION-SUPPLEMENT": 0 },
      nutritionReserved: { "WAREHOUSE-NUTRITION-BASE": 0, "WAREHOUSE-NUTRITION-SUPPLEMENT": 0 },
      stations: [], history: [], cycles: [], zones: [{ zoneId: "starter", stationId: null, route: null, lineUnits: 0,
        requiredLineUnits: 1, status: "manual", nextAt: null, programEnabled: false, programKind: null,
        lastNutritionAt: at, lastNutritionProduct: "WAREHOUSE-NUTRITION-SUPPLEMENT", reason: null }] },
  };
  it("affecte les plants concernés une seule fois après l'apport", () => {
    const problem = { code: "MAGNESIUM", severity: 3 as const, status: "confirmed" as const, trend: "stable" as const,
      appearedAt: 0, variant: 0 as const, plants: [{ zoneId: "starter", x: 0, y: 0, slot: 0 as const, severity: 3 as const }] };
    const affected = { ...state, care: { ...state.care, problems: [problem, { ...problem, code: "IRON" }] } };
    const once = assessKqIrrigation(affected, snapshot);
    expect(once.care?.problems.map(p => p.severity)).toEqual([2, 3]);
    expect(assessKqIrrigation(once, snapshot).care).toEqual(once.care);
  });
  it("ne crédite pas une solution qui n’est plus récente ni une zone hydriquement stressée au bilan", () => {
    const affected = { ...state, care: { ...state.care, problems: [{
      code: "MAGNESIUM", severity: 3 as const, status: "confirmed" as const, trend: "stable" as const,
      appearedAt: 0, variant: 0 as const, plants: [{ zoneId: "starter", x: 0, y: 0, slot: 0 as const, severity: 3 as const }],
    }] } };
    const recent = assessKqIrrigation(affected, snapshot);
    const old = assessKqIrrigation(affected, { ...snapshot, needs: [{ ...snapshot.needs[0], nutritionStatus: "due" }] });
    const stillDry = assessKqIrrigation(affected, { ...snapshot, needs: [{ ...snapshot.needs[0], waterPercent: 28 }] });
    expect(recent.care?.problems[0].severity).toBe(2);
    expect(old.care?.problems[0].severity).toBe(3);
    expect(stillDry.care?.problems[0].severity).toBe(3);
    expect(old.warehousePreparations?.starter.assessedNutritionAt).toBeUndefined();
    expect(stillDry.warehousePreparations?.starter.assessedNutritionAt).toBeUndefined();
  });

  it("compte la sécheresse au bilan, avec un plafond pour toute la culture", () => {
    const dry = { ...snapshot, needs: [{ ...snapshot.needs[0], waterPercent: 28 }] };
    const once = assessKqIrrigation(state, dry);
    expect(once.warehousePreparations?.starter.waterStressLossPercent).toBe(1);
    const capped = { ...state, warehousePreparations: { starter: { ...preparation, waterStressLossPercent: 5 } } };
    expect(assessKqIrrigation(capped, dry).warehousePreparations?.starter.waterStressLossPercent).toBe(5);
  });

  it("réagit aux mêmes apports selon la tolérance du profil", () => {
    const yielding = getKqBuddieCultivationProfile("HH2026-001", 2);
    const balanced = getKqBuddieCultivationProfile("HH2026-002", 2);
    const quick = getKqBuddieCultivationProfile("HH2026-003", 2);
    const lossAt = (waterPercent: number, profile: typeof quick) => assessKqIrrigation(state,
      { ...snapshot, needs: [{ ...snapshot.needs[0], waterPercent }] }, profile)
      .warehousePreparations?.starter.waterStressLossPercent;
    expect(lossAt(39, yielding)).toBe(1);
    expect(lossAt(39, balanced)).toBeUndefined();
    expect(lossAt(87, quick)).toBe(1);
    expect(lossAt(87, balanced)).toBeUndefined();
  });
});
