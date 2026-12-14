import { describe, expect, it } from "vitest";
import type { KqWarehouseCareSnapshot } from "./kanab-quest-warehouse-care";
import { isCultureZoneWaterCommand, readCultureWaterResult, readCultureZoneWater } from "./kq-culture-zone-water";

const target = { runId: "lot-est", zoneId: "est", area: 6 };
function fixture(): KqWarehouseCareSnapshot {
  return {
    serverNow: "2026-12-04T08:00:00Z",
    needs: [{ zoneId: "est", runId: "lot-est", pending: null, waterPercent: 50, targetPercent: 75, status: "care", nutritionAvailable: 0 }],
    missions: [], programs: [],
    network: { cashCents: 0, lineUnitsOwned: 3, lineUnitsAvailable: 0, linePriceCents: 100, spareInjectors: 0,
      nutritionDosesAvailable: 0, nutritionStock: { "WAREHOUSE-NUTRITION-BASE": 0, "WAREHOUSE-NUTRITION-SUPPLEMENT": 0 },
      nutritionReserved: { "WAREHOUSE-NUTRITION-BASE": 0, "WAREHOUSE-NUTRITION-SUPPLEMENT": 0 },
      stations: [{ stationId: "cuve", capacityLitres: 60, remainingLitres: 60, recipe: "water", productCode: null,
        inputDoses: 0, injectorInstalled: false, preparationWorkHours: 0, status: "ready", x: 0, y: 0, nextAt: null }],
      zones: [{ zoneId: "est", stationId: "cuve", route: null, lineUnits: 3, requiredLineUnits: 3,
        status: "connected", nextAt: null, programEnabled: false, programKind: null, reason: null, lastNutritionAt: null, lastNutritionProduct: null }],
      history: [], cycles: [] },
  };
}

describe("soins dans la fiche d’une zone précise", () => {
  it("propose l’eau de la centrale seulement pour une zone qui en a besoin", () => {
    const snapshot = fixture();
    expect(readCultureZoneWater(snapshot, target).central).toEqual({ stationId: "cuve", litres: 6 });
    expect(readCultureZoneWater(snapshot, { ...target, runId: "ancien-lot" }).canWater).toBe(false);
    snapshot.needs[0].status = "good";
    expect(readCultureZoneWater(snapshot, target).canWater).toBe(false);
  });

  it("ne relance pas un soin en cours ou déjà programmé", () => {
    const snapshot = fixture();
    snapshot.needs[0].pending = "scheduled";
    expect(readCultureZoneWater(snapshot, target)).toMatchObject({ alreadyPlanned: true, canWater: false, central: null });
    snapshot.needs[0].pending = null;
    snapshot.network.cycles = [{ id: "cycle", stationId: "cuve", zoneId: "est", status: "running",
      startsAt: "2026-12-04T08:00:00Z", endsAt: "2026-12-04T08:01:00Z", reason: null }];
    expect(readCultureZoneWater(snapshot, target)).toMatchObject({ alreadyPlanned: true, canWater: false, endsAt: "2026-12-04T08:01:00Z" });
  });

  it("laisse le choix manuel si la centrale n’a pas d’eau claire disponible", () => {
    for (const change of [{ status: "unpowered" }, { status: "cleaning" }, { status: "empty", remainingLitres: 0 }, { recipe: "nutrition" }, { remainingLitres: 3 }] as const) {
      const snapshot = fixture();
      Object.assign(snapshot.network.stations[0], change);
      expect(readCultureZoneWater(snapshot, target)).toMatchObject({ canWater: true, central: null, alternative: expect.any(String) });
    }
  });

  it("laisse le geste manuel pour ce seul bac pendant une coupure, même si sa cuve reste prête", () => {
    const snapshot = fixture();
    snapshot.network.zones[0].powerBlocked = true;
    snapshot.needs[0].pending = "scheduled";
    expect(readCultureZoneWater(snapshot,target)).toMatchObject({canWater:true,central:null,alternative:"Centrale hors tension pour ce bac."});
    snapshot.network.zones[0].powerBlocked = false;
    snapshot.needs[0].pending = null;
    expect(readCultureZoneWater(snapshot,target).central).toEqual({stationId:"cuve",litres:6});
  });

  it("ne permet de reprendre qu’une commande d’arrosage strictement pour cette zone", () => {
    const order = { action: "enqueue", zoneIds: ["est"], kind: "water", expectedQuoteKey: "devis", requestKey: "commande" } as const;
    expect(isCultureZoneWaterCommand(order, "est")).toBe(true);
    expect(isCultureZoneWaterCommand(order, "ouest")).toBe(false);
    expect(isCultureZoneWaterCommand({ ...order, zoneIds: ["est", "ouest"] }, "est")).toBe(false);
    expect(isCultureZoneWaterCommand({ ...order, kind: "nutrition" }, "est")).toBe(false);
  });

  it("ne confond pas le résultat d’une autre zone ou d’un passage antérieur avec le nouveau", () => {
    const before = fixture(), snapshot = fixture();
    snapshot.network.history = [{ id: "autre", at: snapshot.serverNow, stationId: "cuve", zoneId: "ouest", kind: "distributed", waterLitres: 6, inputDoses: 0, reason: null }];
    expect(readCultureWaterResult(snapshot, before, target, "cuve").tone).toBe("check");
    snapshot.network.history.unshift({ ...snapshot.network.history[0], id: "nouveau", zoneId: "est", kind: "blocked", reason: "Cuve vide" });
    expect(readCultureWaterResult(snapshot, before, target, "cuve")).toEqual({ tone: "error", message: "Cuve vide" });
    before.network.history = snapshot.network.history;
    expect(readCultureWaterResult(snapshot, before, target, "cuve").tone).toBe("check");
  });
});
