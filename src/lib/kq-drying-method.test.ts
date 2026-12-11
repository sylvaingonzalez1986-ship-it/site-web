import { describe, expect, it } from "vitest";
import { advanceKqStage, startKqGame, type KqGameState } from "./kanab-quest-game";
import type { KqFrozenDryingMethod } from "./kq-drying-method";
import { getKqInstalledDryingMethods, isKqFrozenDryingMethod } from "./kq-drying-method";

describe("manual postharvest methods", () => {
  it("only offers methods from the separated, configured room", () => {
    const serviceZones = [{ kind: "drying", deviceCode: "SJ-DRYIT90" }, { kind: "storage", deviceCode: "SIM-DRYING-03" }, { kind: "drying", deviceCode: "SIM-DRYING-02" }];
    expect(getKqInstalledDryingMethods({ postHarvestLayout: 1, dryingClimate: {}, serviceZones }))
      .toEqual(["net-dry-trim", "rack-wet-trim"]);
    expect(getKqInstalledDryingMethods({ postHarvestLayout: 1, dryingClimate: {}, serviceZones: serviceZones.slice(0, 2) }))
      .toEqual(["net-dry-trim"]);
    expect(getKqInstalledDryingMethods({ postHarvestLayout: 1, serviceZones })).toEqual([]);
  });

  it("preserves more aromas on net without magically adding them, and keeps yield and culture quality distinct", () => {
    const base = startKqGame(158);
    const previous = { ...base, stageIndex: 5, phase: "resolved", care: { ...base.care!, vitality: 75, terpenes: 76 } } as KqGameState;
    const method = { version: 1, code: "net-dry-trim", preparationMinutes: 0, dryingMinutes: 420, aromaLoss: 2, reservedGrams: 250, activeWh: 315 } satisfies KqFrozenDryingMethod;
    const rack: KqFrozenDryingMethod = { ...method, code: "rack-wet-trim", preparationMinutes: 30, dryingMinutes: 300, aromaLoss: 6, activeWh: 225 };
    expect(isKqFrozenDryingMethod(method)).toBe(true);
    expect(isKqFrozenDryingMethod(rack)).toBe(true);
    expect(isKqFrozenDryingMethod({ ...rack, aromaLoss: -1 })).toBe(false);
    const finish = (dryingMethod: KqFrozenDryingMethod) =>
      advanceKqStage({ ...previous, cultureCycle: { ...previous.cultureCycle, dryingMethod } as NonNullable<KqGameState["cultureCycle"]> });
    const onNet = finish(method), onRack = finish(rack);
    expect(onNet.care?.terpenes).toBe(74);
    expect(onRack.care?.terpenes).toBe(70);
    expect(onRack.harvestGrams).toEqual(onNet.harvestGrams);
    expect(onRack.quality).toEqual(onNet.quality);
    expect(onRack.care?.cannabinoidExpression).toEqual(onNet.care?.cannabinoidExpression);
    expect(advanceKqStage(onRack)).toEqual(onRack);
  });
});
