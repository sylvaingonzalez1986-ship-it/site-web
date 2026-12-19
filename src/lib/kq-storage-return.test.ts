import { describe, expect, it } from "vitest";
import { createKqCareState } from "./kanab-quest-care";
import { applyKqStorageToJury, changeKqStorageCapacity, createKqStorageLot, getKqStorageContainer, KQ_CURING_DURATION_MS, planKqStorageAllocation, projectKqStorageLot, type KqStorageContainerCode } from "./kanab-quest-storage";
import { KQ_STORAGE_RETURN_HOURS, projectKqStorageReturn } from "./kq-storage-return";

const now = Date.parse("2026-12-18T12:00:00Z");
const hour = 3_600_000;
function scenario(code: KqStorageContainerCode, juryScore = 6.50, speed = 3) {
  const started = now - KQ_CURING_DURATION_MS / speed;
  const cut = speed === 3 ? started - hour : Infinity;
  const quantity = Math.ceil(1000 / getKqStorageContainer(code)!.capacityUnits);
  const initial = createKqStorageLot({
    flowerId: "test", harvestedAt: new Date(started).toISOString(),
    baseline: { varietyCode: "TEST", juryScore, aroma: 90, care: createKqCareState() },
    capacity: planKqStorageAllocation({totalUnits: 1000, ownedContainers: { "GLASS-1L": 2 }, nowMs: started}),
    postHarvest: {dryingQualityBonus: 0, storageQualityBonus: 0, climateQualityBonus: 0, aromaRateFactor: 100, chemistryRateFactor: 100},
    preJury: true,
  });
  const judged = applyKqStorageToJury(initial, {aroma: 90}, now, cut).lot;
  const lot = changeKqStorageCapacity(judged, {
    ...judged.capacity!, allocations: [{ containerCode: code, quantity, storedUnits: 1000 }],
  }, now, cut);
  return { cut, initial, lot, started };
}

describe("projection des retours au Stockage", () => {
  it.each([
    ["GLASS-1L",18 * 60], ["GROVE-1LB",24 * 60 + 40], ["BOVEDA-1L",30 * 60],
    ["CVAULT-1LB",40 * 60 + 40], ["CANNATROL",72 * 60 + 40],
  ] as const)("situe exactement la perte du seuil pour %s", (code, minutes) => {
    const { cut, lot } = scenario(code);
    const before = structuredClone(lot);
    const forecast = projectKqStorageReturn(lot, now, 6.50, cut);
    const at = now + minutes * 60_000;
    expect(forecast.belowAt).toBe(new Date(at).toISOString());
    const score = (time: number) => projectKqStorageLot(lot, time, 6.50, cut).conditionScore;
    expect(score(at - 1)).toBe(6.50);
    expect(score(at)).toBeLessThan(6.50);
    for (const h of KQ_STORAGE_RETURN_HOURS) expect(forecast.scores[h]).toBe(score(now + h * hour));
    expect(forecast.scores[24]).toBe(code === "GLASS-1L" ? 6.46 : 6.50);
    expect(lot).toEqual(before);
  });
  it("utilise le calendrier serveur avant, pendant et après l’accélération", () => {
    const { lot } = scenario("GLASS-1L", 6.5, 1);
    expect(projectKqStorageReturn(lot, now, 6.5).belowAt).toBe(new Date(now + 54 * hour).toISOString());
    expect(projectKqStorageReturn(lot, now, 6.5, now + 6 * hour).belowAt).toBe(new Date(now + 22 * hour).toISOString());
    expect(projectKqStorageReturn(lot, now, 6.5, now).belowAt).toBe(new Date(now + 18 * hour).toISOString());
  });
  it("distingue sous le seuil, aucun franchissement en sept jours et affinage en cours", () => {
    const {lot, cut, started, initial} = scenario("GLASS-1L");
    expect(projectKqStorageReturn(lot, now, 6.49, cut).belowAt).toBe(new Date(now).toISOString());
    expect(projectKqStorageReturn(lot, now, 7, cut).belowAt).toBeNull();
    expect(projectKqStorageReturn(initial, started, 5, cut).belowAt).toBe(new Date(now).toISOString());
  });
});
