import { describe, expect, it } from "vitest";
import { KQ_STAFF_CANDIDATES } from "./kanab-quest-staff-recruitment";
import { advanceKqStaff, applyKqStaffCommand } from "./kanab-quest-staff";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot, isKqWarehouseState } from "./kanab-quest-warehouse";
import { initializeKqWarehouseCondition } from "./kanab-quest-warehouse-condition";
import { advanceKqStaffProduction, configureKqStaffProduction, getKqProductionCashDelta, getKqProductionFacilities, isKqStaffProductionState, KQ_PRODUCTION_HOUR_MS } from "./kanab-quest-staff-production";
import type { KqProductionLot, KqProductionStep } from "./kanab-quest-staff-production-types";
import type { KqStaffCommand, KqStaffEffect, KqStaffRawSnapshot, KqStaffState, KqStaffTask } from "./kanab-quest-staff-types";
import { projectKqDryerAir } from "./kq-dryer-airflow";
import { getKqDryerExposureSpoilage } from "./kq-drying-live-loss";

const START = Date.parse("2026-11-02T08:00:00Z");
const hour = (value: number) => new Date(START + value * KQ_PRODUCTION_HOUR_MS).toISOString();
function fixture(area = 1): KqStaffRawSnapshot & { state: KqStaffState } {
  const state: KqStaffState = { version: 1, employees: [], tasks: [], payroll: [], lastSettledAt: hour(0),
    supplierDiscountPercent: 0, supplierDiscountUntil: null, prospecting: {}, trimmerOwned: false,
    playerWorkDays: {}, playerProcessingXp: 0 };
  state.employees.push({ ...structuredClone(KQ_STAFF_CANDIDATES[1]), id: "worker", contract: "cdi", weeklyHours: 35,
    hiredAt: hour(0), endsAt: null, reason: "permanent", status: "active", nextPayrollAt: hour(720), paidUntil: hour(0),
    grossEarnedCents: 0, overtimeGrossCents: 0, finalPaid: false, workDays: {}, leave: [], completedTasks: 0 });
  const starter = createKqWarehouseStarter();
  const warehouse = area === 1 ? starter : getKqWarehouseQuote({ ...starter,
    zones: starter.zones.map(zone => ({ ...zone, width: area })),
    serviceZones: starter.serviceZones!.map(zone => ({ ...zone, width: 2, x: zone.kind === "storage" ? 3 : 0 })),
  }, starter).nextState;
  const raw = { state, revision: 0, serverNow: hour(0), cashCents: 1_000_000, context: {
    businessStartedAt: hour(0), reputation: 0, instagramFollowers: 0, shopPartners: 0, activeRuns: [], processingBatches: [], supplierInvoices: [],
    productionVersion: 1 as const, productionFacility: { warehouseState: warehouse, warehouseRevision: 1, busyZoneIds: [],
      usedStorageGrams: 0, reservedDryingGrams: 0, equipment: [{ code: "SIFT-TRAY", level: 1 }] },
  } };
  configureKqStaffProduction(state, raw, { action: "set-production-rules", enabled: true, zoneId: "starter", route: "flower", maxDailyCostCents: 100_000, cashReserveCents: 0, expectedRevision: 1 });
  return raw;
}
function shift(raw: ReturnType<typeof fixture>, start: number, hours = 7, step: KqProductionStep = "auto", employeeId = "worker", skills = { culture: 4, processing: 3, sales: 2 }) {
  const task: KqStaffTask = { id: `shift-${employeeId}-${start}`, employeeId, kind: "production", skill: "culture", hours,
    startedAt: hour(start), completesAt: hour(start + hours), day: Math.floor(start / 24) + 1, status: "running",
    trainingCostCents: 0, skillLevel: skills.culture, productionStep: step, productionSkills: skills,
    productionTrait: "versatile", productionWorkedHours: 0 };
  raw.state.tasks.push(task); return task;
}
function weeks(raw: ReturnType<typeof fixture>, count: number, step: KqProductionStep = "auto") {
  for (let week = 0; week < count; week++) for (let day = 0; day < 5; day++) shift(raw, (week * 7 + day) * 24, 7, step);
}
function advance(raw: ReturnType<typeof fixture>, hours: number) {
  raw.serverNow = hour(hours);
  const effects: KqStaffEffect[] = [];
  advanceKqStaffProduction(raw.state, raw, effects);
  raw.cashCents += getKqProductionCashDelta(effects);
  return effects;
}
function stock(raw: ReturnType<typeof fixture>, grams = 100, stage: KqProductionLot["stage"] = "ready"): KqProductionLot {
  const lot: KqProductionLot = { id: `stock-${raw.state.production!.lots.length}`, route: "flower", stage, cultureStage: 3,
    createdAt: hour(0), readyAt: hour(0), potentialGrams: grams, grams, equivalentGrams: grams,
    quality: 70, remainingWork: grams, cultureHours: 3, cultureLevelHours: 12, trimQualityGrams: 0,
    processingEfficiencyGrams: 0, processingQualityGrams: 0, processingPaid: false, saleExactCents: 0, saleRoundedCents: 0 };
  raw.state.production!.lots.push(lot); return lot;
}

