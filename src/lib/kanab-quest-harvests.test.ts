import { afterEach, describe, expect, it, vi } from "vitest";
import type { KqOfficialFlower, KqStorageSnapshot } from "./kanab-quest-api";
import { getKqJuryBlocker, getKqHarvestActions, getKqHarvestJuryCue, getKqHarvestJourney, getKqHarvestRows, getKqStorageHarvestOverview, isKqHarvestAtJury } from "./kanab-quest-harvests";
import { createKqOperationsLesson, getKqOperationsStorage } from "./kanab-quest-operations-lesson";
import { createKqStorageLot, planKqStorageAllocation, projectKqStorageLot } from "./kanab-quest-storage";

const now = Date.parse("2026-10-10T10:00:00Z");
const lesson = createKqOperationsLesson("warehouse");
function flower(id: string, status: KqOfficialFlower["status"]): KqOfficialFlower {
  return { id, runId: `run-${id}`, varietyCode: lesson.storage.lot.baseline.varietyCode, varietyName: id,
    trim: { status: "ready", totalGrams: null, completedGrams: null },
    quality: 70, stats: {}, traits: [], combos: [], status, storage: status === "available" ? snapshot().lots[1].projection : undefined, createdAt: new Date(now).toISOString(),
    queuedAt: null, lockedAt: null, burnedAt: null };
}
function snapshot(): KqStorageSnapshot {
  const lots = [{ id: "curing", age: 30, units: 500 }, { id: "ready", age: 420, units: 500 }, { id: "overflow", age: 30, units: 1800 }].map(({ id, age, units }) => {
    const started = now - age * 60_000;
    const raw = createKqStorageLot({ flowerId: id, harvestedAt: new Date(started).toISOString(),
      baseline: lesson.storage.lot.baseline,
      capacity: planKqStorageAllocation({ totalUnits: units, ownedContainers: { "GLASS-1L": 2 }, nowMs: started }),
    });
    return { flowerId: id, varietyName: id, harvestGrams: units / 10, flowerStatus: "burned", projection: projectKqStorageLot(raw, now), trim: { status: "ready" as const, totalGrams: null, completedGrams: null } };
  });
  return { ...getKqOperationsStorage(lesson), serverNow: new Date(now).toISOString(), lots };
}

afterEach(() => vi.useRealTimers());
describe("harvest navigation state", () => {
  it("puts unprotected surplus first and separates jury, active duel, queue, ready stock and curing", () => {
    const rows = getKqHarvestRows([flower("queued", "queued"), flower("jury", "available"), flower("locked", "locked")], snapshot());
    expect(rows.map(({ id, state }) => [id, state])).toEqual([
      ["overflow", "overflow"], ["jury", "jury"], ["locked", "duel"], ["queued", "queued"], ["ready", "ready"], ["curing", "curing"],
    ]);
    expect(rows.find(row => row.id === "locked")?.flower?.id).toBe("locked");
    expect(rows.find(row => row.id === "queued")?.flower?.id).toBe("queued");
  });

  it("keeps one harvest identity when the flower endpoint is older than storage", () => {
    const rows = getKqHarvestRows([flower("ready", "available"), flower("curing", "burned"), flower("sold", "burned")], snapshot());
    expect(rows.map(row => row.id)).toEqual(["overflow", "ready", "curing"]);
    expect(rows.find(row => row.id === "ready")?.lot?.flowerId).toBe("ready");
    expect(rows.find(row => row.id === "ready")?.flower).toBeUndefined();
  });

  it("keeps a dryer-only lot when flowers are unavailable, never duplicating a confirmed stored lot", () => {
    const transfer = { flowerId: "drying", varietyName: "Cherry Abacus", units: 270, readyAt: new Date(now + 60000).toISOString() };
    const storage = { ...snapshot(), dryingTransfers: [transfer, { ...transfer, flowerId: "ready" }] };
    const rows = getKqHarvestRows([], storage);
    expect(rows.filter(row => row.id === "drying")).toEqual([{ id: "drying", name: transfer.varietyName, state: "storage", drying: transfer }]);
    expect(rows.filter(row => row.id === "ready").map(row => row.state)).toEqual(["ready"]);
    const recovered = getKqHarvestRows([flower("drying", "available")], storage);
    expect(recovered.filter(row => row.id === "drying")).toHaveLength(1);
    expect(isKqHarvestAtJury(recovered.find(row => row.id === "drying")!)).toBe(false);
  });

  it("retains the available source during a partial API failure", () => {
    expect(getKqHarvestRows([flower("jury", "available")], null).map(row => row.id)).toEqual(["jury"]);
    expect(getKqHarvestRows([], snapshot()).map(row => row.id)).toEqual(["overflow", "ready", "curing"]);
    expect(getKqHarvestRows([], null)).toEqual([]);
  });

  it("uses the server projection without aging or modifying stock on the player's device", () => {
    const storage = snapshot(), before = structuredClone(storage);
    vi.useFakeTimers();vi.setSystemTime(new Date("2099-12-31T23:59:59Z"));
    expect(getKqHarvestRows([], storage).find(row => row.id === "curing")?.state).toBe("curing");
    expect(storage).toEqual(before);
  });

  it("keeps a harvest in curing before jury, then opens jury rather than commerce", () => {
    const storage = snapshot();
    storage.lots = storage.lots.slice(0, 2).map(lot => ({ ...lot, flowerStatus: "available" }));
    const rows = getKqHarvestRows([flower("curing", "available"), flower("ready", "available")], storage);
    expect(rows.map(row => [row.id, row.state])).toEqual([["ready", "jury"], ["curing", "curing"]]);
    expect(rows.filter(row => row.id === "ready")).toHaveLength(1);
    storage.lots[1].flowerStatus = "burned";
    expect(getKqHarvestRows([], storage).find(row => row.id === "ready")?.state).toBe("ready");
  });

  it("does not mark missing conservation as jury-ready, and retains a locked duel", () => {
    expect(getKqHarvestRows([{ ...flower("missing", "available"), storage: undefined }], null)[0].state).toBe("storage");
    expect(getKqHarvestRows([{ ...flower("curing", "available"), storage: snapshot().lots[0].projection }], null)[0].state).toBe("curing");
    const storage = snapshot();
    storage.lots = [{ ...storage.lots[1], flowerStatus: "locked" }];
    expect(getKqHarvestRows([], storage)[0].state).toBe("duel");
  });

  it("does not infer jury eligibility from maturity when the flower status is unknown", () => {
    const storage = snapshot();
    storage.lots = [{ ...storage.lots[1], flowerStatus: "unknown" }];
    expect(getKqHarvestRows([], storage)[0].state).toBe("storage");
  });

  it("does not infer jury eligibility from maturity when the flower status is unknown", () => {
    const storage = snapshot();
    storage.lots = [{ ...storage.lots[1], flowerStatus: "unknown" }];
    expect(getKqHarvestRows([], storage)[0].state).toBe("storage");
  });
});

