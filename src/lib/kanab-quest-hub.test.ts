import { describe, expect, it } from "vitest";
import { getKqPlacardNextAction, getKqPlacardResume, type KqPlacardResumeStorage } from "@/lib/kanab-quest-hub";
import type { KqPlayerWorkAvailability } from "./kanab-quest-player-work";

describe("Kanab Quest hub next action", () => {
  it("explains required trim before jury access without requiring employees", () => {
    const pending = { activeRun: false, readyLotCount: 0, availableFlowerCount: 2, curingFlowerCount: 1, trimFlowerCount: 1, equipmentGoalAffordable: false };
    expect(getKqPlacardNextAction(pending)).toMatchObject({ destination: "workshop", title: "1 lot à trimmer", buttonLabel: "Faire le trim", href: "/arene/placard?view=workshop&section=processing&workshop=trim" });
    expect(getKqPlacardNextAction(pending).description).toContain("toi-même");
    expect(getKqPlacardNextAction({ ...pending, trimFlowerCount: 0 }).destination).toBe("storage");
    expect(getKqPlacardNextAction({ ...pending, activeRun: true }).destination).toBe("game");
  });
  it("sends unready flowers to storage while preserving completed-lot and jury priorities", () => {
    const pending = { activeRun: false, readyLotCount: 0, availableFlowerCount: 0, curingFlowerCount: 2, equipmentGoalAffordable: true };
    expect(getKqPlacardNextAction(pending)).toMatchObject({ destination: "storage", buttonLabel: "Ouvrir le stockage" });
    expect(getKqPlacardNextAction(pending).description).toContain("2 lots sont en affinage");
    expect(getKqPlacardNextAction({ ...pending, curingFlowerCount: 1 }).description).toContain("1 lot est en affinage");
    expect(getKqPlacardNextAction({ ...pending, availableFlowerCount: 1 }).destination).toBe("storage");
    expect(getKqPlacardNextAction({ ...pending, readyLotCount: 1 }).destination).toBe("market");
    expect(getKqPlacardNextAction({ ...pending, activeRun: true }).destination).toBe("game");
  });
  it("prioritizes the open gameplay loop before optional spending", () => {
    expect(getKqPlacardNextAction({ activeRun: true, readyLotCount: 2, availableFlowerCount: 1, equipmentGoalAffordable: true }).destination).toBe("game");
    expect(getKqPlacardNextAction({ activeRun: false, readyLotCount: 2, availableFlowerCount: 1, equipmentGoalAffordable: true }).destination).toBe("market");
    expect(getKqPlacardNextAction({ activeRun: false, readyLotCount: 0, availableFlowerCount: 1, equipmentGoalAffordable: true }).destination).toBe("storage");
    expect(getKqPlacardNextAction({ activeRun: false, readyLotCount: 0, availableFlowerCount: 0, equipmentGoalAffordable: true }).destination).toBe("game");
    expect(getKqPlacardNextAction({ activeRun: false, readyLotCount: 0, availableFlowerCount: 0, equipmentGoalAffordable: false }).destination).toBe("game");
  });

  it("pluralizes pending lots and flowers", () => {
    expect(getKqPlacardNextAction({ activeRun: false, readyLotCount: 1, availableFlowerCount: 0, equipmentGoalAffordable: false }).title).toBe("1 lot prêt à vendre");
    expect(getKqPlacardNextAction({ activeRun: false, readyLotCount: 3, availableFlowerCount: 0, equipmentGoalAffordable: false }).title).toBe("3 lots prêts à vendre");
    expect(getKqPlacardNextAction({ activeRun: false, readyLotCount: 0, availableFlowerCount: 2, equipmentGoalAffordable: false }).description).toContain("2 lots sont prêts");
  });
});

const idle = { activeRun: false, readyLotCount: 0, availableFlowerCount: 0, curingFlowerCount: 0 };
const stored = (overflowUnits = 0, readyAt = "2026-10-29T16:30:00.000Z"): KqPlacardResumeStorage["lots"][number] => ({
  flowerStatus: "available", projection: { stage: "curing", readyAt,
    capacity: { overflowUnits, overflowDeadlineAt: "2026-10-29T13:00:00.000Z" } },
});
const storage = (...lots: KqPlacardResumeStorage["lots"][number][]): KqPlacardResumeStorage => ({ serverNow: "2026-10-29T12:00:00.000Z", lots });