describe("commercial production facility and isolation", () => {
  it("starts after the paid equipment boundary and preserves online/offline hours", () => {
    const raw = fixture(); shift(raw, 0, 2, "culture");
    raw.state.production!.facility!.equipmentEffectiveAt = hour(.5);
    const online = structuredClone(raw);
    expect(advance(online, .5)).toEqual([]);
    expect(online.state.production!.lots).toEqual([]);
    const effects = advance(raw, 2);
    advance(online, .75); advance(online, 2);
    expect(effects[0]).toMatchObject({ event: { type: "cost", at: hour(.5) } });
    expect(raw.state.production!.lots[0].createdAt).toBe(hour(.5));
    expect(raw.state.production!.stats.workedHours).toBe(1);
    expect(online.state.production).toEqual(raw.state.production);
  });
  it("retains the launched zone through drying and reload without adding a flower or soil score",()=>{
    const raw=fixture();
    shift(raw,0,1,"culture");shift(raw,48,1,"culture");shift(raw,96,1,"culture");
    advance(raw,1);
    const born=raw.state.production!.lots[0].origin;
    expect(born).toMatchObject({source:"staff",zoneId:"starter",areaM2:1});
    const old=structuredClone(raw);
    delete old.state.production!.lots[0].origin;
    const fromSave=JSON.parse(JSON.stringify(raw)) as typeof raw;
    const layout=fromSave.context.productionFacility!.warehouseState;
    if(isKqWarehouseState(layout))layout.zones[0].name="Nouveau nom dans l’entrepôt";
    advance(fromSave,97);advance(old,97);
    const lot=fromSave.state.production!.lots[0],previous=old.state.production!.lots[0];
    expect(lot).toMatchObject({stage:"drying",origin:born});
    expect(lot.origin?.zoneName).not.toBe("Nouveau nom dans l’entrepôt");
    expect(lot.origin?.soil).toBeUndefined();
    expect(lot).not.toHaveProperty("flowerId");
    expect(previous).not.toHaveProperty("origin");
    expect([lot.grams,lot.quality,fromSave.cashCents]).toEqual([previous.grams,previous.quality,old.cashCents]);
    expect(isKqStaffProductionState(fromSave.state.production)).toBe(true);
    lot.origin={source:"staff",zoneId:"starter",areaM2:0};
    expect(isKqStaffProductionState(fromSave.state.production)).toBe(false);
  });
  it("uses funded equipment, balance two options and actual wear for the next cycle quote", () => {
    const raw = fixture(), starter = createKqWarehouseStarter();
    const paid = getKqWarehouseQuote({ ...starter, zones: starter.zones.map(zone => ({ ...zone,
      lightingCode: "SIM-LIGHT-03", airCode: "SIM-AIR-03", optionCodes: ["SIM-WATER-03", "SIM-CLIMATE-UNIT-03"],
    })) }, starter).nextState;
    const condition = initializeKqWarehouseCondition(paid, false);
    condition.assets.forEach(asset => { asset.wearPercent = 40; });
    raw.context.productionFacility = { ...raw.context.productionFacility!, warehouseState: paid, cultureEquipment: condition };
    const quote = getKqProductionFacilities(raw.context)[0], expected = getKqWarehouseRunSnapshot(paid, 1, "starter", 2, 2, 2, condition);
    expect(quote).toMatchObject({ harvestGrams: 212, qualityBonus: 6, cycleCostCents: expected.operatingCostCents });
    expect(quote.cycleCostCents).toBeGreaterThan(raw.state.production!.facility!.cycleCostCents);
    expect(raw.state.production!.facility!.harvestGrams).toBe(250);
  });
  it("applies shared irrigation and hygiene to autonomous harvest, supplies and starting quality", () => {
    const raw = fixture(), starter = createKqWarehouseStarter(true);
    const paid = getKqWarehouseQuote({ ...starter,
      zones: [{ ...starter.zones[0], x: 5, y: 8 }],
      airPlacements: [{ ...starter.airPlacements![0], x: 5, y: 8 }],
      stationPlacements: [{ id: "water", code: "SIM-WATER-03", x: 4, y: 8 },
        { id: "hygiene", code: "SIM-HYGIENE-03", x: 5, y: 9 }],
    }, starter).nextState;
    raw.context.productionFacility = { ...raw.context.productionFacility!, warehouseState: paid,
      cultureEquipment: initializeKqWarehouseCondition(paid) };
    expect(getKqProductionFacilities(raw.context)[0]).toMatchObject({
      harvestGrams: 257.5, cycleCostCents: 7710, qualityBonus: 4, available: true,
    });
  });
  it.each([false, true])("freezes equipment quality at launch and preserves historical lots (legacy=%s)", legacy => {
    const raw = fixture(); raw.state.production!.facility!.qualityBonus = 6;
    shift(raw, 0, 1, "culture"); shift(raw, 48, 1, "culture"); shift(raw, 96, 1, "culture");
    advance(raw, 1);
    if (legacy) delete raw.state.production!.lots[0].equipmentQualityBonus;
    raw.state.production!.facility!.qualityBonus = 100;
    const online = structuredClone(raw);
    advance(raw, 97); advance(online, 49); advance(online, 97);
    expect(raw.state.production!.lots[0].quality).toBe(legacy ? 66 : 72);
    expect(online.state.production).toEqual(raw.state.production);
    expect(raw.state.production!.stats.workedHours).toBe(3);
  });
  it("quotes paid areas, operating costs and explicit shared-capacity quotas", () => {
    const raw = fixture(5), quote = getKqProductionFacilities(raw.context)[0];
    expect(quote).toMatchObject({ areaM2: 5, harvestGrams: 1250, cycleCostCents: 31010,
      dryingCapacityGrams: 1250, storageCapacityGrams: 2400, processingRateGramsPerHour: 750, available: true });
    raw.context.productionFacility!.busyZoneIds = [null];
    expect(getKqProductionFacilities(raw.context)[0].available).toBe(false);
    raw.context.productionFacility!.busyZoneIds = [];
    raw.context.productionFacility!.usedStorageGrams = 1200;
    expect(getKqProductionFacilities(raw.context)[0].available).toBe(false);
  });
  it("rejects stale facility approvals and a budget below the real cycle cost", () => {
    const raw = fixture();
    const command = { action: "set-production-rules" as const, enabled: true, zoneId: "starter", route: "flower" as const, maxDailyCostCents: 100_000, cashReserveCents: 0, expectedRevision: 2 };
    expect(() => configureKqStaffProduction(raw.state, raw, command)).toThrow("changé");
    expect(() => configureKqStaffProduction(raw.state, raw, { ...command, expectedRevision: 1, maxDailyCostCents: 1 })).toThrow("plafond");
  });
  it("accepts its own state and rejects damaged jobs, state or money", () => {
    const raw = fixture(); shift(raw, 0); advance(raw, .001);
    expect(isKqStaffProductionState(raw.state.production)).toBe(true);
    expect(isKqStaffProductionState({ ...raw.state.production, nextId: -1 })).toBe(false);
    const malformed = structuredClone(raw.state.production!); malformed.jobs[0].completesAt = malformed.jobs[0].startedAt;
    expect(isKqStaffProductionState(malformed)).toBe(false);
  });
  it("never touches employee experience, completed tasks, player skills or competitive data", () => {
    const raw = fixture(); weeks(raw, 3);
    const employees = structuredClone(raw.state.employees), context = structuredClone(raw.context);
    advance(raw, 500);
    expect(raw.state.employees).toEqual(employees);
    expect(raw.context).toEqual(context);
    expect(raw.state.playerProcessingXp).toBe(0);
    expect(raw.state.playerSkills).toBeUndefined();
    expect(raw.state.production!.stats.salesCents).toBeGreaterThan(0);
  });
});