describe("harvest actions follow the confirmed lot", () => {
  it.each(["available", "queued", "locked"])("retains jury access for %s despite priority surplus", status => {
    const storage = snapshot();
    const lot = storage.lots[2];
    lot.flowerStatus = status;
    lot.projection.stage = "ready";
    storage.lots = [lot];
    const row = getKqHarvestRows([], storage)[0];
    expect(row.state).toBe("overflow");
    expect(isKqHarvestAtJury(row)).toBe(true);
    expect(getKqHarvestActions(row)).toEqual([
      { destination: "storage", label: "Protéger le surplus" },
      ...(status === "available" ? [] : [{ destination: "arena", label: "Suivre le duel" }]),
    ]);
  });

  it("keeps curing before jury and offers no commerce before the verdict", () => {
    const storage = snapshot();
    storage.lots = [{ ...storage.lots[0], flowerStatus: "available" }];
    const row = getKqHarvestRows([], storage)[0];
    expect(isKqHarvestAtJury(row)).toBe(false);
    expect(getKqHarvestActions(row)).toEqual([{ destination: "storage", label: "Gérer le stockage" }]);
  });

  it("opens the sales inventory for a confirmed empty bulk lot without claiming it is sold", () => {
    const storage = snapshot();
    const lot = storage.lots[1];
    Object.assign(lot.projection.capacity!, { totalUnits: 0, protectedUnits: 0, overflowUnits: 0 });
    storage.lots = [lot];
    const row = getKqHarvestRows([], storage)[0];
    expect(row.state).toBe("empty");
    expect(getKqHarvestActions(row)).toEqual([{ destination: "market", section: "dashboard", label: "Voir mon stock en vente" }]);
  });

  it.each([undefined, NaN, -1, Infinity])("does not offer a sale or empty-stock route for an unknown quantity (%s)", totalUnits => {
    const storage = snapshot();
    storage.lots = [storage.lots[1]];
    Object.assign(storage.lots[0].projection.capacity!, { totalUnits });
    const row = getKqHarvestRows([], storage)[0];
    expect(row.state).toBe("storage");
    expect(getKqHarvestActions(row)).toEqual([{ destination: "storage", label: "Vérifier le stockage" }]);
  });

  it("does not describe an unrecognized phase as curing or sellable", () => {
    const storage = snapshot();
    storage.lots = [storage.lots[1]];
    Object.assign(storage.lots[0].projection, { stage: "unknown" });
    expect(getKqHarvestRows([], storage)[0].state).toBe("storage");
  });
});

