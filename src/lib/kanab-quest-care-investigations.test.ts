import { describe, expect, it } from "vitest";
import { applyKqCareProduct, canApplyKqCareProduct, resolveKqCareStage } from "./kanab-quest-care";
import { getKqRoomCare } from "./kanab-quest-care-presentation";
import { getKqSituation, startKqGame } from "./kanab-quest-game";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { getKqCareSectors } from "./kanab-quest-care-spatial";
import { searchKqFieldGuide } from "./kanab-quest-care-guide";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";

function crop(investigation: boolean) {
  const base = createKqWarehouseStarter();
  const funded = getKqWarehouseQuote({ ...base, zones: [
    { ...base.zones[0], id: "A", name: "A", width: 2, height: 2 },
  ] }).nextState;
  const warehouse = getKqWarehouseRunSnapshot(funded, 0, "A");
  const state = startKqGame(442, { warehouse, careInvestigations: investigation });
  state.stageIndex = 3;
  const target = getKqCareSectors(state)[0];
  const neighbor = getKqCareSectors(state)[1];
  state.care!.problems = [{ code: "MAGNESIUM", status: "confirmed", severity: 1, trend: "stable", appearedAt: 3, variant: 0,
    plants: [{ ...target, slot: 0, severity: 1 }, { ...neighbor, slot: 0, severity: 1 }] }];
  return {state, target, neighbor};
}

describe("enquêtes sur la santé", () => {
  it("n’ajoute pas le nouveau régime aux sauvegardes historiques", () => {
    const { state, target } = crop(false);
    expect(canApplyKqCareProduct(state, "CARE-PHYTOSEIULUS", target).allowed).toBe(false);
    expect(getKqRoomCare(3, state.care!, "A").observations).toMatchObject([{ label: "Carence en magnésium" }]);
    expect(parseKqGameSave(encodeKqSave(startKqGame(21)))?.care?.investigationVersion).toBeUndefined();
    expect(parseKqGameSave(encodeKqSave(startKqGame(21, {careInvestigations: true})))?.care?.investigationVersion).toBe(1);
  });

  it("cache le diagnostic, autorise un mauvais choix sans indiquer la réponse, et ne touche que la case traitée", () => {
    const { state, target, neighbor } = crop(true);
    expect(getKqRoomCare(3, state.care!, "A")).toMatchObject({ observations: [{ status: "suspected" }],
      affectedPlants: [{ label: "Signes à examiner" }, { label: "Signes à examiner" }] });
    const applied = applyKqCareProduct(state, "CARE-IRON", target);
    expect(applied).not.toBe(state);
    expect(canApplyKqCareProduct(applied, "CARE-ORGANIC-FEED", target).allowed).toBe(false);
    expect(canApplyKqCareProduct({ ...state, phase: "rolled" }, "CARE-IRON", target).allowed).toBe(false);
    const situation = getKqSituation(state);
    const care = resolveKqCareStage(applied, situation, "critical", true)!;
    const witness = resolveKqCareStage(state, situation, "critical", true)!;
    expect(care.problems[0].plants).toEqual([{ ...target, slot: 0, severity: 2 }, { ...neighbor, slot: 0, severity: 1 }]);
    expect(witness.problems[0].plants?.every(plant => plant.severity === 1)).toBe(true);
    expect(care.yieldLossPercent).toBeGreaterThan(witness.yieldLossPercent);
    expect(care.history.at(-1)?.message).toContain("l’intervention ne traite pas la cause");
  });

  it("permet de comparer les fiches par symptôme sans présélection", () => {
    const cards = searchKqFieldGuide("nervures");
    expect(cards.map(item => item.title)).toEqual(expect.arrayContaining(["Carence en fer", "Carence en magnésium"]));
    expect(searchKqFieldGuide("").filter(item => item.family === "Carences")).toHaveLength(6);
  });
});
