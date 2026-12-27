import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), market: vi.fn(), energy: vi.fn(), staff: vi.fn() }));
const owner = "11111111-1111-4111-8111-111111111111";
const flower = "22222222-2222-4222-8222-222222222222";
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: vi.fn(async () => ({customerId: owner, customer: {}})) }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: vi.fn(async () => true) }));
vi.mock("@/lib/supabase/admin", () => ({createSupabaseServiceClient: () => ({rpc: mocks.rpc})}));
vi.mock("@/lib/supabase/kanab-quest-staff-backend", () => ({settleKqStaffIfAvailable: mocks.staff}));
vi.mock("@/lib/supabase/kanab-quest-market-backend", () => ({getKqMarketSnapshot: mocks.market}));
vi.mock("@/lib/supabase/kanab-quest-energy-backend", () => ({getKqEnergySummary: mocks.energy}));
import { GET } from "./route";
import { createKqBusinessPreview } from "@/lib/kanab-quest-business";
import { readKqWorldLife, confirmedKqWorldLifeChanges } from "@/lib/kq-world-life";
import { villageEvolution, villageEvolutionLabel } from "@/lib/kq-village-evolution";
const read = (query: string, claimedOwner = owner) => GET(new Request(`http://localhost/api/arena/placard/commerce?${query}`, {headers: {"X-Kq-Objective-Owner": claimedOwner}}));
const snapshot = () => ({rawFlowerIds: [flower], cashCents: 8500, stocks: [], revision: 12, clients: 0, business: createKqBusinessPreview(Date.parse("2026-12-26T14:00:00Z"))});
const project = (commerce: Awaited<ReturnType<Response["json"]>>, sequence = 1) => readKqWorldLife({scope: owner, sequence, commerce});
const contactRpc = "rpc_kq_prospected_shop_snapshot";
describe("actual village GET contract, with synthetic database reads", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.staff.mockResolvedValue(undefined);
    mocks.energy.mockResolvedValue({outstandingCents: 200});
    mocks.rpc.mockImplementation(async (name: string) => name === "rpc_kq_commerce_state" ? {data: snapshot(), error: null} : {data: {prospecting: {rennes: 1}, used: [], pricingVersion: 1}, error: null});
  });
  it("keeps legacy lightweight reads unknown rather than inventing zero contacts", async () => {
    const response = await read("shop=1");
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).not.toHaveProperty("prospectedShops");
    expect(project(data)).toMatchObject({shops: null, clients: 0});
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_commerce_state", {p_user_id: owner});
    expect(mocks.market).not.toHaveBeenCalled();
  });
  it("shows one actual named contact with zero clients, without loading lots or treating initial evidence as a new gain", async () => {
    const response = await read("shop=1&village=1&userId=other-player");
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Kq-Objective-Owner")).toBe(owner);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const data = await response.json();
    expect(data.rawLots).toEqual([]);
    const village = project(data);
    expect(village.shops).toEqual([{id: "rennes:1", name: expect.any(String), city: "Rennes"}]);
    expect(village.clients).toBe(0);
    expect(villageEvolutionLabel("market", villageEvolution(village), "fr")).toBe("1 contact · 0 clients");
    expect(confirmedKqWorldLifeChanges(null, village)).toEqual([]);
    expect(mocks.rpc.mock.calls).toEqual([["rpc_kq_commerce_state", {p_user_id: owner}], [contactRpc, {p_user_id: owner}]]);
    expect(mocks.market).not.toHaveBeenCalled();
    expect(mocks.staff).toHaveBeenCalledExactlyOnceWith(owner);
  });
  it.each(["PGRST202", "XX000"])("keeps contacts unknown and finance usable when optional source fails (%s)", async code => {
    mocks.rpc.mockResolvedValueOnce({data: snapshot(), error: null}).mockResolvedValueOnce({data: null, error: {code, message: "synthetic failure"}});
    const response = await read("shop=1&village=1");
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(project(data)).toMatchObject({shops: null, clients: 0});
    expect(data.cashCents).toBe(8500);
    expect(mocks.market).not.toHaveBeenCalled();
  });
  it("shows a newly confirmed contact independently of unchanged clientele, and never replays after a failed reading", async () => {
    mocks.rpc.mockResolvedValueOnce({data: {...snapshot(), revision: 11}, error: null}).mockResolvedValueOnce({data: {prospecting: {}, used: []}, error: null});
    const before = project(await (await read("shop=1&village=1")).json(), 1);
    expect(villageEvolutionLabel("market", villageEvolution(before), "fr")).toBe("0 contacts · 0 clients");
    const after = project(await (await read("shop=1&village=1")).json(), 2);
    expect(confirmedKqWorldLifeChanges(before, after).map(entry => entry.key)).toEqual(["shop:rennes:1"]);
    mocks.rpc.mockResolvedValueOnce({data: snapshot(), error: null}).mockResolvedValueOnce({data: null, error: {code: "XX000", message: "synthetic failure"}});
    const missing = project(await (await read("shop=1&village=1")).json(), 3);
    expect(villageEvolutionLabel("market", villageEvolution(missing), "fr")).toBe("0 clients");
    const restored = project(await (await read("shop=1&village=1")).json(), 4);
    expect(confirmedKqWorldLifeChanges(missing, restored)).toEqual([]);
    expect(villageEvolutionLabel("market", villageEvolution(restored), "fr")).toBe("1 contact · 0 clients");
    expect(mocks.market).not.toHaveBeenCalled();
  });
  it("rejects owner mismatch before any backend call", async () => {
    expect((await read("shop=1&village=1", "other-account")).status).toBe(409);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.staff).not.toHaveBeenCalled();
  });
});