describe("storage's next useful lot", () => {
  it("keeps surplus first, then mature lots, then the earliest server maturity without changing the snapshot", () => {
    const storage = snapshot();
    const sooner = structuredClone(storage.lots[0]);
    sooner.flowerId = "sooner";
    sooner.projection.readyAt = new Date(now + 60_000).toISOString();
    storage.lots.push(sooner);
    const before = structuredClone(storage);
    const result = getKqStorageHarvestOverview(storage);
    expect(result.lots.map(lot => lot.flowerId)).toEqual(["overflow", "ready", "sooner", "curing"]);
    expect(result.advice).toMatchObject({ kind: "overflow", lot: { flowerId: "overflow" }, readyAt: null });
    expect(storage).toEqual(before);
  });

  it("puts the earliest existing overflow deadline first and retains the original server offer", () => {
    const storage = snapshot();
    const sooner = structuredClone(storage.lots[2]);
    sooner.flowerId = "earlier-overflow";
    sooner.projection.capacity!.overflowDeadlineAt = new Date(now + 1_000).toISOString();
    storage.lots.push(sooner);
    const result = getKqStorageHarvestOverview(storage);
    expect(result.lots.slice(0, 2).map(lot => lot.flowerId)).toEqual(["earlier-overflow", "overflow"]);
    expect(result.advice?.lot).toBe(sooner);
  });

  it("gives an exact next maturity while leaving an available mature lot the first choice", () => {
    const storage = snapshot();
    storage.lots = storage.lots.filter(lot => lot.flowerId !== "overflow");
    expect(getKqStorageHarvestOverview(storage).advice?.kind).toBe("ready");
    storage.lots = storage.lots.filter(lot => lot.flowerId !== "ready");
    vi.useFakeTimers(); vi.setSystemTime(new Date("2099-12-31T23:59:59Z"));
    expect(getKqStorageHarvestOverview(storage).advice).toMatchObject({
      kind: "curing", lot: { flowerId: "curing" }, readyAt: storage.lots[0].projection.readyAt,
    });
  });

  it("requires a fresh server phase even when a maturity date has passed", () => {
    const storage = snapshot();
    storage.lots = [storage.lots[0]];
    storage.lots[0].projection.readyAt = new Date(now - 1).toISOString();
    expect(getKqStorageHarvestOverview(storage).advice).toMatchObject({ kind: "refresh", readyAt: null });
    storage.lots[0].projection.stage = "ready";
    expect(getKqStorageHarvestOverview(storage).advice?.kind).toBe("ready");
  });

  it("does not invent availability from missing capacity, dates, an empty stock or an unavailable clock", () => {
    expect(getKqStorageHarvestOverview(null)).toEqual({ lots: [], advice: null });
    const storage = snapshot();
    storage.lots = [storage.lots[1]];
    storage.lots[0].projection.capacity = undefined;
    expect(getKqStorageHarvestOverview(storage).advice?.kind).toBe("refresh");
    storage.lots[0].projection.stage = "curing";
    storage.lots[0].projection.readyAt = "invalid";
    expect(getKqStorageHarvestOverview(storage).advice?.kind).toBe("refresh");
    storage.serverNow = "invalid";
    expect(getKqStorageHarvestOverview(storage).advice).toBeNull();
    storage.lots = [];
    expect(getKqStorageHarvestOverview(storage)).toEqual({ lots: [], advice: null });
  });

  it("sorts unknown dates last and preserves the order of equally dated lots", () => {
    const storage = snapshot();
    const unknown = structuredClone(storage.lots[0]); unknown.flowerId = "unknown"; unknown.projection.readyAt = "invalid";
    const sameTime = structuredClone(storage.lots[0]); sameTime.flowerId = "same-time";
    storage.lots = [unknown, storage.lots[0], sameTime];
    expect(getKqStorageHarvestOverview(storage).lots.map(lot => lot.flowerId)).toEqual(["curing", "same-time", "unknown"]);
  });
});

