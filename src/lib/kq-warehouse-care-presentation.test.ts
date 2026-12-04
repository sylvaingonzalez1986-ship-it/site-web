import { describe, expect, it } from "vitest";
import type { KqWarehouseCareNeed } from "./kanab-quest-warehouse-care";
import { hasActiveIrrigationCare, irrigationNeedSummary, tankNutritionBlock } from "./kq-warehouse-care-presentation";

describe("affichage des blocages de la centrale", () => {
  const empty = { status: "empty", recipe: null, remainingLitres: 0 } as const;

  it("distingue la liaison manquante d’une culture hors soins", () => {
    expect(tankNutritionBlock(empty, 0, 0)).toMatch(/Aucune zone raccordée/);
    expect(tankNutritionBlock(empty, 1, 0)).toMatch(/n’a besoin d’un apport/);
    expect(tankNutritionBlock(empty, 1, 1)).toBeNull();
  });

  it("distingue l’eau et une solution avant un nouvel apport", () => {
    expect(tankNutritionBlock({ status: "ready", recipe: "water", remainingLitres: 12 }, 1, 1)).toMatch(/contient de l’eau/);
    expect(tankNutritionBlock({ status: "ready", recipe: "nutrition", remainingLitres: 12 }, 1, 1)).toMatch(/solution est déjà en cuve/);
  });

  it("propose l’option manuelle hors tension et indique le rinçage nécessaire", () => {
    expect(tankNutritionBlock({ ...empty, status: "unpowered" }, 1, 1)).toMatch(/apport manuel/);
    expect(tankNutritionBlock({ ...empty, status: "cleaning" }, 1, 1)).toMatch(/rincée/);
  });
});


describe("état d’arrosage d’une culture", () => {
  const dry: KqWarehouseCareNeed = { zoneId: "starter", runId: "run", waterPercent: 50, targetPercent: 75,
    status: "care", pending: null, nutritionAvailable: 0 };
  it("distingue un programme automatique d’un soin déjà en cours", () => {
    expect(hasActiveIrrigationCare({ ...dry, pending: "scheduled" })).toBe(false);
    expect(irrigationNeedSummary({ ...dry, pending: "scheduled" })).toBe("À arroser");
    expect(irrigationNeedSummary({ ...dry, pending: "working" })).toBe("Soin déjà prévu");
  });
  it("explique quand ne pas arroser", () => {
    expect(irrigationNeedSummary({ ...dry, status: "good" })).toMatch(/Pas besoin/);
    expect(irrigationNeedSummary({ ...dry, status: "excess" })).toMatch(/drainage/);
    expect(irrigationNeedSummary(undefined)).toMatch(/Pas de soin/);
  });
});