describe("production follows labor, material and elapsed time", () => {
  it.each([
    ["2026-11-02T08:00:00.123456Z", "2026-11-02T08:00:00.124Z"],
    ["2026-11-02T09:00:00.123001+01:00", "2026-11-02T08:00:00.124Z"],
    ["2026-11-02T08:00:00.123000Z", "2026-11-02T08:00:00.123Z"],
  ])("never starts before a database authorization at %s", (timestamp, expectedStart) => {
    const raw = fixture();
    raw.serverNow = raw.state.lastSettledAt = raw.state.production!.advancedAt = timestamp;
    raw.state.production!.settings.updatedAt = raw.state.employees[0].hiredAt = timestamp;
    const result = applyKqStaffCommand(raw, { action: "assign-production", employeeId: "worker", hours: 2, productionStep: "auto" }, "precise-shift");
    const task = result.state.tasks.find(task => task.id === "precise-shift")!;
    expect(task.startedAt).toBe(expectedStart);
    expect(Date.parse(task.completesAt) - Date.parse(task.startedAt)).toBe(2 * KQ_PRODUCTION_HOUR_MS);
    expect(result.state.employees[0].workDays["1"].usedHours).toBe(2);
  });
  it("defers a sub-millisecond weekly boundary without skipping or duplicating its shift", () => {
    const raw = fixture(); raw.context.weeklyPlanVersion = 1;
    raw.context.businessStartedAt = "2026-11-02T08:00:00.000456Z";
    raw.state = applyKqStaffCommand(raw, { action: "set-weekly-plan", employeeId: "worker", enabled: true,
      days: [[], [{ kind: "production", productionStep: "culture", hours: 7 }], [], [], []], expectedWeeklyCostCents: 0 }, "precise-plan").state;
    raw.serverNow = "2026-11-02T12:00:00.000456Z";
    raw.state = advanceKqStaff(raw).state;
    expect(raw.state.tasks).toHaveLength(0);
    expect(raw.state.employees[0].weeklyPlan!.nextDay).toBe(2);
    raw.serverNow = "2026-11-02T12:00:00.001Z";
    raw.state = advanceKqStaff(raw).state;
    expect(raw.state.tasks).toHaveLength(1);
    expect(raw.state.tasks[0]).toMatchObject({ day: 2, startedAt: raw.serverNow, hours: 7 });
    expect(raw.state.employees[0].workDays["2"].usedHours).toBe(7);
    expect(advanceKqStaff(raw).state.tasks).toEqual(raw.state.tasks);
  });
  it("uses a 10-minute hour, no instant harvest, three active milestones, then six real hours", () => {
    const raw = fixture(); weeks(raw, 1, "culture");
    expect(KQ_PRODUCTION_HOUR_MS).toBe(600_000);
    const first = advance(raw, 0);
    expect(first).toEqual([]); expect(raw.state.production!.jobs).toHaveLength(0);
    const started = advance(raw, .001);
    expect(started).toHaveLength(1); expect(started[0]).toMatchObject({ kind: "production", event: { type: "cost", at: hour(0) } });
    expect(raw.state.production!.lots[0]).toMatchObject({ stage: "culture", grams: 0, cultureStage: 0 });
    advance(raw, .99); expect(raw.state.production!.lots[0].cultureStage).toBe(0);
    advance(raw, 1); expect(raw.state.production!.lots[0]).toMatchObject({ cultureStage: 1, readyAt: hour(48) });
    advance(raw, 48); expect(raw.state.production!.lots[0].cultureStage).toBe(1);
    advance(raw, 97);
    expect(raw.state.production!.lots[0]).toMatchObject({ cultureStage: 3, stage: "drying", grams: 175, readyAt: hour(133) });
    advance(raw, 132.99); expect(raw.state.production!.lots[0].stage).toBe("drying");
    advance(raw, 133); expect(raw.state.production!.lots[0].stage).toBe("trim");
    expect(raw.state.production!.stats.workedHours).toBe(3);
  });
  it("suspends unfinished labor at the shift end and resumes without early material", () => {
    const raw = fixture(5); const first = shift(raw, 0, 2, "culture"); const second = shift(raw, 24, 3, "culture");
    advance(raw, 20);
    expect(first.productionWorkedHours).toBe(2);
    expect(raw.state.production!.lots[0]).toMatchObject({ remainingWork: 3, cultureStage: 0, grams: 0 });
    advance(raw, 26.99); expect(raw.state.production!.lots[0].cultureStage).toBe(0);
    advance(raw, 27); expect(second.productionWorkedHours).toBe(3);
    expect(raw.state.production!.lots[0]).toMatchObject({ cultureStage: 1, readyAt: hour(48), remainingWork: 5 });
  });
  it("does not work outside the contract calendar, during leave, or after contract end", () => {
    const raw = fixture(); raw.state.employees[0].leave = [{ id: "leave", startDay: 1, endDay: 1, days: 1 }];
    raw.state.employees[0].endsAt = hour(24);
    shift(raw, 0); shift(raw, 24); shift(raw, 120);
    advance(raw, 140);
    expect(raw.state.production!.stats.cycles).toBe(0);
    expect(raw.state.production!.stats.workedHours).toBe(0);
  });
  it("interrupts a segment exactly at a contract ending in the middle of a shift", () => {
    const raw = fixture(5); raw.state.employees[0].endsAt = hour(2);
    const task = shift(raw, 0, 7, "culture"); advance(raw, 7);
    expect(task.productionWorkedHours).toBe(2);
    expect(raw.state.production!.lots[0]).toMatchObject({ cultureStage: 0, remainingWork: 3 });
  });
  it("keeps active machine work exclusive and charges transformation once across shifts", () => {
    const raw = fixture(); raw.state.production!.settings.enabled = false;
    const a = stock(raw, 400, "processing"), b = stock(raw, 400, "processing"); a.route = b.route = "dry-sift";
    raw.state.employees.push({ ...structuredClone(raw.state.employees[0]), id: "second" });
    shift(raw, 0, .5, "processing"); shift(raw, 0, .5, "processing", "second"); shift(raw, 24, 3, "processing");
    const first = advance(raw, .001);
    expect(raw.state.production!.jobs).toHaveLength(1);
    expect(first.filter(row => row.kind === "production" && row.event.type === "cost")).toHaveLength(1);
    advance(raw, .5); expect(a.stage).toBe("processing"); expect(a.remainingWork).toBeCloseTo(156.25);
    const after = advance(raw, 27);
    expect(after.filter(row => row.kind === "production" && row.event.type === "cost")).toHaveLength(1);
    expect(raw.state.production!.stats.processedInputGrams).toBe(800);
    expect(raw.state.production!.stats.producedGrams).toBeCloseTo(93.6);
    expect(raw.state.production!.stats.costCents).toBe(14400);
  });
  it("uses the processing skill for trim and sales skill for delivery, without a second versatile bonus", () => {
    const raw = fixture(); raw.state.production!.settings.enabled = false;
    const lot = stock(raw, 80, "trim");
    const task = shift(raw, 0, 2, "auto", "worker", { culture: 10, processing: 3, sales: 1 });
    advance(raw, .99); expect(lot.stage).toBe("trim");
    advance(raw, 1); expect(lot.stage).toBe("ready"); expect(lot.quality).toBe(71);
    advance(raw, 1.001);
    expect(raw.state.production!.jobs[0]).toMatchObject({ step: "sell", work: 80, hours: .32, skillLevel: 1 });
    advance(raw, 1.32); expect(task.productionWorkedHours).toBe(1.32);
  });
  it("applies transformation quality once, weighted by the grams handled by each worker", () => {
    const raw = fixture(); raw.state.production!.settings.enabled = false;
    const lot = stock(raw, 400, "processing"); lot.route = "dry-sift";
    shift(raw, 0, .5, "processing", "worker", { culture: 1, processing: 1, sales: 1 });
    shift(raw, 24, 1, "processing", "worker", { culture: 1, processing: 10, sales: 1 });
    advance(raw, .5); expect(lot.quality).toBe(70);
    advance(raw, 25);
    expect(lot.stage).toBe("ready");
    expect(lot.quality).toBe(70.96875); // novice 206.25 g × 0; expert 193.75 g × 2
    const quality = lot.quality; advance(raw, 26); expect(lot.quality).toBe(quality);
    expect(lot.grams).toBe(55.29375);
  });
  it.each([[1, 70], [5, 71], [10, 72]])("uses processing level %i for a whole lot's final quality", (level, expected) => {
    const raw = fixture(); raw.state.production!.settings.enabled = false;
    const lot = stock(raw, 400, "processing"); lot.route = "dry-sift";
    shift(raw, 0, 2, "processing", "worker", { culture: 1, processing: level, sales: 1 });
    advance(raw, 2); expect(lot.quality).toBe(expected);
  });
});