const allowance = (remainingHours: number): KqPlayerWorkAvailability => ({ status: "ready", serverNow: "2026-11-07T12:00:00Z",
  workday: { day: 1, usedHours: 12 - remainingHours, remainingHours, dailyHours: 12, nextDayAt: "2026-11-07T16:00:00Z" } });

describe("Quartier shared working hours", () => {
  it("keeps a new culture available at 12 h", () => {
    expect(getKqPlacardResume(idle, storage(), undefined, allowance(12))).toMatchObject({ kind: "new-culture", tone: "ready", workNotice: null });
  });
  it.each([idle, { ...idle, activeRun: true }, { ...idle, trimFlowerCount: 1 }, { ...idle, readyLotCount: 1 }])("offers free planning when all hours are used or reserved: %o", snapshot => {
    const result = getKqPlacardResume(snapshot, storage(), undefined, allowance(0));
    expect(result).toMatchObject({ kind: "workday", tone: "waiting", primary: { destination: "staff", buttonLabel: "Voir mon planning" } });
    expect(result.workNotice).toContain("0 h disponible");
    expect(result.workNotice).toContain("17:00");
    expect(result.workNotice).toContain("réservées");
  });
  it("allows free preparation at half an hour while explaining the launch cost", () => {
    const result = getKqPlacardResume(idle, storage(), undefined, allowance(0.5));
    expect(result).toMatchObject({ kind: "new-culture", tone: "waiting", primary: { destination: "game", buttonLabel: "Ouvrir mon bac" } });
    expect(result.primary!.description).toContain("1 h");
    expect(result.workNotice).toContain("0,5 h");
  });
  it.each([{ ...idle, activeRun: true }, { ...idle, readyLotCount: 1 }, { ...idle, trimFlowerCount: 1 }])("retains half-hour activities: %o", snapshot => {
    expect(getKqPlacardResume(snapshot, storage(), undefined, allowance(0.5)).tone).toBe("ready");
  });
  it("keeps the jury accessible and overflow urgent at zero hours", () => {
    expect(getKqPlacardResume({ ...idle, availableFlowerCount: 1 }, storage(), undefined, allowance(0)).kind).toBe("jury");
    expect(getKqPlacardResume(idle, storage(stored(500)), undefined, allowance(0))).toMatchObject({ kind: "storage", tone: "attention", workNotice: expect.stringContaining("0 h disponible") });
  });
  it.each(["loading", "unavailable"] as const)("does not turn %s hours into zero or promise a launch", status => {
    const result = getKqPlacardResume(idle, storage(), undefined, { status });
    expect(result).toMatchObject({ kind: "new-culture", tone: "unknown", primary: { title: "Prépare ta prochaine culture" } });
    expect(result.workNotice).not.toContain("0 h");
  });
  it("waits for renewed server evidence rather than resetting from a local date", () => {
    const previous = allowance(0);
    if (previous.status !== "ready") throw new Error("fixture");
    previous.serverNow = previous.workday.nextDayAt;
    expect(getKqPlacardResume(idle, storage(), undefined, previous).tone).toBe("unknown");
    expect(getKqPlacardResume(idle, storage(), undefined, allowance(12)).tone).toBe("ready");
  });
});

