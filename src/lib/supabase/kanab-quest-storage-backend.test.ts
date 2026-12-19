import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), staff: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc: mocks.rpc, from: mocks.from }) }));
vi.mock("./kanab-quest-staff-backend", () => ({ settleKqStaffIfAvailable: mocks.staff }));
import { getKqStorageRecords, getKqStorageSnapshot, handleKqStorageAction } from "./kanab-quest-storage-backend";
import { createKqHarvestMassReceipt } from "@/lib/kq-harvest-mass-receipt";
import { createKqStorageLot } from "@/lib/kanab-quest-storage";
const user = "00000000-0000-4000-8000-000000000001", flower = "00000000-0000-4000-8000-000000000002", key = "00000000-0000-4000-8000-000000000003";
const now = "2026-10-10T12:00:00.000Z";
const stored = () => ({ serverNow: now, cashCents: 20000, ownedMethodCodes: ["STORAGE-GLASS"], defaultMethodCode: "STORAGE-GLASS",
  ownedContainers: { "GLASS-1L": 2 }, capacity: { totalUnits: 1000, usedUnits: 1000, freeUnits: 0, reservedUnits: 1000, overflowUnits: 200 }, overflowSales: [], lots: [{
  flowerId: flower, varietyName: "Test", harvestGrams: 120, flowerStatus: "burned", revision: 1, juryScore: 8,
  state: createKqStorageLot({ flowerId: flower, harvestedAt: now, baseline: { varietyCode: "KQ-VAR-001", juryScore: 6, aroma: 80,
    care: { terpenes: 80, cannabinoidExpression: 80, cannabinoidConversion: 5, cannabinoidOxidation: 0 } },
    capacity: { totalUnits: 1200, allocations: [{ containerCode: "GLASS-1L", quantity: 2, storedUnits: 1000 }], overflowDeadlineAt: "2026-10-10T13:00:00Z" } }),
}] });
describe("server storage API", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.staff.mockResolvedValue(null); mocks.rpc.mockResolvedValue({ data: stored(), error: null }); });
  it("previews installed protection at the next accelerated event without moving the lot",async()=>{
    const data = stored();
    const before = structuredClone(data);
    mocks.rpc.mockResolvedValueOnce({data:{...data,gameClockCutoverAt:now,installedContainers:{"GLASS-3L":1}},error:null});
    const result = await getKqStorageSnapshot(user);
    const lot = result.lots[0];
    expect(lot.placementForecast?.at).toBe(lot.projection.nextChangeAt);
    expect(lot.placementForecast?.scores["GLASS-3L"]).toBeCloseTo(8,1);
    expect(lot.placementForecast?.scores["CANNATROL"]).toBeUndefined();
    const returns = lot.placementForecast?.returns;
    expect(Object.keys(returns ?? {})).toEqual(["GLASS-3L"]);
    expect(returns?.["GLASS-3L"]).toEqual({
      scores: {4: 8, 12: 8, 24: 7.96, 48: 7.92}, belowAt: null,
    });
    expect(data).toEqual(before);
  });
  it("projects at server time, uses actual verdict score and hides persistence details", async () => {
    const result = await getKqStorageSnapshot(user);
    expect(result.lots[0].projection).toMatchObject({ conditionScore: 8, stage: "curing", serverNow: now });
    expect(result.lots[0]).not.toHaveProperty("state");
    expect(result.lots[0]).not.toHaveProperty("revision");
    expect(result.catalog).toHaveLength(5);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_warehouse_storage_state", { p_user_id: user });
  });
  it("returns a verified origin on the stored lot without spreading the attached soil profile across sources", async () => {
    const data=stored(), soil={zoneId:"est",area:1,slots:8,favorable:8,active:8,terpenes:6,cannabinoids:4};
    const origin={source:"manual" as const,zoneId:"est",zoneName:"Bac Est",areaM2:1,soil};
    data.lots[0].state.origin=origin;
    mocks.rpc.mockResolvedValue({data:{...data,dryingTransfers:[
      {flowerId:flower,varietyName:"Campagne",units:1200,readyAt:now,origin:{source:"campaign",zoneId:"ouest",areaM2:2,soil}},
    ]},error:null});
    const result=await getKqStorageSnapshot(user);
    expect(result.lots[0].origin).toEqual(origin);
    expect(result.dryingTransfers?.[0].origin).toEqual({source:"campaign",zoneId:"ouest",areaM2:2});
  });
  it("keeps the original booking separate from current occupation and confirmed transfer units", async () => {
    const old = "00000000-0000-4000-8000-000000000004";
    const transfer = { flowerId: flower, varietyName: "Manuel", units: 800, readyAt: now, source: "manual" };
    const legacy = { ...transfer, flowerId: old };
    const mass = createKqHarvestMassReceipt({ lotId: key, zoneId: "est", varietyCode: "KQ-VAR-001", harvestedAt: now }, 100);
    const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [
        { id: flower, run: { id: key, reserved: 70, net: 80, spoiled: 20, mass } },
        { id: old, run: { reserved: null, net: 80 } },
      ], error: null }) };
    mocks.from.mockReturnValue(query);
    mocks.rpc.mockResolvedValue({ data: { ...stored(), dryingTransfers: [transfer, legacy] }, error: null });
    const result = await getKqStorageSnapshot(user);
    expect(query.eq.mock.calls).toEqual([["owner_id", user], ["run.user_id", user]]);
    expect(result.dryingTransfers).toEqual([{
      ...transfer, runId: key, reservedDryGrams: 70, occupiedDryGrams: 80, harvestMassReceipt: mass,
      confirmedMassBalance: { freshGrams: 333.3, evaporatedWaterGrams: 233.3, spoiledDryGrams: 20, transferableDryGrams: 80 },
    }, legacy]);
  });
  it("transfers only the authenticated player's selected flower", async () => {
    const receipt = { flowerId: flower, units: 600, transferredAt: now };
    mocks.rpc.mockResolvedValue({ data: receipt, error: null });
    await expect(handleKqStorageAction(user, { action: "transfer-dried", flowerId: flower })).resolves.toEqual(receipt);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_transfer_dried_lot", { p_user_id: user, p_flower_id: flower });
    await expect(handleKqStorageAction(user, { action: "transfer-dried", flowerId: flower, units: 1 })).rejects.toThrow("transfert invalide");
  });
  it("keeps market history on its existing RPC", async () => {
    await getKqStorageRecords(user);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_storage_state", { p_user_id: user });
  });
  it("settles once before reading storage and projects each lot's confirmed trim", async () => {
    mocks.staff.mockResolvedValue({ serverNow: now, context: { businessStartedAt: "2026-10-09T12:00:00Z", trimLots: [{ flowerId: flower, requiredWork: 6,
      completedWork: 3, completedAt: null, totalGrams: 120, completedGrams: 60 }] } });
    const result = await getKqStorageSnapshot(user);
    expect(result.businessStartedAt).toBe("2026-10-09T12:00:00Z");
    expect(result.lots[0].trim).toEqual({ status: "in-progress", totalGrams: 120, completedGrams: 60 });
    expect(mocks.staff).toHaveBeenCalledExactlyOnceWith(user);
    expect(mocks.staff.mock.invocationCallOrder[0]).toBeLessThan(mocks.rpc.mock.invocationCallOrder[0]);
  });
  it("retains the same team identity through the staff stages without exposing workers or a manual flower", async () => {
    const lots = [
      { id: "seed", stage: "culture", grams: 0 },
      { id: "old", stage: "drying", grams: 175 },
      { id: "one", stage: "trim", grams: 91 },
      { id: "two", stage: "processing", grams: 240 },
      { id: "three", stage: "ready", grams: 42, quality: 80 },
      { id: "sold", stage: "ready", grams: 0 },
    ].map(lot => ({ route: "dry-sift", readyAt: now, ...lot }));
    const end = "2026-10-10T12:06:00.000Z";
    mocks.staff.mockResolvedValue({ serverNow: now, context: {}, state: { production: { lots, jobs: [
      { lotId: "one", step: "trim", completesAt: end, employeeId: "hidden" },
      { lotId: "two", step: "trim", completesAt: end },
      { lotId: "three", step: "sell", completesAt: end },
    ] } } });
    const value = await getKqStorageSnapshot(user);
    expect(value.staffPostHarvest).toEqual([
      { id: "old", stage: "drying", grams: 175, route: "dry-sift", readyAt: now },
      { id: "one", stage: "trim", grams: 91, route: "dry-sift", readyAt: now, workEndsAt: end },
      { id: "two", stage: "processing", grams: 240, route: "dry-sift", readyAt: now },
      { id: "three", stage: "ready", grams: 42, route: "dry-sift", readyAt: now, workEndsAt: end },
    ]);
    expect(value.lots.map(lot => lot.flowerId)).toEqual([flower]);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_warehouse_storage_state", { p_user_id: user });
  });
  it("keeps absent trim evidence unknown and does not settle after a successful storage payment", async () => {
    expect((await getKqStorageSnapshot(user)).lots[0].trim?.status).toBe("unknown");
    mocks.staff.mockClear();
    const result = await handleKqStorageAction(user, { action: "buy", containerCode: "GLASS-1L", quantity: 1, requestKey: key });
    if (!("lots" in result)) throw new Error("Missing storage snapshot after purchase");
    expect(result.lots[0].trim?.status).toBe("unknown");
    expect(mocks.staff).not.toHaveBeenCalled();
  });
  it("keeps stock visible if the optional trim source fails", async () => {
    mocks.staff.mockRejectedValueOnce(new Error("Temporary staff transport failure"));
    mocks.rpc.mockResolvedValue({ data: { ...stored(), businessStartedAt: "2026-10-09T12:00:00Z" }, error: null });
    const result = await getKqStorageSnapshot(user);
    expect(result.cashCents).toBe(20000);
    expect(result.businessStartedAt).toBe("2026-10-09T12:00:00Z");
    expect(result.lots[0].trim?.status).toBe("unknown");
    expect(result.lots[0].harvestGrams).toBe(120);
    expect(mocks.staff).toHaveBeenCalledTimes(1);
  });
  it("passes through explicit stock pools and leaves absent metadata unknown", async () => {
    const stockBreakdown = { bulkUnits: 0, bulkProtectedUnits: 0, bulkOverflowUnits: 0,
      packedUnits: 7350, packedActiveUnits: 5000, packedPausedUnits: 2350, packedOtherUnits: 0, packedPackets: 147 };
    mocks.rpc.mockResolvedValue({ data: { ...stored(), lots: [], stockBreakdown }, error: null });
    expect((await getKqStorageSnapshot(user)).stockBreakdown).toEqual(stockBreakdown);
    mocks.rpc.mockResolvedValue({ data: { ...stored(), lots: [], capacity: { ...stored().capacity, usedUnits: 7350 } }, error: null });
    expect((await getKqStorageSnapshot(user)).stockBreakdown).toBeUndefined();
  });
  it("never sends client prices, dates, exposures or owner to the transaction", async () => {
    await handleKqStorageAction(user, { action: "buy", containerCode: "GROVE-1LB", quantity: 3, requestKey: key, userId: "forged", priceCents: 0, state: {}, readyAt: "past" });
    expect(mocks.rpc).toHaveBeenCalledWith("rpc_kq_storage_capacity_command", {
      p_user_id: user, p_action: "buy", p_method_code: null, p_container_code: "GROVE-1LB", p_quantity: 3, p_flower_id: null, p_request_key: key,
    });
  });
  it("passes only the selected lot identity for a reassignment", async () => {
    await handleKqStorageAction(user, { action: "assign", methodCode: "STORAGE-GLASS", flowerId: flower, requestKey: key });
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_storage_capacity_command", expect.objectContaining({ p_flower_id: flower, p_user_id: user }));
  });
  it("places the exact model using the authenticated owner and server-computed quantity", async () => {
    await handleKqStorageAction(user, { action: "place", containerCode: "GLASS-2L", flowerId: flower, requestKey: key, userId: "forged", totalUnits: 1 });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_storage_capacity_command", {
      p_user_id: user, p_action: "place", p_method_code: null, p_container_code: "GLASS-2L", p_quantity: null, p_flower_id: flower, p_request_key: key,
    });
  });
  it.each([
    { containerCode: "FORGED" }, { flowerId: undefined }, { quantity: 1 }, { methodCode: "STORAGE-GLASS" },
  ])("rejects ambiguous or invalid exact placement %s", async invalid => {
    await expect(handleKqStorageAction(user, { action: "place", containerCode: "GLASS-2L", flowerId: flower, requestKey: key, ...invalid })).rejects.toThrow();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it.each([
    ["storage_container_not_installed", "pas installé"], ["storage_container_capacity", "Pas assez"],
    ["warehouse_service_capacity_in_use", "cultures en cours"],
  ])("exposes actionable placement failures for %s", async (code, message) => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: code } });
    await expect(handleKqStorageAction(user, { action: "place", containerCode: "GLASS-2L", flowerId: flower, requestKey: key })).rejects.toThrow(message);
  });
  it("sells only the server-computed surplus, never a client quantity or payout", async () => {
    await handleKqStorageAction(user, { action: "sell-overflow", flowerId: flower, requestKey: key, units: 99999, payoutCents: 99999 });
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_storage_capacity_command", {
      p_user_id: user, p_action: "sell-overflow", p_method_code: null, p_container_code: null, p_quantity: null, p_flower_id: flower, p_request_key: key,
    });
  });
  it.each([0, -1, 0.5, 1001, NaN, Infinity, "2"])("rejects invalid purchase quantities (%s)", async quantity => {
    await expect(handleKqStorageAction(user, { action: "buy", containerCode: "GLASS-1L", quantity, requestKey: key })).rejects.toThrow();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects invalid actions, identifiers and installations before the database", async () => {
    for (const body of [
      { action: "invented", methodCode: "STORAGE-GLASS", requestKey: key },
      { action: "buy", methodCode: "FORGED", requestKey: key },
      { action: "assign", methodCode: "STORAGE-GLASS", requestKey: key },
      { action: "buy", methodCode: "STORAGE-GLASS", flowerId: flower, requestKey: key },
      { action: "buy", methodCode: "STORAGE-GLASS", requestKey: "invalid" },
      { action: "buy", containerCode: "GLASS-1L", quantity: 1, methodCode: "STORAGE-GLASS", requestKey: key },
      { action: "sell-overflow", flowerId: flower, quantity: 100, requestKey: key },
    ]) await expect(handleKqStorageAction(user, body)).rejects.toThrow();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("excludes sold lots from the warehouse but retains their internal history", async () => {
    const result = stored();
    mocks.rpc.mockResolvedValue({ data: { ...result, lots: [{ ...result.lots[0], marketStatus: "sold" }] }, error: null });
    expect((await getKqStorageSnapshot(user)).lots).toEqual([]);
  });
  it("fails closed on invalid stored data", async () => {
    const result = stored();
    mocks.rpc.mockResolvedValue({ data: { ...result, lots: [{ ...result.lots[0], state: {} }] }, error: null });
    await expect(getKqStorageSnapshot(user)).rejects.toThrow("invalid_storage_state");
  });
  it("uses the SQL-synchronized warehouse jars once and preserves all legacy capacity", async () => {
    const result = stored();
    result.ownedContainers = { "GLASS-1L": 8 }; // 2 legacy + 1 pack of 6.
    result.capacity = { totalUnits: 4000, usedUnits: 2500, reservedUnits: 2500, freeUnits: 1500, overflowUnits: 0 };
    result.lots[0].harvestGrams = 250;
    result.lots[0].state.capacity = { totalUnits: 2500, allocations: [{ containerCode: "GLASS-1L", quantity: 5, storedUnits: 2500 }], overflowDeadlineAt: null, automaticOverflowSale: false };
    mocks.rpc.mockResolvedValue({ data: result, error: null });
    const snapshot = await getKqStorageSnapshot(user);
    expect(snapshot.capacity).toEqual(result.capacity);
    expect(snapshot.lots[0].projection.capacity).toMatchObject({ protectedUnits: 2500, overflowUnits: 0, overflowDue: false });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("retains warehouse overflow as stock without a fictional automatic sale deadline", async () => {
    const result = stored();
    result.lots[0].state.capacity = { totalUnits: 1200, allocations: [{ containerCode: "GLASS-1L", quantity: 2, storedUnits: 1000 }], overflowDeadlineAt: null, automaticOverflowSale: false };
    mocks.rpc.mockResolvedValue({ data: result, error: null });
    const snapshot = await getKqStorageSnapshot(user);
    expect(snapshot.lots[0].projection.capacity).toMatchObject({ totalUnits: 1200, protectedUnits: 1000, overflowUnits: 200, overflowDue: false, overflowDeadlineAt: null });
  });
  it("keeps installed capacities distinct from devices in reserve", async () => {
    const current = stored();
    mocks.rpc.mockResolvedValue({ data: { ...current, ownedContainers: { "GLASS-1L": 26, "CURTEC-60L": 4 }, installedContainers: { "GLASS-1L": 24, "CURTEC-60L": 0 },
      capacity: { ...current.capacity, totalUnits: 12000 } }, error: null });
    expect(await getKqStorageSnapshot(user)).toMatchObject({ installedContainers: { "GLASS-1L": 24, "CURTEC-60L": 0 }, capacity: { totalUnits: 12000 } });
  });
  it("directs stale storage purchases back to the floor plan", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "warehouse_storage_purchase" } });
    await expect(handleKqStorageAction(user, { action: "buy", containerCode: "CURTEC-60L", quantity: 1, requestKey: key })).rejects.toThrow("plan de l’entrepôt");
  });
});

it("preserves the server drying deadline and intermediate staff stage without inventing personal flowers", async () => {
  mocks.rpc.mockResolvedValue({ data: stored(), error: null });
  mocks.staff.mockResolvedValue({ serverNow: now, context: { gameClockCutoverAt: now }, state: { production: { lots: [
    { id: "staff-dry", stage: "drying", route: "flower", grams: 175, readyAt: "2026-10-10T12:53:20.000Z", dryingClimate: { version: 2 } },
    { id: "staff-bar", stage: "trim", route: "flower", grams: 30, readyAt: now },
    { id: "staff-ready", stage: "ready", route: "dry-sift", grams: 20, readyAt: now },
  ], jobs: [] } } });
  const result = await getKqStorageSnapshot(user);
  expect(result.lots).toHaveLength(1);
  expect(result.staffPostHarvest).toEqual([
    { id: "staff-dry", stage: "drying", route: "flower", grams: 175, readyAt: "2026-10-10T12:53:20.000Z" },
    { id: "staff-bar", stage: "trim", route: "flower", grams: 30, readyAt: now },
    { id: "staff-ready", stage: "ready", route: "dry-sift", grams: 20, readyAt: now },
  ]);
});