describe("production replay and money", () => {
  it("gives the exact same state, receipts and cash on frequent visits and a long absence", () => {
    const offline = fixture(5); weeks(offline, 5);
    const online = structuredClone(offline), receipts: KqStaffEffect[] = [];
    const expected = advance(offline, 800);
    for (let t = 0; t <= 800; t += .5) receipts.push(...advance(online, t));
    expect(online.state.production).toEqual(offline.state.production);
    expect(online.state.tasks).toEqual(offline.state.tasks);
    expect(online.cashCents).toBe(offline.cashCents);
    expect(receipts).toEqual(expected);
    expect(advance(online, 800)).toEqual([]);
  });
  it("shares demand between workers and stops at 500 equivalent grams per game day", () => {
    const raw = fixture(); raw.state.production!.settings.enabled = false;
    stock(raw, 400); stock(raw, 400);
    raw.state.employees.push({ ...structuredClone(raw.state.employees[0]), id: "second" });
    shift(raw, 0, 7, "sell"); shift(raw, 0, 7, "sell", "second");
    advance(raw, 7);
    expect(raw.state.production!.stats.soldEquivalentGrams).toBe(500);
    expect(raw.state.production!.lots.reduce((sum, lot) => sum + lot.grams, 0)).toBe(300);
    expect(raw.state.production!.stats.vatCents).toBe(Math.round(raw.state.production!.stats.salesCents / 6));
    shift(raw, 24, 7, "sell"); advance(raw, 31);
    expect(raw.state.production!.lots).toHaveLength(0);
    expect(raw.state.production!.facility).toBeNull();
  });
  it("is independent of employee/task array ordering, including simultaneous demand contention", () => {
    const first = fixture(); first.state.production!.settings.enabled = false;
    stock(first, 400); stock(first, 400);
    first.state.employees.push({ ...structuredClone(first.state.employees[0]), id: "second" });
    shift(first, 0, 7, "sell"); shift(first, 0, 7, "sell", "second");
    const other = structuredClone(first); other.state.tasks.reverse(); other.state.employees.reverse();
    expect(advance(other, 7)).toEqual(advance(first, 7));
    expect(other.state.production).toEqual(first.state.production);
  });
  it("registers all same-instant weekly shifts before allocating production, independently of employee order", () => {
    const first = fixture(); first.context.weeklyPlanVersion = 1;
    first.state.employees.push({ ...structuredClone(first.state.employees[0]), id: "aaa-expert", skills: { culture: 8100, processing: 8100, sales: 8100, communication: 0, administration: 0 } });
    const other = structuredClone(first); other.state.employees.reverse();
    for (const raw of [first, other]) {
      for (const employee of [...raw.state.employees]) {
        const next = applyKqStaffCommand(raw, { action: "set-weekly-plan", employeeId: employee.id, enabled: true,
          days: [[], [{ kind: "production", productionStep: "culture", hours: 7 }], [], [], []], expectedWeeklyCostCents: 0 }, `plan-${employee.id}`);
        raw.state = next.state;
      }
      raw.serverNow = hour(26);
    }
    const a = advanceKqStaff(first), b = advanceKqStaff(other);
    expect(a.state.production).toEqual(b.state.production);
    expect(a.effects).toEqual(b.effects);
    expect(a.state.production!.lots[0].cultureLevelHours).toBe(10);
  });
  it("retains unpaid work and never borrows from future sale proceeds", () => {
    const raw = fixture(); raw.cashCents = 0; const task = shift(raw, 0, 7, "culture");
    advance(raw, 7);
    expect(task.productionWorkedHours).toBe(0); expect(raw.state.production!.lots).toHaveLength(0);
    raw.cashCents = 100_000; advance(raw, 8);
    expect(raw.state.production!.stats.cycles).toBe(0); // expired hours never resurrect
  });
  it("preserves the treasury reserve and daily expense limit", () => {
    const raw = fixture(); shift(raw, 0, 7, "culture");
    raw.state.production!.settings.cashReserveCents = raw.cashCents;
    advance(raw, 0); expect(raw.state.production!.stats.costCents).toBe(0);
    raw.state.production!.settings.cashReserveCents = 0;
    raw.state.production!.budget = { day: 1, spentCents: raw.state.production!.settings.maxDailyCostCents };
    advance(raw, 1); expect(raw.state.production!.stats.cycles).toBe(0);
  });
  it("disabling stops new cycles, finishes existing material and releases the reservation when empty", () => {
    const raw = fixture(); const lot = stock(raw, 40, "trim"); shift(raw, 0);
    configureKqStaffProduction(raw.state, raw, { ...raw.state.production!.settings, action: "set-production-rules", enabled: false, zoneId: null });
    expect(raw.state.production!.settings.zoneId).toBe("starter");
    advance(raw, 7);
    expect(lot.stage).toBe("ready"); expect(raw.state.production!.stats.soldGrams).toBe(40);
    expect(raw.state.production!.stats.cycles).toBe(0); expect(raw.state.production!.facility).toBeNull();
  });
  it("weights quality by actual culture work rather than the final worker", () => {
    const raw = fixture(); shift(raw, 0, 1, "culture", "worker", { culture: 1, processing: 1, sales: 1 });
    shift(raw, 48, 1, "culture", "worker", { culture: 1, processing: 1, sales: 1 });
    shift(raw, 96, 1, "culture", "worker", { culture: 10, processing: 1, sales: 1 });
    advance(raw, 97);
    expect(raw.state.production!.lots[0]).toMatchObject({ grams: 175, quality: 66 + (raw.state.production!.facility!.qualityBonus ?? 0) });
  });
  it("handles fractional grams and retires sold lots instead of growing historical state", () => {
    const raw = fixture(); raw.state.production!.settings.enabled = false;
    stock(raw, .013); shift(raw, 0, .5, "sell");
    const receipts = advance(raw, .5);
    expect(receipts).toHaveLength(1);
    expect(raw.state.production!.lots).toHaveLength(0);
    expect(raw.state.production!.stats.soldGrams).toBe(.013);
    expect(raw.state.production!.stats.workedHours).toBeGreaterThan(0);
    expect(raw.state.production!.stats.workedHours).toBeLessThan(.5);
  });
  it("never exceeds its explicit storage quota while several weeks elapse", () => {
    const raw = fixture(); weeks(raw, 6, "culture"); advance(raw, 1000);
    const state = raw.state.production!;
    expect(state.lots.reduce((sum, lot) => sum + (lot.stage === "culture" ? lot.potentialGrams : lot.grams), 0)).toBeLessThanOrEqual(state.facility!.storageCapacityGrams);
    expect(state.lots.length).toBeLessThanOrEqual(3);
    expect(isKqStaffProductionState(state)).toBe(true);
  });
  it("covers operating costs and the catalogue worker's salary over 30 days after the first cycle", () => {
    const raw = fixture(5); weeks(raw, 6); advance(raw, 168);
    const opening = structuredClone(raw.state.production!.stats); advance(raw, 888);
    const stats = raw.state.production!.stats;
    // Fictional balance check; equipment is already funded, account-wide debt and depreciation are excluded.
    const grossSalary = Math.round(1340 * 35 * 52 / 12);
    const monthlyEmployerCost = grossSalary + Math.round(grossSalary * .35);
    const cashMargin = stats.salesCents - opening.salesCents - (stats.vatCents - opening.vatCents) - (stats.costCents - opening.costCents) - monthlyEmployerCost;
    expect(cashMargin, JSON.stringify({ stats, opening })).toBeGreaterThan(0);
    expect(raw.state.tasks.every(task => (task.productionWorkedHours ?? 0) <= task.hours)).toBe(true);
  });
});

