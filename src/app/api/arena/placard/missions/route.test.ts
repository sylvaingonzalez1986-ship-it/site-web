import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ enabled: vi.fn(), session: vi.fn(), rpc: vi.fn(), rate: vi.fn(), logRejection: vi.fn() }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: mocks.enabled }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: mocks.session }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc: mocks.rpc }) }));
vi.mock("@/lib/security-rate-limit", () => ({
  getRequestIp: () => "127.0.0.1",
  hitRateLimit: mocks.rate,
  logRateLimitRejection: mocks.logRejection,
}));
import { GET, POST } from "./route";
const readRequest = () => new Request("http://localhost/api/arena/placard/missions");
const request = (body: unknown) => new Request("http://localhost/api/arena/placard/missions", { method: "POST", body: JSON.stringify(body) });
describe("Placard mission API", () => {
  beforeEach(() => {
    vi.resetAllMocks(); mocks.enabled.mockResolvedValue(true);
    mocks.session.mockResolvedValue({ customerId: "signed-in-user", customer: { email: "player@example.test" } });
    mocks.rate.mockResolvedValue({ allowed: true });
    mocks.rpc.mockResolvedValue({ data: { collectionActive: true, missions: [] }, error: null });
  });
  it("loads only the authenticated player's private progress", async () => {
    const response = await GET(readRequest());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Kq-Objective-Owner")).toBeNull();
    expect(mocks.rpc).toHaveBeenCalledWith("rpc_kq_mission_state", { p_user_id: "signed-in-user" });
  });
  it("ignores forged player identity, progress and rewards", async () => {
    expect((await POST(request({ code: "online-two", userId: "victim", progress: 100, cardCount: 100 }))).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("rpc_kq_claim_mission", { p_user_id: "signed-in-user", p_code: "online-two" });
  });
  it("rejects signed-out and disabled access before reaching the database", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await GET(readRequest())).status).toBe(401);
    expect((await POST(request({ code: "online-two" }))).status).toBe(401);
    mocks.enabled.mockResolvedValue(false);
    expect((await GET(readRequest())).status).toBe(404);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects unknown codes and malformed bodies", async () => {
    for (const body of [null, [], {}, { code: "__proto__" }, { code: "invented" }, { code: "level-1" }, { code: "level-21" }, { code: "level-02" }]) expect((await POST(request(body))).status).toBe(400);
    expect((await POST(new Request("http://localhost", { method: "POST", body: "{" }))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("claims sector and level rewards only for the session owner, ignoring forged XP and Buddies", async () => {
    for (const code of ["trim-one", "staff-first-task", "social-three-choices", "collection-five", "jury-one", "finance-one", "prospecting-one", "level-20"]) {
      mocks.rpc.mockClear();
      expect((await POST(request({ code, userId: "victim", totalXp: 999999, reward: { kind: "buddie", code: "HH2026-001" } }))).status).toBe(200);
      expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_claim_mission", { p_user_id: "signed-in-user", p_code: code });
    }
  });
  it("returns a conflict when current progress does not qualify", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "mission_not_ready" } });
    expect((await POST(request({ code: "online-two" }))).status).toBe(409);
  });
  it("accepts new objectives but never accepts client-supplied cash or rare cards", async () => {
    const receipt = { reward: { kind: "card", code: "BOTTE-006", name: "Deuxième chance", rarity: "gold" }, cardInstanceId: "earned-card", entitlementId: null, cardCount: 1, replayed: false };
    mocks.rpc.mockResolvedValue({ data: receipt, error: null });
    const response = await POST(request({ code: "online-aroma-duo", userId: "victim", reward: { kind: "cash", amountCents: 99999999 }, matchedFlavorCount: 2 }));
    expect(await response.json()).toEqual(receipt);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_claim_mission", { p_user_id: "signed-in-user", p_code: "online-aroma-duo" });
  });
  it("returns recoverable card and wallet failures without exposing SQL details", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "mission_card_unavailable: private schema" } });
    const card = await POST(request({ code: "five-varieties" }));
    expect(card.status).toBe(503);
    expect(await card.text()).not.toContain("private schema");
    mocks.rpc.mockResolvedValue({ error: { message: "mission_wallet_limit" } });
    expect((await POST(request({ code: "first-harvest" }))).status).toBe(409);
  });
  it("hides database details and preserves an explicit unavailable status", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "private SQL credentials" } });
    const response = await GET(readRequest());
    expect(response.status).toBe(503); expect(await response.text()).not.toContain("private SQL");
  });
  it("limits claims per account", async () => {
    mocks.rate.mockResolvedValue({ allowed: false, retryAfterSeconds: 42 });
    const response = await POST(request({ code: "online-two" }));
    expect(response.status).toBe(429); expect(response.headers.get("Retry-After")).toBe("42");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mocks.rate).toHaveBeenCalledWith({ key: "kq_missions:signed-in-user", windowSeconds: 60, maxHits: 20 });
    expect(mocks.logRejection).toHaveBeenCalledExactlyOnceWith({
      endpoint: "POST /api/arena/placard/missions",
      key: "kq_missions:signed-in-user",
      ip: "127.0.0.1",
      actorEmail: "player@example.test",
      retryAfterSeconds: 42,
      maxHits: 20,
      windowSeconds: 60,
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("refuse le compte d'un onglet ancien avant toute lecture de missions",async()=>{
  mocks.enabled.mockResolvedValue(true);mocks.session.mockResolvedValue({customerId:"signed-in-user"});
  mocks.rpc.mockClear();mocks.rpc.mockResolvedValue({data:{collectionActive:true,missions:[]},error:null});
  const old=await GET(new Request("http://localhost",{headers:{"X-Kq-Objective-Owner":"previous-player"}}));
  expect(old.status).toBe(409);expect(mocks.rpc).not.toHaveBeenCalled();
  const current=await GET(new Request("http://localhost",{headers:{"X-Kq-Objective-Owner":"signed-in-user"}}));
  expect(current.status).toBe(200);expect(current.headers.get("X-Kq-Objective-Owner")).toBe("signed-in-user");
});
});
