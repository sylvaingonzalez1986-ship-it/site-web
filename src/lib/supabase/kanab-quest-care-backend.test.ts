import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./kanab-quest-staff-backend", () => ({ settleKqStaffIfAvailable: vi.fn().mockResolvedValue(undefined) }));
vi.mock("./kanab-quest-culture-cycle-backend", () => ({ settleKqCultureCycles: vi.fn().mockResolvedValue({businessStartedAt:null}) }));
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc: mocks.rpc, from: mocks.from }) }));
import { applyKqPlayerCare, getKqCareShopSnapshot, purchaseKqCareProduct } from "./kanab-quest-care-backend";
import { advanceKqStage, resolveKqStage, startKqGame } from "@/lib/kanab-quest-game";
import { applyKqCareProduct, createKqCareState, KQ_BASIC_CARE_PRICE_CENTS, KQ_CARE_PRODUCTS, performKqBasicCare, type KqCareProblem } from "@/lib/kanab-quest-care";
import { encodeKqSave, parseKqGameSave } from "@/lib/kanab-quest-persistence";
import { createKqIncidentState } from "@/lib/kanab-quest-incidents";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "@/lib/kanab-quest-warehouse";
const userId = "00000000-0000-4000-8000-000000000001", runId = "00000000-0000-4000-8000-000000000002", requestKey = "00000000-0000-4000-8000-000000000003";
const input = { userId, runId, requestKey, productCode: "CARE-SEAWEED" };
const problem = (code: string): KqCareProblem => ({ code, severity: 2, status: "confirmed", trend: "stable", appearedAt: 0, variant: 0 });