it("termine le séchage autonome commencé avant la bascule au même instant en ligne et hors ligne", () => {
  const raw = fixture();
  const lot = stock(raw, 175, "drying");
  // Six real hours before cutover, or 36 legacy staff hours. Eighteen
  // have already passed; the remaining eighteen take six after cutover.
  lot.readyAt = hour(36);
  raw.context = { ...raw.context, gameClockCutoverAt: hour(18) };
  const online = structuredClone(raw);
  advance(online, 23.99);
  expect(online.state.production!.lots[0]).toMatchObject({ stage: "drying", readyAt: hour(36), grams: 175 });
  advance(online, 24);
  advance(raw, 24);
  expect(online.state.production).toEqual(raw.state.production);
  expect(raw.state.production!.lots[0]).toMatchObject({ stage: "trim", readyAt: hour(24), grams: 175 });
});

describe("cutover of autonomous atelier reservations", () => {
  it("keeps a job already under way and accelerates a newly booked shift without changing salary or work", () => {
    const raw = fixture();
    const before = shift(raw, 0, 2, "culture");
    advance(raw, .5);
    const oldJob = structuredClone(raw.state.production!.jobs[0]);
    const cutoverAt = hour(.5);
    const crossed = Object.assign(raw, { context: { ...raw.context, gameClockCutoverAt: cutoverAt } });
    advance(crossed, .75);
    expect(raw.state.production!.jobs[0]).toEqual(oldJob);
    advance(crossed, 2);
    expect(before.completesAt).toBe(hour(2));
    expect(before.productionWorkedHours).toBe(1);

    // Advance to the second scheduled growing stage, at nominal hour 48.
    crossed.serverNow = hour(.5 + (48 - .5) / 3);
    const next = applyKqStaffCommand(crossed, { action: "assign-production", employeeId: "worker", hours: 2, productionStep: "culture" }, "fast-shift");
    const task = next.state.tasks.find(row => row.id === "fast-shift")!;
    expect(task.day).toBe(3);
    expect(Date.parse(task.completesAt) - Date.parse(task.startedAt)).toBe(400_000);
    expect(next.state.employees[0].workDays["3"].usedHours).toBe(2);
    expect(task.productionSalaryCents).toBeGreaterThan(0);
    const catchup = { ...crossed, state: structuredClone(next.state), serverNow: task.completesAt };
    const polled = structuredClone(catchup);
    const effects: KqStaffEffect[] = [], frequent: KqStaffEffect[] = [];
    polled.serverNow = new Date(Date.parse(task.startedAt) + 60_000).toISOString();
    advanceKqStaffProduction(polled.state, polled, frequent);
    polled.serverNow = catchup.serverNow;
    advanceKqStaffProduction(polled.state, polled, frequent);
    advanceKqStaffProduction(catchup.state, catchup, effects);
    expect(catchup.state.production).toEqual(polled.state.production);
    expect(effects).toEqual(frequent);
    expect(catchup.state.production!.lots[0].cultureStage).toBe(2);
    expect(catchup.state.production!.stats.workedHours).toBe(2);
  });
});

