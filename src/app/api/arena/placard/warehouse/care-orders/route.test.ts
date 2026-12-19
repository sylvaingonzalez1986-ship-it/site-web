import { beforeEach, describe, expect, it, vi } from "vitest";
import { createKqWarehouseEmpty } from "@/lib/kanab-quest-warehouse";
import { POST } from "./route";

const { rpc, settle } = vi.hoisted(() => ({ rpc: vi.fn(), settle: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: () => ({ customerId: "owner" }) }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: () => true }));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp: () => "test", hitRateLimit: () => ({ allowed: true }), logRateLimitRejection: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc }) }));
vi.mock("@/lib/supabase/kanab-quest-culture-cycle-backend", () => ({ settleKqCultureCycles: settle }));

const requestKey = "22222222-2222-4222-8222-222222222222";
const lines = { action: "buy-lines", quantity: 1, expectedCents: 271, expectedLineUnitsOwned: 0, requestKey };
const post = (body: object) => POST(new Request("http://local.invalid/api/arena/placard/warehouse/care-orders", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
}));

describe("warehouse care orders for existing irrigation networks", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    rpc.mockResolvedValue({ data: { needs: [] }, error: null });
  });

  it("uses only the owner's saved plan and refuses to charge for lines without a pump", async () => {
    rpc.mockResolvedValueOnce({ data: { state: createKqWarehouseEmpty() }, error: null });
    const response = await post({ ...lines, userId: "other", optionInventory: [{ code: "SIM-WATER-03", quantity: 1 }] });
    expect(response.status).toBe(409);
    expect(rpc.mock.calls).toEqual([["rpc_kq_observe_warehouse_room", { p_user_id: "owner" }]]);
    expect(settle).not.toHaveBeenCalled();
  });

  it("preserves line purchases for players with a previously acquired pump", async () => {
    const state = { ...createKqWarehouseEmpty(), optionInventory: [{ code: "SIM-WATER-03", quantity: 1 }] };
    rpc.mockResolvedValueOnce({ data: { state }, error: null });
    expect((await post(lines)).status).toBe(200);
    expect(rpc).toHaveBeenLastCalledWith("rpc_kq_warehouse_care_orders", { p_user_id: "owner", p_command: lines });
  });

  it.each([
    { action: "quote", kind: "water", zoneIds: ["bac"] },
    { action: "schedule-water", zoneId: "bac", actorId: "player", intervalDays: 1, count: 2, requestKey },
  ])("keeps manual watering independent of the pump for $action", async command => {
    expect((await post(command)).status).toBe(200);
    expect(rpc.mock.calls).toEqual([["rpc_kq_warehouse_care_orders", { p_user_id: "owner", p_command: command }]]);
  });
});
