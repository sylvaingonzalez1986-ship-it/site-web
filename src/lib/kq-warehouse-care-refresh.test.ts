import { describe, expect, it } from "vitest";
import type { KqWarehouseCareSnapshot } from "./kanab-quest-warehouse-care";
import { getKqCareRefreshInterval } from "./kq-warehouse-care-refresh";

const now = Date.parse("2026-12-10T12:00:00Z");
const at = (ms: number) => new Date(now + ms).toISOString();
function state(nextAt: string | null = at(3000)): KqWarehouseCareSnapshot {
  return {
    serverNow: at(0), needs: [], missions: [],
    programs: [{zoneId:"a", stationId:"central", status:"scheduled", reason:null}],
    network: {
      cashCents:null, lineUnitsOwned:0, lineUnitsAvailable:0, linePriceCents:0, spareInjectors:0,
      nutritionDosesAvailable:0, nutritionStock: {"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},
      nutritionReserved: {"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},
      stations: [], cycles: [], history: [],
      zones:[{zoneId:"a",stationId:"central",route:null,lineUnits:1,requiredLineUnits:1,status:"connected",nextAt,
        programEnabled:true,programKind:"water",reason:null,lastNutritionAt:null,lastNutritionProduct:null}],
    },
  };
}

describe("rafraîchissement du reçu d'arrosage", () => {
  it("suit le passage du bac même sans échéance résumée par la centrale", () => {
    expect(getKqCareRefreshInterval(state())).toBe(3100);
    expect(getKqCareRefreshInterval(state(at(20)))).toBe(1000);
  });

  it("relit un passage arrivé à échéance sans boucle très rapide", () => {
    expect(getKqCareRefreshInterval(state(at(0)))).toBe(5000);
    expect(getKqCareRefreshInterval(state(at(-2000)))).toBe(5000);
  });

  it("ne traite ni programme suspendu, ni autre raccordement, ni ancien cycle comme une urgence", () => {
    const blocked=state(at(-1000));
    blocked.programs[0].status = "blocked";
    blocked.network.cycles.push({id:"old",stationId:"central",zoneId:"a",startsAt:at(-1000),endsAt:at(-100),status:"completed",reason:null});
    expect(getKqCareRefreshInterval(blocked)).toBe(60_000);
    const wrongStation=state();
    wrongStation.network.zones[0].stationId="elsewhere";
    expect(getKqCareRefreshInterval(wrongStation)).toBe(60_000);
  });

  it("prévoit le prochain passage manuel sans sonder rapidement une file déjà différée", () => {
    const manual = state(null);
    const visit = { id:"visit", orderId:"series", zoneId:"a", runId:"run", kind:"water", status:"queued",
      reason:null, startsAt:null, worksAt:null, endsAt:null } as const;
    manual.missions = [{...visit, plannedAt:at(4500)}];
    expect(getKqCareRefreshInterval(manual)).toBe(4600);
    manual.missions = [{...visit, plannedAt:at(-1000)}];
    expect(getKqCareRefreshInterval(manual)).toBe(60_000);
  });

  it("relit la fin du cycle en cours et conserve le contrôle périodique distant", () => {
    const running=state(at(120_000));
    expect(getKqCareRefreshInterval(running)).toBe(60_000);
    running.network.cycles.push({id:"running",stationId:"central",zoneId:"a",startsAt:at(-1000),endsAt:at(4500),status:"running",reason:null});
    expect(getKqCareRefreshInterval(running)).toBe(4600);
  });
});