it("freezes the detached dryer on a staff harvest, applies the quality change once, and preserves the commercial stock", () => {
  const raw = fixture();
  const starter = createKqWarehouseStarter();
  raw.context.productionFacility!.warehouseState = { ...starter, postHarvestLayout: 1,
    dryingClimate: { heat: false, dehumidify: false, airflow: true } };
  weeks(raw, 1, "culture");
  shift(raw, 168, 7, "trim");
  const offline = structuredClone(raw);
  advance(raw, 97);
  const lot = raw.state.production!.lots[0];
  expect(lot).toMatchObject({ stage: "drying", grams: 175, quality: 67,
    dryingStartedAt: hour(97), readyAt: hour(133), dryingClimate: { version: 2, baseMinutes: 360, qualityDeltaCenti: 15 } });
  // This settings change is blocked while the lot is reserved in the actual game.
  // Even if a subsequent snapshot differs, a frozen lot cannot be recalculated.
  raw.context.productionFacility!.warehouseState = { ...starter, postHarvestLayout: 1,
    dryingClimate: { heat: true, dehumidify: true, airflow: true } };
  advance(raw, 132.99);
  expect(lot.stage).toBe("drying");
  advance(raw, 133);
  expect(lot).toMatchObject({ stage: "trim", quality: 68.5 });
  expect(advance(raw, 133)).toEqual([]);
  expect(lot.quality).toBe(68.5);
  advance(offline, 133);
  expect(offline.state.production).toEqual(raw.state.production);
  advance(raw, 175);
  expect(raw.state.production!.lots[0]).toMatchObject({ id: lot.id, stage: "ready", grams: 175 });
  expect(raw.state.production!.stats.soldGrams).toBe(0);
  expect(isKqStaffProductionState(raw.state.production)).toBe(true);
});

