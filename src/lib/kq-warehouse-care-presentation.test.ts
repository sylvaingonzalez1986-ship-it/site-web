import { describe, expect, it } from "vitest";
import type { KqWarehouseCareNeed, KqWarehouseIrrigationNetwork } from "./kanab-quest-warehouse-care";
import { hasActiveIrrigationCare, irrigationNeedSummary, kqWaterProgramBlock, lastKqWaterReceipt, tankNutritionBlock } from "./kq-warehouse-care-presentation";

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

describe("reçu d’arrosage dans le bac", () => {
  const start = "2024-01-01T10:00:00Z", now = "2024-01-01T11:00:00Z";
  const water = { id: "last", zoneId: "a", stationId: "centrale", kind: "distributed" as const, inputDoses: 0,
    waterLitres: 6, reason: null, at: "2024-01-01T10:30:00Z" };
  it("affiche seulement le dernier arrosage effectivement livré à la culture du bac", () => {
    const result = lastKqWaterReceipt([
      { ...water, zoneId: "b", at: now }, { ...water, kind: "blocked", at: now },
      { ...water, inputDoses: 1, at: now }, { ...water, waterLitres: 0, at: now },
      { ...water, at: "2024-01-01T11:01:00Z" }, water,
      { ...water, id: "older", at: "2024-01-01T10:01:00Z" },
    ], "a", start, now);
    expect(result).toBe(water);
    expect(lastKqWaterReceipt([water], "a", "2024-01-01T10:35:00Z", now)).toBeUndefined();
    expect(lastKqWaterReceipt([water], "b", start, now)).toBeUndefined();
    expect(lastKqWaterReceipt([water], "a", "non daté", now)).toBeUndefined();
  });
});

describe("programme d’arrosage suspendu", () => {
  const link = { zoneId: "a", stationId: "centrale", programKind: "water", status: "connected" } as KqWarehouseIrrigationNetwork["zones"][number];
  const tank = { stationId: "centrale" } as KqWarehouseIrrigationNetwork["stations"][number];
  const program = { zoneId: "a", stationId: "centrale", status: "blocked", reason: "Cuve vide. Prépare le prochain passage." } as const;

  it("explique le manque d’eau et renvoie seulement vers la cuve associée", () => {
    expect(kqWaterProgramBlock(program, link, tank)).toEqual({ reason: "Cuve vide", action: "tank" });
    expect(kqWaterProgramBlock({ ...program, reason: "Volume insuffisant pour irriguer toute la zone." }, link, tank))
      .toEqual({ reason: "Pas assez d’eau dans la cuve", action: "tank" });
    expect(kqWaterProgramBlock(program, link, { ...tank, stationId: "autre" })?.action).toBe("follow");
  });

  it("propose l’inspection de la solution sans réorienter un autre bac ou un état périmé", () => {
    const conflict = { ...program, reason: "Recette différente dans la cuve." };
    const shared = { ...tank, recipe: "nutrition", remainingLitres: 4 } as const;
    expect(kqWaterProgramBlock(conflict, link, shared)).toEqual({ reason: "Solution nutritive dans la cuve", action: "tank-conflict" });
    expect(kqWaterProgramBlock(conflict, link, { ...shared, recipe: "water" })?.action).toBe("follow");
    expect(kqWaterProgramBlock(conflict, link, { ...shared, remainingLitres: 0 })?.action).toBe("follow");
    expect(kqWaterProgramBlock(conflict, link, { ...shared, stationId: "autre" })?.action).toBe("follow");
    expect(kqWaterProgramBlock(conflict, { ...link, status: "invalid" }, shared)?.action).toBe("link");
    expect(kqWaterProgramBlock(conflict, { ...link, zoneId: "b" }, shared)).toBeUndefined();
  });

  it("sépare la liaison, les autres causes et les programmes repris, sans confondre les zones ou la nutrition", () => {
    expect(kqWaterProgramBlock(program, { ...link, status: "invalid" }, tank)?.action).toBe("link");
    expect(kqWaterProgramBlock({ ...program, reason: null }, link, tank)?.action).toBe("follow");
    expect(kqWaterProgramBlock({ ...program, status: "scheduled" }, link, tank)).toBeUndefined();
    expect(kqWaterProgramBlock(program, { ...link, zoneId: "b" }, tank)).toBeUndefined();
    expect(kqWaterProgramBlock(program, { ...link, programKind: "nutrition" }, tank)).toBeUndefined();
  });
});
