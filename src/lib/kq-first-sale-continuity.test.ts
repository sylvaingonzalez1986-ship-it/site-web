import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyKqReleveProductionAction as act, createKqReleveProduction, getKqReleveHarvests, suggestKqRelevePlan, type KqReleveProductionState } from "./kanab-quest-releve-production";
import { applyReleveCommerceRequest, createReleveCommerce, getReleveCommerceSnapshot, getReleveCommerceStorageSnapshot, type KqReleveCommerceState } from "./kanab-quest-releve-commerce";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";
import { canPerformKqBasicCare } from "./kanab-quest-care";
import { projectKqStorageLot } from "./kanab-quest-storage";

const reload = <T>(value: T): T => JSON.parse(JSON.stringify(value));
function newFarm(): KqReleveProductionState {
  let farm = createKqReleveProduction();
  expect(farm.warehouse.zones).toEqual([]);
  expect(farm.cashCents).toBe(200_000);
  expect(farm.game).toBeNull();
  farm = act(farm, { type: "draft", warehouse: suggestKqRelevePlan(farm) });
  farm = act(farm, { type: "reveal-buddie" });
  farm = act(farm, { type: "assign", zoneId: farm.draftWarehouse.zones[0].id, buddieCode: farm.ownedBuddies[0] });
  farm = act(farm, { type: "save-plan" });
  return act(farm, { type: "launch" });
}
function request(state: KqReleveCommerceState, body: Record<string, unknown>) {
  return applyReleveCommerceRequest(state, { path: "/api/arena/placard/commerce", method: "POST", body });
}
describe("Recette locale : un même lot, du semis au reçu", () => {
  it("reprend le dossier, affine sa récolte, conserve le lot exact et ne crédite la vente qu’une fois", () => {
    const handoff = process.env.KQ_FIRST_SALE_PROFILE_FILE;
    let farm = handoff ? JSON.parse(readFileSync(handoff, "utf8")) as KqReleveProductionState : newFarm();
    expect(farm.game?.phase).toBe("prepare");
    const runId = farm.game?.campaign?.leaderRunId;
    expect(runId).toBeTruthy();
    const installCash = farm.cashCents;
    let careCount = 0;
    for (let guard = 0; farm.game!.phase !== "complete" && guard < 30; guard++) {
      const current = farm.game!;
      if (current.phase === "resolved" && (current.care?.vitality ?? 100) < 70 && canPerformKqBasicCare(current).allowed) {
        farm = act(farm, { type: "basic-care" });
        careCount++;
      }
      farm = act(farm, { type: current.phase === "prepare" ? "roll" : current.phase === "rolled" ? "resolve" : "advance" });
      expect(parseKqGameSave(encodeKqSave(farm.game))?.campaign?.leaderRunId).toBe(runId);
      farm = reload(farm);
    }
    expect(farm.game).toMatchObject({ phase: "complete", harvestGrams: expect.any(Number) });
    expect(farm.game!.history.length).toBeGreaterThan(0);
    const [harvest] = getKqReleveHarvests(farm);
    const lotId = harvest.storage.flowerId, zoneId = harvest.zoneId;
    expect(harvest.game.harvestGrams).toBeGreaterThan(0);
    expect(projectKqStorageLot(harvest.storage, farm.clock).stage).not.toBe("ready");
    expect(() => act(farm, { type: "duel", zoneId })).toThrow("affinage");
    farm = act(reload(farm), { type: "mature" }); // Controlled fixture clock only.
    expect(farm.clock).toBe(Date.parse(harvest.storage.readyAt));
    farm = act(farm, { type: "duel", zoneId }); // The existing Relève training verdict.
    farm = act(reload(farm), { type: "verdict", zoneId });
    const checkedHarvests = getKqReleveHarvests(farm);
    let commerce = createReleveCommerce({ cashCents: farm.cashCents, clock: farm.clock, harvests: checkedHarvests, ledger: farm.ledger });
    expect(getReleveCommerceStorageSnapshot(commerce).lots[0]).toMatchObject({ flowerId: lotId, harvestGrams: harvest.game.harvestGrams, projection: { stage: "ready" } });
    const raw = getReleveCommerceSnapshot(commerce).rawLots.find(row => row.flowerId === lotId)!;
    const route = raw.options.find(row => row.route === "raw")!;
    expect(route.available).toBe(true);
    commerce = request(commerce, { action: "prepare", flowerId: lotId, route: "raw", expectedCostCents: route.market!.processingCostCents }).state;
    const stock = getReleveCommerceSnapshot(commerce).stocks.find(row => row.flowerId === lotId)!;
    expect(stock.originalUnits).toBe(Math.round(harvest.game.harvestGrams! * 10));
    const cashBefore = getReleveCommerceSnapshot(commerce).cashCents;
    const quoted = request(commerce, { action: "quote", stockId: stock.id, channel: "wholesale", policy: "advised", units: stock.remainingUnits });
    const offer = quoted.payload as { quoteId: string; offer: { payoutCents: number }; netPayoutCents: number };
    expect(getReleveCommerceSnapshot(quoted.state).cashCents).toBe(cashBefore);
    const sale = { action: "sell", quoteId: offer.quoteId, expectedPayoutCents: offer.offer.payoutCents, requestKey: "first-sale-fixture" };
    expect(() => request(quoted.state, { ...sale, expectedPayoutCents: offer.offer.payoutCents + 1 })).toThrow();
    const paid = request(reload(quoted.state), sale);
    expect(paid.payload).toMatchObject({ flowerId: lotId, payoutCents: offer.offer.payoutCents,
      netPayoutCents: offer.netPayoutCents, cashAfterCents: cashBefore + offer.netPayoutCents, remainingUnits: 0 });
    const saved = reload(paid.state), after = getReleveCommerceSnapshot(saved);
    expect(after.stocks.find(row => row.id === stock.id)?.remainingUnits ?? 0).toBe(0);
    expect(after.receipts.filter(row => row.action === "sell")).toHaveLength(1);
    const replay = request(saved, sale);
    expect(replay.state).toBe(saved);
    expect(replay.payload).toEqual(paid.payload); // The Relève transport returns its cached receipt verbatim.
    const facts = { browserHandoff: Boolean(handoff), installCash, careCount, runId, lotId, harvestGrams: harvest.game.harvestGrams,
      readyAt: harvest.storage.readyAt, cashBefore, sold: paid.payload, identicalReplay: true };
    if (process.env.KQ_FIRST_SALE_REPORT_FILE) writeFileSync(process.env.KQ_FIRST_SALE_REPORT_FILE, JSON.stringify(facts, null, 2));
    console.log(JSON.stringify(facts));
  });
});