it("does not accelerate the frozen staff deadline twice", () => {
  const raw = fixture();
  const starter = createKqWarehouseStarter();
  raw.context.productionFacility!.warehouseState = { ...starter, postHarvestLayout: 1,
    dryingClimate: { heat: true, dehumidify: true, airflow: true } };
  raw.context.gameClockCutoverAt = hour(105);
  weeks(raw, 1, "culture");
  advance(raw, 97);
  const lot = raw.state.production!.lots[0];
  expect(lot.dryingClimate?.baseMinutes).toBe(240);
  expect(Date.parse(lot.readyAt)).toBe(Date.parse(hour(105)) + 3_200_000);
  advance(raw, (Date.parse(lot.readyAt) - START) / KQ_PRODUCTION_HOUR_MS - .001);
  expect(lot.stage).toBe("drying");
  advance(raw, (Date.parse(lot.readyAt) - START) / KQ_PRODUCTION_HOUR_MS);
  expect(lot.stage).toBe("trim");
});

describe("Séchoir · témoin de trésorerie et de masse (kq-eco-01/02)", () => {
  function equipped(version: 3 | 5, fanX = 0, airflow = true) {
    const raw = fixture(5);
    const facility = raw.context.productionFacility!;
    const original = facility.warehouseState;
    if (!isKqWarehouseState(original)) throw new Error("Entrepôt témoin invalide");
    const room = getKqWarehouseQuote({
      ...original, postHarvestLayout: 1, dryingApplianceLayout: 1,
      dryingClimate: { heat: false, airflow, temperatureC: 18, exhaust: false, dehumidify: false },
      serviceZones: [...original.serviceZones!, { id: "KQ-DRY-FAN", name: "Essai", kind: "drying",
        deviceCode: "KQ-DRY-FAN", x: fanX, y: 8, width: 1, height: 1 }],
    }).nextState;
    // Restore the historical absence of a target without changing the room or defaults.
    if (version === 3) delete room.dryingClimate!.temperatureC;
    expect(isKqWarehouseState(room)).toBe(true);
    facility.warehouseState = room;
    configureKqStaffProduction(raw.state, raw, { action: "set-production-rules", enabled: true, zoneId: "starter",
      route: "flower", maxDailyCostCents: 100_000, cashReserveCents: 0, expectedRevision: 1 });
    return { raw, room };
  }

  it.each([
    { version: 3, at30: [4, 3500, 2625, 968947], at90: [13, 10500, 9625, 1120734] },
    { version: 5, at30: [2, 1750, 875, 786066], at90: [5, 3500, 2625, 389207] },
  ] as const)("V$version · cash after actual payroll, not imputed wages", ({ version, at30, at90 }) => {
    const { raw } = equipped(version);
    raw.context.weeklyPlanVersion = 1;
    const opening = raw.cashCents;
    let paid = 0;
    function apply(command?: KqStaffCommand) {
      const result = command ? applyKqStaffCommand(raw, command, command.action + raw.serverNow) : advanceKqStaff(raw);
      raw.state = result.state;
      raw.cashCents += getKqProductionCashDelta(result.effects) - result.debitCents;
      if (command?.action === "payroll") paid += result.debitCents;
    }
    apply({ action: "set-weekly-plan", employeeId: "worker", enabled: true, expectedWeeklyCostCents: 0,
      days: Array.from({ length: 5 }, () => [{ kind: "production" as const, productionStep: "auto" as const, hours: 7 }]) });
    for (let day = 1; day <= 90; day++) {
      raw.serverNow = hour(day * 24);
      apply();
      const due = raw.state.payroll.reduce((sum, row) => sum + row.totalCents - row.paidCents, 0);
      if (due) apply({ action: "payroll", expectedCents: due });
      const stats = raw.state.production!.stats;
      expect(raw.cashCents).toBe(opening + stats.salesCents - stats.vatCents - stats.costCents - paid);
      if (day === 30 || day === 90) {
        expect(paid).toBe(274365 * day / 30);
        expect([stats.cycles, stats.harvestedGrams, stats.soldEquivalentGrams, raw.cashCents]).toEqual(day === 30 ? at30 : at90);
      }
    }
  });

  it("V5 · a ready lot funds a blocked launch without a gift, credit or duplicate sale", () => {
    const { raw } = equipped(5);
    raw.cashCents = 0;
    stock(raw, 500);
    shift(raw, 0, 1, "culture");
    shift(raw, 1, 2, "sell");
    shift(raw, 3, 1, "culture");
    expect(advance(raw, 1)).toEqual([]);
    expect(raw.state.production!.stats.cycles).toBe(0);
    advance(raw, 3);
    const cash = raw.cashCents;
    const cycle = raw.state.production!.facility!.cycleCostCents;
    expect(cash).toBeGreaterThan(cycle);
    advance(raw, 4);
    expect(raw.state.production!.stats).toMatchObject({ soldEquivalentGrams: 500, cycles: 1 });
    expect(raw.cashCents).toBe(cash - cycle);
    expect(advance(raw, 4)).toEqual([]);
  });

  it.each([
    { version: 3, fanX: 0, airflow: true, correct: false, minutes: 360, loss: 0 },
    { version: 5, fanX: 0, airflow: true, correct: false, minutes: 3840, loss: 0 },
    { version: 5, fanX: 8, airflow: true, correct: false, minutes: 3840, loss: 133 },
    { version: 5, fanX: 0, airflow: false, correct: false, minutes: 4200, loss: 133 },
    { version: 5, fanX: 8, airflow: true, correct: true, minutes: 3840, loss: 66.5 },
  ] as const)("V$version · fan $fanX, airflow $airflow, correction $correct", ({ version, fanX, airflow, correct, minutes, loss }) => {
    const { raw, room } = equipped(version, fanX, airflow);
    weeks(raw, 1, "culture");
    advance(raw, 101);
    const lot = raw.state.production!.lots[0];
    expect(lot).toMatchObject({ stage: "drying", grams: 875, dryingClimate: { version, baseMinutes: minutes, airflow } });
    const frozen = structuredClone(lot);
    const end = (Date.parse(lot.readyAt) - START) / KQ_PRODUCTION_HOUR_MS;
    const halfway = (101 + end) / 2;
    advance(raw, halfway);
    // Compare the manual projection at the same gross mass, with two equal exposure windows.
    const first = projectKqDryerAir(room, "net-dry-trim", lot.grams)!;
    const secondRoom = correct ? equipped(5).room : room;
    const second = projectKqDryerAir(secondRoom, "net-dry-trim", lot.grams)!;
    const exposure = (first.spoilagePermille + second.spoilagePermille) * 500_000;
    expect(getKqDryerExposureSpoilage(lot.grams, exposure).spoiledGrams).toBe(loss);
    // Inject a later snapshot, not an edit to a locked room. Never rewrite a lot in flight.
    raw.context.productionFacility!.warehouseState = version === 3 ? equipped(5).room : secondRoom;
    advance(raw, end - 0.01);
    expect(raw.state.production!.lots[0]).toEqual(frozen);
    advance(raw, end);
    expect(raw.state.production!.lots[0]).toMatchObject({ stage: "trim", grams: 875 });
    expect(isKqStaffProductionState(raw.state.production)).toBe(true);
  });
});
