import { describe, expect, it } from "vitest";
import { KQ_STAGES, startKqGame, type KqGameState } from "./kanab-quest-game";
import { getKqHarvestMoment } from "./kanab-quest-harvest-moment";
import { getKqHarvestRestart, getKqRestartBudget } from "./kq-harvest-restart";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { KQ_MARKET_ROUTES } from "./kanab-quest-market";
import { getKqSaleVatCents } from "./kanab-quest-business";

const done = (changes: Partial<KqGameState> = {}): KqGameState => ({
  ...startKqGame(300), phase: "complete", harvestGrams: 20, quality: 4, ...changes,
});
const roll: KqGameState["history"][number] = {
  stage: KQ_STAGES[0],
  situation: "fixture", dice: [1, 1, 1], total: 0, target: 2, outcome: "failure", trait: "fixture",
};

describe("relance après une récolte", () => {
  it("does not interpret missing grams or an active cycle as a loss", () => {
    for (const state of [done({ harvestGrams: undefined }), startKqGame(300)]) {
      expect(getKqHarvestRestart(state, getKqHarvestMoment(state))).toBeNull();
    }
  });

  it("keeps a small real harvest distinct from a cycle without harvest", () => {
    for (const [grams, kind] of [[0, "empty"], [20, "quality"]] as const) {
      const state = done({ harvestGrams: grams });
      expect(getKqHarvestRestart(state, getKqHarvestMoment(state))).toEqual({ kind });
    }
  });

  it("does not interrupt a normal harvest or treat a newer tier like the old scale", () => {
    const normal = done({ quality: 8 }), artisanale = done({ quality: 7, harvestTierVersion: 2 });
    expect(getKqHarvestRestart(normal, getKqHarvestMoment(normal))).toBeNull();
    expect(getKqHarvestRestart(artisanale, getKqHarvestMoment(artisanale))).toEqual({ kind: "quality" });
  });

  it("uses the recorded yield reduction first, not an unexplained difference with the estimate", () => {
    const state = done({ history: [roll] });
    const moment = getKqHarvestMoment(state)!;
    expect(getKqHarvestRestart(state, moment)).toEqual({ kind: "roll", stageIndex: 0 });
    moment.rows[0].adjustments = [{ label: "Santé et incidents", grams: -14.2 }];
    expect(getKqHarvestRestart(state, moment)).toEqual({ kind: "health", gramsLost: 14.2 });
  });

  it("keeps a missed window separate from a failed roll", () => {
    const state = done({ history: [roll, { ...roll, expired: true }] });
    expect(getKqHarvestRestart(state, getKqHarvestMoment(state))).toEqual({ kind: "window", stageIndex: 1 });
  });

  it("uses the supplied cash without inventing a balance or imposing a launch gate", () => {
    expect(getKqRestartBudget(1600, 400, 5000)).toMatchObject({ committedCents: 2000, analysisCents: 4500, reserveCents: 6500, shortfallCents: 1500 });
    expect(getKqRestartBudget(1600, 400, 6500).shortfallCents).toBe(0);
    expect(getKqRestartBudget(1600, 400, undefined)).toMatchObject({ cashCents: null, shortfallCents: null });
    expect(getKqRestartBudget(1600, 400, -1000).shortfallCents).toBe(7500);
  });

  it("documents a poor starter cycle that a biomass sale alone cannot repay", () => {
    const run = getKqWarehouseRunSnapshot(createKqWarehouseStarter(), 1, "starter");
    const quote = getKqRestartBudget(run.energyCostCents, run.consumablesCostCents, undefined);
    const biomass = KQ_MARKET_ROUTES.find(route => route.code === "biomass")!;
    const gross = 20 * biomass.basePriceCentsPerProductGram;
    expect(gross - getKqSaleVatCents(gross, 0)).toBe(500);
    expect(quote.reserveCents).toBeGreaterThan(gross);
  });
});