describe("Quartier resume priorities", () => {
  it("offers trim as the next action and keeps it accessible alongside an active culture", () => {
    const pending = { ...idle, trimFlowerCount: 2, availableFlowerCount: 1, curingFlowerCount: 1 };
    expect(getKqPlacardResume(pending, storage(stored()))).toMatchObject({ kind: "trim", tone: "ready", primary: { destination: "workshop", href: "/arene/placard?view=workshop&section=processing&workshop=trim" } });
    const active = getKqPlacardResume({ ...pending, activeRun: true }, storage(stored()));
    expect(active.kind).toBe("culture");
    expect(active.factActions[0]).toMatchObject({ id: "trim-required", href: "/arene/placard?view=workshop&section=processing&workshop=trim", destination: "workshop" });
    expect(active.facts[0]).toBe("2 lots à trimmer avant le jury.");
  });
  it("puts confirmed exposed stock before a playable culture or ready activities, with at most two secondary facts", () => {
    const summary = getKqPlacardResume({ ...idle, activeRun: true, readyLotCount: 3, availableFlowerCount: 2 }, storage(stored(1250), stored(500)));
    expect(summary).toMatchObject({ kind: "storage", tone: "attention", primary: { destination: "storage", title: "175 g sans contenant" } });
    expect(summary.primary!.description).toContain("équivalent fleurs");
    expect(summary.primary!.description).toContain("14:00");
    expect(summary.facts).toHaveLength(2);
    expect(summary.facts[0]).toContain("culture sauvegardée");
    expect(summary.facts[1]).toContain("3 lots prêts à vendre");
    expect(summary.additionalFacts).toEqual([expect.stringContaining("2 lots prêts"), expect.stringContaining("affinage")]);
    expect(summary.factActions.find(action => action.id === "jury")).toMatchObject({ destination: "harvests", options: {harvestSection:"storage"} });
    expect(summary.factActions.find(action => action.id === "ready-lots")).toMatchObject({ destination: "market", options: { marketSection: "sales" } });
    expect(summary.factActions.find(action => action.id === "curing")).toMatchObject({ destination: "workshop", options: { warehouseSection: "storage" } });
  });

  it("keeps confirmed exposure visible when equipment data cannot be read", () => {
    const summary = getKqPlacardResume(null, storage(stored(1250)));
    expect(summary.kind).toBe("storage");
    expect(summary.facts[0]).toContain("indisponible");
  });

  it("retains missing-source information and every known activity in a busy summary", () => {
    const result = getKqPlacardResume({ ...idle, activeRun: true, readyLotCount: 3, availableFlowerCount: 2, trimFlowerCount: 1 }, null, { finance: null, sales: null, loading: false });
    const allFacts = [...result.facts, ...result.additionalFacts];
    expect(result.kind).toBe("culture");
    expect(result.facts).toHaveLength(2);
    expect(allFacts).toEqual(expect.arrayContaining([expect.stringContaining("trimmer"), expect.stringContaining("rangement"), expect.stringContaining("3 lots"), expect.stringContaining("2 lots prêts"), expect.stringContaining("factures et des ventes")]));
    expect(new Set(allFacts).size).toBe(allFacts.length);
    expect(result.canRefreshAttention).toBe(true);
    expect(result.factActions.map(action => action.id)).toEqual(["trim-required", "ready-lots", "jury"]);
    expect(getKqPlacardResume(null, null).factActions).toEqual([]);
    expect(getKqPlacardResume(idle, storage()).additionalFacts).toEqual([]);
  });

  it("does not announce an automatic sale when that lot explicitly disables it", () => {
    const lot = stored(100);
    lot.projection.capacity!.automaticOverflowSale = false;
    expect(getKqPlacardResume(idle, storage(lot)).primary!.description).not.toContain("vente automatique");
  });

  it("presents protected curing as automatic waiting with the earliest actual completion time", () => {
    const summary = getKqPlacardResume({ ...idle, curingFlowerCount: 2 }, storage(stored(0, "2026-10-29T18:00:00.000Z"), stored()));
    expect(summary).toMatchObject({ kind: "curing", tone: "waiting", primary: { buttonLabel: "Voir l’affinage" } });
    expect(summary.primary!.description).toContain("Ces lots sont rangés");
    expect(summary.primary!.description).toContain("Premier lot prêt le 29 octobre à 17:30");
    expect(summary.primary!.description).not.toMatch(/6 heures|Protège/);
  });

  it.each(["missing-storage", "missing-capacity", "missing-lot", "inconsistent-count", "stale-clock"] as const)("does not claim safe waiting from %s", reason => {
    const snapshot = { ...idle, curingFlowerCount: reason === "inconsistent-count" ? 0 : 1 };
    const value = reason === "missing-storage" ? null : reason === "missing-lot" ? storage() : storage(stored());
    if (reason === "missing-capacity") delete value!.lots[0].projection.capacity;
    if (reason === "stale-clock") value!.serverNow = "2026-10-29T20:00:00.000Z";
    const summary = getKqPlacardResume(snapshot, value);
    expect(summary).toMatchObject({ kind: "curing", tone: "unknown", primary: { buttonLabel: "Vérifier le stockage" } });
    if (reason === "missing-capacity") {
      expect(summary.primary!.description).toContain("Le rangement reste à vérifier");
      expect(summary.primary!.description).toContain("17:30");
    } else expect(summary.primary!.description).toContain("ne sont pas confirmés");
    expect(summary.primary!.description).not.toContain("sont rangés");
  });

  it("never promotes a flower to the jury from its local storage clock alone", () => {
    const lot = stored(); lot.projection.stage = "ready";
    const pending = { ...idle, curingFlowerCount: 1 };
    expect(getKqPlacardResume(pending, storage(lot)).kind).toBe("curing");
    expect(getKqPlacardResume({ ...pending, availableFlowerCount: 1 }, storage(lot))).toMatchObject({ kind: "jury", tone: "ready", primary: { destination: "storage" } });
  });

  it("keeps safe waiting secondary to an active culture and distinguishes unreadable storage", () => {
    const active = { ...idle, activeRun: true, curingFlowerCount: 1 };
    expect(getKqPlacardResume(active, storage(stored()))).toMatchObject({ kind: "culture", tone: "ready", facts: [expect.stringContaining("Affinage automatique")] });
    expect(getKqPlacardResume(active, null).facts[0]).toContain("n’a pas pu être vérifié");
    expect(getKqPlacardResume(null, null)).toMatchObject({ kind: "unknown", tone: "unknown", primary: null });
  });
});