describe("indications de la récolte au jury", () => {
  it("affiche l’heure de fin annoncée et propose le trim sans débloquer le jury", () => {
    const data = snapshot();
    const lot = { ...data.lots[0], flowerStatus: "available", trim: { status: "required" as const, totalGrams: 50, completedGrams: 0 } };
    data.lots = [lot];
    const row = getKqHarvestRows([], data)[0];
    const cue = getKqHarvestJuryCue(row, data.serverNow);
    expect(cue?.date).toBe(lot.projection.readyAt);
    expect(cue?.message).toContain("retirer les petites feuilles");
    expect(getKqHarvestActions(row)[0].destination).toBe("trim");
    expect(getKqHarvestActions(row).some(a => a.destination === "arena")).toBe(false);
  });

  it("demande la confirmation du jeu après l’heure prévue et garde le jury fermé", () => {
    const data = snapshot();
    data.lots = [{ ...data.lots[0], flowerStatus: "available" }];
    const row = getKqHarvestRows([], data)[0];
    expect(getKqHarvestJuryCue(row, data.lots[0].projection.readyAt)).toMatchObject({ date: null, message: expect.stringContaining("encore confirmer") });
    expect(isKqHarvestAtJury(row)).toBe(false);
  });

  it("ne donne accès au jury que sur le bon lot, avec affinage et trim confirmés", () => {
    const data = snapshot();
    const ready = { ...data.lots[1], flowerStatus: "available" };
    data.lots = [ready, { ...ready, flowerId: "autre-lot", trim: { status: "unknown", totalGrams: null, completedGrams: null } }];
    const rows = getKqHarvestRows([], data);
    const find = (id: string) => rows.find(row => row.id === id)!;
    expect(getKqHarvestJuryCue(find("ready"))?.message).toContain("Tu gardes ton stock");
    expect(getKqHarvestActions(find("ready"))[0].destination).toBe("storage");
    expect(getKqHarvestJuryCue(find("autre-lot"))?.message).toContain("confirmer le trim");
    expect(getKqHarvestActions(find("autre-lot")).some(a => a.destination === "arena")).toBe(false);
  });
});


describe("une étape et une action par lot", () => {
  it("affiche l’échéance du surplus sans substituer la vente au rangement", () => {
    const data = snapshot();
    const row = getKqHarvestRows([], data)[0];
    const cue = getKqHarvestJourney(row, data.serverNow);
    expect(cue).toMatchObject({
      state: "Surplus à protéger", primary: { destination: "storage" },
      deadline: { label: "Échéance du surplus", value: row.lot?.projection.capacity?.overflowDeadlineAt },
    });
    expect(cue.alternatives).toContainEqual({ destination: "market", section: "sales", label: "Voir l’offre grossiste" });
  });

  it("utilise la date serveur, sans débloquer le jury à l’heure estimée", () => {
    const data = snapshot();
    const [lot] = data.lots;
    data.lots = [{ ...lot, flowerStatus: "available" }];
    const [row] = getKqHarvestRows([], data);
    vi.useFakeTimers(); vi.setSystemTime(new Date("2099-12-31T23:59:59Z"));
    expect(getKqHarvestJourney(row, data.serverNow)).toMatchObject({
      primary: { destination: "storage", label: "Suivre l’affinage" }, deadline: { value: lot.projection.readyAt },
    });
    expect(getKqHarvestJourney(row, lot.projection.readyAt)).toMatchObject({
      primary: { destination: "storage", label: "Vérifier l’affinage" }, reason: "La fin de l’affinage reste à confirmer.", deadline: null,
    });
  });

  it("recommande le trim pendant l’attente s’il est confirmé comme nécessaire", () => {
    const data = snapshot();
    const [lot] = data.lots;
    data.lots = [{ ...lot, flowerStatus: "available", trim: { status: "required", completedGrams: 0, totalGrams: 50 } }];
    const [row] = getKqHarvestRows([], data);
    expect(getKqHarvestJourney(row, data.serverNow)).toMatchObject({
      primary: { destination: "trim" }, deadline: { value: lot.projection.readyAt },
    });
  });

  it("fait vérifier le stockage manquant avant de suggérer le trim comme action principale", () => {
    const [row] = getKqHarvestRows([{ ...flower("missing", "available"), trim: undefined, storage: undefined }], null);
    expect(getKqHarvestJourney(row)).toMatchObject({ primary: { destination: "storage" }, alternatives: [{ destination: "trim" }] });
  });
});

describe("an empty jury list", () => {
  it("explains the next step for an ungraded lot, never suggesting one with a verdict", () => {
    const data = snapshot();
    expect(getKqJuryBlocker(getKqHarvestRows([], data), data.serverNow)).toBeUndefined();
    data.lots[0].flowerStatus = "available";
    expect(getKqJuryBlocker(getKqHarvestRows([], data), data.serverNow)?.id).toBe("curing");
    data.lots[2].flowerStatus = "available";
    expect(getKqJuryBlocker(getKqHarvestRows([], data), data.serverNow)?.id).toBe("overflow");
  });
  it("offers a transfer before a lot that is still drying", () => {
    const data = snapshot();
    data.dryingTransfers = [1,-1].map(delay => ({ flowerId: "lot" + delay, units: 270, readyAt: new Date(now + delay * 60000).toISOString(), varietyName:"Essai" }));
    expect(getKqJuryBlocker(getKqHarvestRows([], data), data.serverNow)?.id).toBe("lot-1");
    expect(getKqJuryBlocker([], data.serverNow)).toBeUndefined();
  });
});