describe("server-authoritative care transitions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const chain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: mocks.maybeSingle };
    mocks.from.mockReturnValue(chain);
    mocks.rpc.mockImplementation(async (name: string, args?: { p_next_state: unknown }) => ({ data: name === "rpc_kq_care_intervention_receipt" ? null : { state: args?.p_next_state, replayed: false }, error: null }));
    mocks.maybeSingle.mockResolvedValue({ data: { state: startKqGame(31), status: "active", updated_at: "2026-10-10T10:00:00.123456+00:00" }, error: null });
  });
  it("computes the next state from the persisted run and preserves its exact version", async () => {
    await applyKqPlayerCare(input);
    const state = startKqGame(31);
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_apply_care", {
      p_user_id: userId, p_run_id: runId, p_product_code: "CARE-SEAWEED", p_request_key: requestKey,
      p_expected_updated_at: "2026-10-10T10:00:00.123456+00:00", p_next_state: applyKqCareProduct(state, "CARE-SEAWEED"),
    });
  });
  it("checks a retry receipt before eligibility so completed runs can be retried", async () => {
    const savedReceipt = { state: { phase: "complete" }, inventory: [], replayed: true };
    mocks.rpc.mockResolvedValue({ data: savedReceipt, error: null });
    expect(await applyKqPlayerCare(input)).toEqual(savedReceipt);
    expect(mocks.from).not.toHaveBeenCalled(); expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  const zone = { ...input, productCode: "CARE-ORIUS", target: { zoneId: "bac", x: 0, y: 0 },
    placement: { medium: "canopy" as const, x: 290, y: 12 }, expectedPbiCoverage: 2 };
  it("binds a retry to the number of doses even after harvest", async () => {
    const saved = { state: { phase: "complete" }, inventory: [], replayed: true, pbiCoverage: 2 };
    mocks.rpc.mockResolvedValue({ data: saved, error: null });
    expect(await applyKqPlayerCare(zone)).toEqual(saved);
    for (const expectedPbiCoverage of [undefined, 5]) {
      await expect(applyKqPlayerCare({ ...zone, expectedPbiCoverage })).rejects.toThrow(/autre intervention/);
    }
    mocks.rpc.mockResolvedValue({ data: { ...saved, pbiCoverage: null }, error: null });
    await expect(applyKqPlayerCare(zone)).rejects.toThrow(/autre intervention/);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("rejects malformed zone coverage and a missing placement before using a receipt", async () => {
    for (const expectedPbiCoverage of [0, 1, 1.5, 1601, Number.NaN]) {
      await expect(applyKqPlayerCare({ ...zone, expectedPbiCoverage })).rejects.toThrow(/Surface/);
    }
    await expect(applyKqPlayerCare({ ...zone, placement: undefined })).rejects.toThrow(/Surface/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("recomputes zone area from the stored crop and sends one receipt for all doses", async () => {
    const base = createKqWarehouseStarter();
    const plan = getKqWarehouseQuote({ ...base, zones: [{ ...base.zones[0], id: "bac", width: 2, height: 1 }] }).nextState;
    const state = { ...startKqGame(442, { warehouse: getKqWarehouseRunSnapshot(plan, 0, "bac", 2, 2, 2, undefined, 2), careInvestigations: true }),
      incidentVersion: 1, incidentSimulation: createKqIncidentState(9),
      warehousePreparations: { bac: { used: {}, vacuum: false, mop: false, hygieneM2: 0, irrigatedM2: 0 } } };
    mocks.maybeSingle.mockResolvedValue({ data: { state, status: "active", updated_at: "revision" }, error: null });
    mocks.rpc.mockImplementation(async (name: string) => ({
      data: name === "rpc_kq_care_intervention_receipt" ? null : { state, pbiCoverage: 2, replayed: false }, error: null }));
    await expect(applyKqPlayerCare({ ...zone, expectedPbiCoverage: 3 })).rejects.toThrow(/surface de la zone/);
    expect(mocks.rpc.mock.calls.every(([name]) => name === "rpc_kq_care_intervention_receipt")).toBe(true);
    await applyKqPlayerCare(zone);
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_apply_pbi_zone", expect.objectContaining({
      p_expected_coverage: 2, p_request_key: requestKey, p_expected_updated_at: "revision",
      p_simulation: expect.objectContaining({ pbiCohorts: [expect.objectContaining({ receipt: requestKey,
        population: expect.objectContaining({ coverage: 2 }), origin: expect.objectContaining(zone.placement) })] })
    }));
  });
  it("plans every cell of a whole-zone input atomically, on authoritative state", async()=>{
    const base=createKqWarehouseStarter();
    const plan=getKqWarehouseQuote({...base,zones:[{...base.zones[0],id:"bac",width:5,height:1}]}).nextState;
    const state={...startKqGame(442,{warehouse:getKqWarehouseRunSnapshot(plan,0,"bac"),careInvestigations:true}),incidentVersion:1 as const,incidentSimulation:createKqIncidentState(9)};
    mocks.maybeSingle.mockResolvedValue({data:{state,status:"active",updated_at:"revision"},error:null});
    mocks.rpc.mockImplementation(async(name:string)=>({data:name==="rpc_kq_care_intervention_receipt"?null:{state,inputCoverage:5,replayed:false},error:null}));
    const target={zoneId:"bac",x:0,y:0};
    const command={...input,productCode:"CARE-TERRALBA-EPSOM",target,expectedInputCoverage:5};
    await expect(applyKqPlayerCare({...command,expectedInputCoverage:4})).rejects.toThrow(/surface de la zone/);
    await applyKqPlayerCare(command);
    const [rpc,args]=mocks.rpc.mock.calls.at(-1)!;
    expect(rpc).toBe("rpc_kq_apply_input_zone");
    expect(args).toMatchObject({p_expected_coverage:5,p_request_key:requestKey,p_expected_updated_at:"revision"});
    expect(args.p_steps.map((s:{target:unknown})=>s.target)).toEqual(Array.from({length:5},(_,x)=>({zoneId:"bac",x,y:0})));
    expect(new Set(args.p_steps.map((s:{key:string})=>s.key)).size).toBe(5);
    expect(args.p_steps[4].care.applications).toHaveLength(5);
  });
  it("binds a batch retry to the exact input scope", async()=>{
    const saved={state:{phase:"complete"},inventory:[],replayed:true,inputCoverage:5};
    mocks.rpc.mockResolvedValue({data:saved,error:null});
    const command={...input,target:{zoneId:"bac",x:0,y:0},expectedInputCoverage:5};
    expect(await applyKqPlayerCare(command)).toEqual(saved);
    await expect(applyKqPlayerCare({...command,expectedInputCoverage:4})).rejects.toThrow(/autre intervention/);
    await expect(applyKqPlayerCare({...command,expectedInputCoverage:undefined})).rejects.toThrow(/autre intervention/);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not apply against a stale browser version", async () => {
    await expect(applyKqPlayerCare({ ...input, expectedUpdatedAt: "older" })).rejects.toThrow("La culture a évolué");
    expect(mocks.rpc.mock.calls.map(([name]) => name)).toEqual(["rpc_kq_care_intervention_receipt","rpc_kq_care_intervention_receipt"]);
  });
  it("checks a warehouse release against the confirmed focus before consuming a charge", async () => {
    const state = startKqGame(31, { warehouse: getKqWarehouseRunSnapshot(createKqWarehouseStarter(), 0, "starter") });
    const issue = problem("THRIPS");
    issue.status = "suspected";
    state.care!.problems = [issue];
    mocks.maybeSingle.mockResolvedValue({ data: { state, status: "active", updated_at: "version" }, error: null });
    const command = { ...input, productCode: "CARE-ORIUS", confirmedFocus: true as const, target: { zoneId: "starter", x: 0, y: 0 } };
    await expect(applyKqPlayerCare(command)).rejects.toThrow(/diagnostic/);
    expect(mocks.rpc.mock.calls.some(([name]) => name === "rpc_kq_apply_care")).toBe(false);
    issue.status = "confirmed";
    await applyKqPlayerCare(command);
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_apply_care", expect.objectContaining({ p_run_id: runId }));
  });
  it.each(["CARE-ORIUS", ...KQ_CARE_PRODUCTS.filter(product => product.kind === "input").map(product => product.code)])("binds the frozen culture cell to replay and persisted state for %s", async productCode => {
    const state = startKqGame(31, { warehouse: getKqWarehouseRunSnapshot(createKqWarehouseStarter(), 0, "starter") });
    const product = KQ_CARE_PRODUCTS.find(item => item.code === productCode)!;
    state.care!.problems = [problem(product.targetedCare ? product.targets![0] : "THRIPS")];
    mocks.maybeSingle.mockResolvedValue({ data: { state, status: "active", updated_at: "version" }, error: null });
    const target = { zoneId: "starter", x: 0, y: 0 };
    await expect(applyKqPlayerCare({ ...input, productCode })).rejects.toThrow(/case/);
    await expect(applyKqPlayerCare({ ...input, productCode, target: { ...target, x: 1 } })).rejects.toThrow(/case/);
    expect(mocks.rpc.mock.calls.some(([name]) => name === "rpc_kq_apply_care")).toBe(false);
    await applyKqPlayerCare({ ...input, productCode, target });
    expect(mocks.rpc).toHaveBeenCalledWith("rpc_kq_care_intervention_receipt", {
      p_user_id: userId, p_run_id: runId, p_product_code: productCode, p_request_key: requestKey, p_target: target,
    });
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_apply_care", expect.objectContaining({ p_next_state: applyKqCareProduct(state, productCode, target) }));
  });
  it("applies an unfocused stocked input once and replays its saved receipt without another write", async () => {
    const state = { ...startKqGame(31, { warehouse: getKqWarehouseRunSnapshot(createKqWarehouseStarter(), 0, "starter"), careInvestigations: true }),
      incidentVersion: 1 as const, incidentSimulation: createKqIncidentState(9) };
    const target = { zoneId: "starter", x: 0, y: 0 };
    const command = { ...input, productCode: "CARE-TERRALBA-EPSOM", target };
    mocks.maybeSingle.mockResolvedValue({ data: { state, status: "active", updated_at: "revision" }, error: null });
    let applied = false;
    const receipt = { state, inventory: [{ productCode: command.productCode, quantity: 9 }], replayed: true };
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "rpc_kq_care_intervention_receipt") return { data: applied ? receipt : null, error: null };
      if (name === "rpc_kq_apply_incident_care") { applied = true; return { data: { ...receipt, replayed: false }, error: null }; }
      throw Error("Unexpected RPC " + name);
    });
    await expect(applyKqPlayerCare({ ...command, target: { ...target, zoneId: "foreign" } })).rejects.toThrow(/case/);
    expect(applied).toBe(false);
    await expect(applyKqPlayerCare(command)).resolves.toMatchObject({ replayed: false });
    await expect(applyKqPlayerCare(command)).resolves.toMatchObject({ replayed: true });
    expect(mocks.rpc.mock.calls.filter(([name]) => name === "rpc_kq_apply_incident_care")).toHaveLength(1);
    expect(mocks.rpc).toHaveBeenCalledWith("rpc_kq_care_intervention_receipt", expect.objectContaining({
      p_user_id: userId, p_run_id: runId, p_target: target, p_request_key: requestKey,
    }));
    expect(mocks.rpc).toHaveBeenCalledWith("rpc_kq_apply_incident_care", expect.objectContaining({
      p_user_id: userId, p_run_id: runId, p_product_code: command.productCode, p_request_key: requestKey,
      p_next_state: applyKqCareProduct(state, command.productCode, target),
      p_simulation: expect.objectContaining({ unfocusedInterventions: [
        expect.objectContaining({ id: requestKey + ":sector", action: command.productCode, target, effect: "pending" }),
      ] }),
    }));
  });
  it("returns a matching receipt committed between the initial lookup and run read", async () => {
    const target = { zoneId: "starter", x: 0, y: 0 };
    const saved = { state: startKqGame(31), inventory: [], replayed: true };
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: saved, error: null });
    expect(await applyKqPlayerCare({ ...input, productCode: "CARE-ORIUS", target, expectedUpdatedAt: "older" })).toEqual(saved);
    expect(mocks.rpc.mock.calls).toHaveLength(2);
    expect(mocks.rpc.mock.calls[0]).toEqual(mocks.rpc.mock.calls[1]);
  });
  it("rejects legacy runs and unavailable products before any stock write", async () => {
    const legacy = { ...startKqGame(31), rulesVersion: 2, care: undefined };
    mocks.maybeSingle.mockResolvedValue({ data: { state: legacy, status: "active", updated_at: "version" }, error: null });
    await expect(applyKqPlayerCare(input)).rejects.toThrow("anciennes règles");
    await expect(purchaseKqCareProduct({ userId, requestKey, productCode: "FORGED", quantity: 1 })).rejects.toThrow("Produit ou quantité");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("supplies the confirmed amount for SQL verification and validates integral quantities", async () => {
    await purchaseKqCareProduct({ userId, requestKey, productCode: "CARE-SEAWEED", quantity: 2, runId, expectedPriceCents: 4800 });
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_purchase_care_v2", { p_user_id: userId, p_product_code: "CARE-SEAWEED", p_quantity: 2, p_request_key: requestKey, p_run_id: runId, p_expected_price_cents: 4800 });
    for (const quantity of [0, -1, 1.5, 21, Number.NaN]) await expect(purchaseKqCareProduct({ userId, requestKey, productCode: "CARE-SEAWEED", quantity })).rejects.toThrow("Produit ou quantité");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("requires the displayed basic-care quote before requesting an atomic debit", async () => {
    const state = startKqGame(31);
    const result = { state: performKqBasicCare(state), inventory: [], cashCents: 9500, chargedCents: KQ_BASIC_CARE_PRICE_CENTS, replayed: false };
    mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "rpc_kq_care_intervention_receipt" ? null : result, error: null }));
    expect(await applyKqPlayerCare({ userId, runId, requestKey, action: "basic", basicPriceCents: KQ_BASIC_CARE_PRICE_CENTS })).toEqual(result);
    expect(mocks.rpc).toHaveBeenLastCalledWith("rpc_kq_apply_care", {
      p_user_id: userId, p_run_id: runId, p_product_code: null, p_request_key: requestKey,
      p_expected_updated_at: "2026-10-10T10:00:00.123456+00:00", p_next_state: performKqBasicCare(state),
      p_basic_price_cents: KQ_BASIC_CARE_PRICE_CENTS,
    });
  });
  it.each([undefined, 0, 499, 501, Number.NaN])("rejects an old free button or a changed quote (%s) without state changes", async basicPriceCents => {
    await expect(applyKqPlayerCare({ userId, runId, requestKey, action: "basic", basicPriceCents })).rejects.toThrow("prix ou la surface a changé");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("preserves the recorded charge on a replay even without today's price", async () => {
    const savedReceipt = { state: { phase: "complete" }, inventory: [], cashCents: 8500, chargedCents: 0, replayed: true };
    mocks.rpc.mockResolvedValue({ data: savedReceipt, error: null });
    expect(await applyKqPlayerCare({ userId, runId, requestKey, action: "basic" })).toEqual(savedReceipt);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("propagates insufficient funds from SQL without reporting the uncommitted state", async () => {
    mocks.rpc.mockImplementation(async (name: string) => name === "rpc_kq_care_intervention_receipt"
      ? { data: null, error: null } : { data: null, error: { message: "kq_care_basic_insufficient_cash" } });
    await expect(applyKqPlayerCare({ userId, runId, requestKey, action: "basic", basicPriceCents: KQ_BASIC_CARE_PRICE_CENTS })).rejects.toThrow("Trésorerie insuffisante pour cet entretien");
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
  it("does not invent a price quote when the database has not been migrated", async () => {
    const snapshot = { cashCents: 10000, inventory: [] };
    mocks.rpc.mockResolvedValue({ data: snapshot, error: null });
    await expect(getKqCareShopSnapshot(userId)).rejects.toThrow("Tarifs des intrants indisponibles");
    mocks.rpc.mockResolvedValue({ data: { ...snapshot, basicCarePriceCents: KQ_BASIC_CARE_PRICE_CENTS, prices: Object.fromEntries(KQ_CARE_PRODUCTS.map(product => [product.code, product.priceCents])) }, error: null });
    expect(await getKqCareShopSnapshot(userId)).toHaveProperty("basicCarePriceCents", KQ_BASIC_CARE_PRICE_CENTS);
  });
  it.each(["harvest", "flowering-resolved", "heat"])("refuses %s interventions before the stock mutation RPC", async reason => {
    let state = startKqGame(31);
    if (reason !== "heat") {
      for (let stage = 0; stage < 3; stage++) state = advanceKqStage(resolveKqStage({ ...state, phase: "rolled", dice: [6, 6, 6] }));
      state = resolveKqStage({ ...state, phase: "rolled", dice: [6, 6, 6] });
      if (reason === "harvest") state = advanceKqStage(state);
    }
    state.care = createKqCareState();
    state.care.problems = [problem("MITES"), ...(reason === "heat" ? [problem("HEAT")] : [])];
    expect(parseKqGameSave(encodeKqSave(state))).toEqual(state);
    mocks.maybeSingle.mockResolvedValue({ data: { state, status: "active", updated_at: "version" }, error: null });
    await expect(applyKqPlayerCare({ ...input, productCode: "CARE-PHYTOSEIULUS" })).rejects.toThrow(reason === "heat" ? /thermique|chaleur|chaud/i : /récolte|deux bilans|tard/i);
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.rpc).toHaveBeenCalledWith("rpc_kq_care_intervention_receipt", {
      p_user_id: userId, p_run_id: runId, p_request_key: requestKey, p_product_code: "CARE-PHYTOSEIULUS",
    });
    expect(mocks.rpc.mock.calls.some(([name]) => name === "rpc_kq_apply_care")).toBe(false);
  });
});