it("opens the exposed lot directly only when one lot is flagged", () => {
  const exposed = { ...stored(350), flowerId: "lot-expose" };
  expect(getKqPlacardResume(idle, storage(stored(0), exposed)).primary?.options?.flowerId).toBe("lot-expose");
  expect(getKqPlacardResume(idle, storage(exposed, { ...stored(50), flowerId: "second" })).primary?.options).toBeUndefined();
});

 it("targets the unique pending jury lot and never another evaluated one",()=>{
 const ready={...stored(),flowerId:"pending",projection:{...stored().projection,stage:"ready" as const}};
 const observed={...ready,flowerId:"evaluated",individualJury:{scoreTenths:83}};
 const r=getKqPlacardResume({...idle,availableFlowerCount:1},storage(ready,observed));
 expect(r.primary).toMatchObject({destination:"storage",options:{flowerId:"pending"},buttonLabel:"Présenter au jury"});
 expect(getKqPlacardResume({...idle,readyLotCount:1},storage(observed)).primary).toMatchObject({destination:"market"});
 });

describe("a crop still in the dryer after the bed has been released", () => {
  const dried = {flowerId: "first", varietyName:"Essai", units:700, readyAt:"2026-10-29T11:00:00Z"};
  const later = {...dried,flowerId:"later",readyAt:"2026-10-29T13:00:00Z"};
  const data = {...storage(), dryingTransfers:[later,dried], capacity:{freeUnits:500}};
  it("names the shortage and only opens storage for that specific lot", () => {
    expect(getKqPlacardResume(idle,data)).toMatchObject({kind:"drying",tone:"attention",primary:{
      title:"Il manque 20 g de place",options:{warehouseSection:"storage",capacityForDryingLot:"first"}}});
    expect(getKqPlacardResume(idle,{...data,capacity:{freeUnits:700}})).toMatchObject({kind:"drying",tone:"ready",
      primary:{title:"70 g à transférer", options:{warehouseSection:"drying",flowerId:"first"}}});
  });
  it("keeps a wait or unknown capacity distinct from a confirmed shortage", () => {
    expect(getKqPlacardResume(idle,{...data,dryingTransfers:[later]})).toMatchObject({tone:"waiting",primary:{title:"Ta récolte sèche"}});
    expect(getKqPlacardResume(idle,{...data,capacity:undefined})).toMatchObject({tone:"unknown",primary:{buttonLabel:"Voir le séchoir"}});
    expect(getKqPlacardResume(idle,{...data,dryingTransfers:[{...dried,readyAt:"?"}]}).kind).toBe("new-culture");
  });
  it("retains priorities and ignores stale transfers",()=>{
    expect(getKqPlacardResume(idle,{...data,lots:[stored(70)]}).kind).toBe("storage");
    expect(getKqPlacardResume({...idle,activeRun:true},data).kind).toBe("culture");
    expect(getKqPlacardResume(idle,{...data,dryingTransfers:[dried],lots:[{...stored(),flowerId:dried.flowerId}]}).kind).toBe("curing");
  });
});
