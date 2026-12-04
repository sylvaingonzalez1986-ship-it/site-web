import { describe, expect, it } from "vitest";
import { getKqHarvestBreakdown, advanceKqStage, startKqGame, getKqRunProjection } from "./kanab-quest-game";
import { publicKqIncidentRun, kqIncidentSector } from "./kanab-quest-incident-run";
import { kqSettledIncidentRuns, type KqLiveIncidentRun } from "./kanab-quest-incident-schedule";
import { createKqIncidentState, seedKqIncident, queueKqIncidentIntervention } from "./kanab-quest-incidents";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";
import { isKqRunSector } from "./kanab-quest-care-spatial";

function fixture(blocked = false) {
  const base = createKqWarehouseStarter();
  const zones = ["A", "B", "C"].map((id, i) => ({ ...base.zones[0], id, name: id, width: 1, height: 1, x: i * 2 + 1, y: 1 }));
  const plan = getKqWarehouseQuote({ ...base, zones }).nextState;
  if (blocked) plan.partitions = [{ id: "wall", axis: "y", x: 2, y: 0, length: 3 }];
  return zones.map(({ id }): KqLiveIncidentRun => {
    const state = startKqGame(500, { warehouse: getKqWarehouseRunSnapshot(plan, 0, id), careInvestigations: true });
    const simulation = id === "A" ? seedKqIncident(createKqIncidentState(1), { id: "a1", zoneId: "A", cause: "MITES", day: 1 })
      : createKqIncidentState(1);
    return { state: { ...state, incidentVersion: 1, incidentSimulation: simulation },
      id, updatedAt: "unchanged", plantedDay: 1, simulation };
  });
}
const slices = (runs: KqLiveIncidentRun[], day: number) => kqSettledIncidentRuns(runs, day);
describe("incidents des cultures indépendantes", () => {
  it("reconstruit une seule fois les mêmes journées à la reconnexion, sans toucher les zones non exposées", () => {
    const runs = fixture();
    const jumped = slices(runs, 6);
    expect(jumped.map(r => r.simulation.incidents.length)).toEqual([1, 1, 0]);
    const partial = slices(runs, 4);
    const replay = runs.map((r, i) => ({ ...r, simulation: partial[i].simulation }));
    const steps = slices(replay, 6);
    expect(steps.map(r => [r.simulation.day, r.simulation.incidents, r.simulation.interventions]))
      .toEqual(jumped.map(r => [r.simulation.day, r.simulation.incidents, r.simulation.interventions]));
    expect(jumped[1].simulation.recapFrom).toBe(1);
    expect(slices(replay, 4)).toEqual([]);
  });
  it("une cloison bloque la propagation et un semis tardif n’est pas ciblé rétroactivement", () => {
    const runs = fixture(true);
    expect(slices(runs, 6).map(r => r.simulation.incidents.length)).toEqual([1, 0, 0]);
    const plain = fixture();
    plain[1] = { ...plain[1], plantedDay: 6, simulation: createKqIncidentState(6) };
    expect(slices(plain, 6).map(r => r.simulation.incidents.length)).toEqual([1, 0, 0]);
  });
  it("ne transmet jamais la cause, sa source ou la simulation brute au joueur", () => {
    const runs = fixture();
    const updated = { ...runs[1].state, incidentSimulation: slices(runs, 6)[1].simulation };
    const publicState = publicKqIncidentRun(updated);
    expect(JSON.stringify(publicState)).not.toContain("incidentSimulation");
    expect(JSON.stringify(publicState.incidentView)).not.toMatch(/MITES|sourceId|cause/);
    expect(publicState.incidentView?.observations).toHaveLength(1);
    const cell = kqIncidentSector(updated, "a1");
    if (!cell) throw new Error("La zone de recette doit avoir une case d’incident.");
    expect(isKqRunSector(updated, cell)).toBe(true);
    expect(parseKqGameSave(encodeKqSave(updated))?.incidentSimulation).toEqual(updated.incidentSimulation);
  });
  it("la récolte utilise le rendement définitif une seule fois et conserve sa note après relecture", () => {
    const runs = fixture();
    const compare = (wait: number) => {
      const firstSlice = wait > 1 ? slices(runs, wait)[0].simulation : runs[0].simulation;
      const treated = queueKqIncidentIntervention(firstSlice, {
        id: "dose", incidentId: "a1", action: "CARE-PHYTOSEIULUS", roll: "critical",
      });
      const fromCare = (wait > 1 ? slices(runs, wait) : runs).map((r, i) => ({
        ...runs[i], simulation: i === 0 ? treated : r.simulation,
      }));
      const base = fromCare[0];
      const atHarvest = slices(fromCare, 9);
      const last = atHarvest[0].simulation;
      const state = { ...base.state, incidentSimulation: last, stageIndex: 5, phase: "resolved" as const, quality: 20 };
      const estimate = getKqRunProjection(state);
      const done = advanceKqStage(state);
      const breakdown = getKqHarvestBreakdown(publicKqIncidentRun(done));
      expect(breakdown.finalHarvestGrams).toBe(estimate.harvestGrams);
      expect(breakdown.finalQuality).toBe(estimate.projectedQuality);
      return { ...breakdown, zones: atHarvest.filter(r => r.simulation.incidents.length).length };
    };
    const early = compare(1), middle = compare(4), late = compare(6);
    if (process.env.KQ_INCIDENT_REVIEW) console.log("RECETTE", JSON.stringify([early,middle,late].map(r => ({
      harvestGrams: r.finalHarvestGrams, quality: r.finalQuality, zones: r.zones,
    }))));
    expect(early.zones).toBe(1);
    expect(late.zones).toBeGreaterThan(early.zones);
    expect(early.finalHarvestGrams).toBeGreaterThan(late.finalHarvestGrams);
    expect(early.finalQuality).toBeGreaterThan(late.finalQuality);
  });
});
