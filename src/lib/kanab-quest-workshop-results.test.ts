import { describe, expect, it } from "vitest";
import { createKqProcessingPlan } from "./kanab-quest-processing-profiles";
import { getKqWorkshopJobResults, getKqWorkshopProducts } from "./kanab-quest-workshop-results";
const flowerId = "00000000-0000-4000-8000-000000000091";
const time = "2026-12-03T11:00:00Z";
const plan = createKqProcessingPlan({ inputGrams: 80, productGrams: 14.4, equipmentCodes: ["SIFT-TRAY"] })!;
const job = { version: 1, flowerId, route: "dry-sift", inputGrams: 80, completedGrams: 80, fundedGrams: 80,
  remainingGrams: 0, nominalHours: plan.nominalHours, remainingNominalHours: 0, status: "completed", startedAt: time,
  readyAt: time, finalReadyAt: time, delegated: false, actor: null, bookedHours: 1, activeHours: 0.5, remainingHours: 0, plan };
const stock = { flowerId, route: "dry-sift", name: "Lot témoin", initialUnits: 144, remainingUnits: 50 };

describe("la fiche d’une machine", () => {
  it("retrouve les produits des six machines et leur complémentarité", () => {
    for (const code of ["SIFT-TRAY","PRESS-0600","WASHER-25L","AUTO-SIEVE","FREEZE-DRYER","STATIC-PLASMA"]) expect(getKqWorkshopProducts(code, 1).length).toBeGreaterThan(0);
    expect(getKqWorkshopProducts("PRESS-0600", 1).find(item => item.route === "rosin-signature")).toMatchObject({ level: 10, jury: 8.8 });
    expect(getKqWorkshopProducts("AUTO-SIEVE", 1).find(item => item.route === "hash-signature")?.partners.length).toBe(2);
  });
  it("affiche le produit confirmé, pas le poids traité ni le stock restant", () => {
    expect(getKqWorkshopJobResults({ processingJobs: [job], stocks: [stock] }, "SIFT-TRAY")?.[0]).toMatchObject({ inputGrams: 80, productGrams: 14.4, lotName: "Lot témoin" });
  });
  it("ignore les lots partiels ou ceux d’une autre machine", () => {
    expect(getKqWorkshopJobResults({ processingJobs: [{ ...job, status: "passive" }], stocks: [stock] }, "SIFT-TRAY")).toEqual([]);
    expect(getKqWorkshopJobResults({ processingJobs: [job], stocks: [stock] }, "PRESS-0600")).toEqual([]);
  });
  it("n’invente pas de résultat ni de quantité si les données manquent", () => {
    expect(getKqWorkshopJobResults({ stocks: [] }, "SIFT-TRAY")).toBeNull();
    for(const stocks of [[{ ...stock, route: "raw" }], [stock, stock], []]) {
      expect(getKqWorkshopJobResults({ processingJobs: [job], stocks }, "SIFT-TRAY")?.[0]?.productGrams).toBeNull();
    }
  });
});
