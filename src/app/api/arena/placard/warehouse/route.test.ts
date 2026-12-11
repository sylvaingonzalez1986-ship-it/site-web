import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  session: vi.fn(), enabled: vi.fn(), rate: vi.fn(), logRateLimit: vi.fn(), snapshot: vi.fn(), room: vi.fn(), lotBed: vi.fn(), observe: vi.fn(), save: vi.fn(), quote: vi.fn(), remove: vi.fn(),
}));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: mocks.session }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: mocks.enabled }));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp: () => "test", hitRateLimit: mocks.rate, logRateLimitRejection: mocks.logRateLimit }));
vi.mock("@/lib/supabase/kanab-quest-warehouse-backend", () => ({
  getKqWarehouseSnapshot: mocks.snapshot, readKqPostHarvestRoom: mocks.room, readKqWarehouseLotBed: mocks.lotBed, observeKqWarehouseRoom: mocks.observe, saveKqWarehouseLayout: mocks.save,
  quoteKqWarehouseZoneRemoval: mocks.quote, removeKqWarehouseCultureZone: mocks.remove,
  KqWarehouseError: class extends Error {
    constructor(message: string, public status = 400, public requiresPlanReload = false) { super(message); }
  },
}));
import { KqWarehouseError } from "@/lib/supabase/kanab-quest-warehouse-backend";
import { GET, PATCH, POST } from "./route";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.enabled.mockResolvedValue(true);
  mocks.session.mockResolvedValue({ customerId: "authenticated-owner" });
  mocks.rate.mockResolvedValue({ allowed: true });
  mocks.snapshot.mockResolvedValue({ revision: 1 });
  mocks.save.mockResolvedValue({ revision: 2 });
  mocks.quote.mockResolvedValue({ resaleCents: 1000 });
  mocks.remove.mockResolvedValue({ revision: 2 });
});

const getRequest = () => new Request("http://localhost/api/arena/placard/warehouse");

describe("warehouse API access", () => {
  it("finds the sold lot's bed for the signed-in player without settling or writing", async () => {
    const flower = "44444444-4444-4444-8444-444444444444";
    const open = () => GET(new Request(`https://example.test/api/arena/placard/warehouse?layout=lot-origin&flower=${flower}&userId=other`));
    mocks.lotBed.mockResolvedValue("est");
    const response = await open();
    expect(await response.json()).toEqual({ zoneId: "est" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.lotBed).toHaveBeenCalledWith("authenticated-owner", flower);
    expect(mocks.snapshot).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    mocks.session.mockResolvedValue(null);
    expect((await open()).status).toBe(401);
    expect(mocks.lotBed).toHaveBeenCalledTimes(1);
  });

  it("observes only the session owner's saved room without opening the management flow", async () => {
    mocks.observe.mockResolvedValue({ revision: 9 });
    const open = () => GET(new Request("https://example.test/api/arena/placard/warehouse?layout=observation&userId=other"));
    const response = await open();
    expect(await response.json()).toEqual({ revision: 9 });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.observe).toHaveBeenCalledWith("authenticated-owner");
    mocks.session.mockResolvedValue(null);
    expect((await open()).status).toBe(401);
    expect(mocks.observe).toHaveBeenCalledTimes(1);
    expect(mocks.snapshot).not.toHaveBeenCalled();
  });
  it.each(["drying", "storage"] as const)("reads only the authenticated player's %s room", async kind => {
    mocks.room.mockResolvedValue({ kind, zones: [], capacityGrams: null });
    const open = () => GET(new Request(`https://example.test/api/arena/placard/warehouse?layout=${kind}&userId=other`));
    const response = await open();
    expect(await response.json()).toEqual({ kind, zones: [], capacityGrams: null });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.room).toHaveBeenCalledWith("authenticated-owner", kind);
    expect(mocks.snapshot).not.toHaveBeenCalled();
    expect(mocks.observe).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    mocks.session.mockResolvedValue(null);
    expect((await open()).status).toBe(401);
    expect(mocks.room).toHaveBeenCalledTimes(1);
  });
  it("requests an unchanged legacy floor for the spatial adapter with private cache headers", async () => {
    const response = await GET(new Request("https://example.test/api/arena/placard/warehouse?layout=spatial"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.snapshot).toHaveBeenCalledWith("authenticated-owner", { preserveLayout: true });
  });
  it("authenticates quote and removal commands and ignores an injected owner", async () => {
    const body = { action: "quote-zone-removal", userId: "another-player", zoneId: "zone", expectedRevision: 1 };
    const send = () => POST(new Request("https://example.test/api/arena/placard/warehouse", { method: "POST", body: JSON.stringify(body) }));
    expect((await send()).status).toBe(200);
    expect(mocks.quote).toHaveBeenCalledWith({ userId: "authenticated-owner", zoneId: "zone", expectedRevision: 1 });
    mocks.session.mockResolvedValue(null);
    expect((await send()).status).toBe(401);
    expect(mocks.quote).toHaveBeenCalledTimes(1);
  });
  it("requires a recognized command and passes the exact confirmed resale request", async () => {
    const send = (body: unknown) => POST(new Request("https://example.test/api/arena/placard/warehouse", { method: "POST", body: JSON.stringify(body) }));
    expect((await send({ action: "give-money" })).status).toBe(400);
    const command = { action: "remove-zone", zoneId: "zone", expectedRevision: 1, resellEquipment: true, expectedResaleCents: 1000, requestKey: "request" };
    expect((await send(command)).status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledWith({ userId: "authenticated-owner", zoneId: "zone", expectedRevision: 1, resellEquipment: true, expectedResaleCents: 1000, requestKey: "request" });
  });
  it("requires an authenticated player before reading or editing a plan", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await GET(getRequest())).status).toBe(401);
    expect((await PATCH(new Request("https://example.test/api/arena/placard/warehouse", { method: "PATCH", body: "{}" }))).status).toBe(401);
    expect(mocks.snapshot).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("takes ownership only from the session and disables caching private state", async () => {
    const state = { version: 1 };
    const response = await PATCH(new Request("https://example.test/api/arena/placard/warehouse", {
      method: "PATCH", body: JSON.stringify({ userId: "another-player", state, expectedRevision: 1, expectedCostCents: 15, requestKey: "key", free: true }),
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.save).toHaveBeenCalledWith({ userId: "authenticated-owner", state, expectedRevision: 1, expectedCostCents: 15, requestKey: "key" });
  });

  it.each([false, true])("only asks to reload the plan when required (%s)", async requiresPlanReload => {
    mocks.save.mockRejectedValue(new KqWarehouseError("Modification refusée", 409, requiresPlanReload));
    const response = await PATCH(new Request("https://example.test/api/arena/placard/warehouse", { method: "PATCH", body: "{}" }));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "Modification refusée", ...(requiresPlanReload ? { requiresPlanReload: true } : {}) });
  });

  it("bounds the actual received body even when no content length was supplied", async () => {
    const response = await PATCH(new Request("https://example.test/api/arena/placard/warehouse", { method: "PATCH", body: " ".repeat(300_001) }));
    expect(response.status).toBe(413);
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it.each(["PATCH", "POST"] as const)("logs and rate limits %s before body processing", async (method) => {
    mocks.rate.mockResolvedValue({ allowed: false, retryAfterSeconds: 17 });
    const request = new Request("https://example.test/api/arena/placard/warehouse", { method, body: "invalid JSON" });
    const response = await (method === "PATCH" ? PATCH : POST)(request);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("17");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.rate).toHaveBeenCalledWith({ key: "kq_warehouse:authenticated-owner:test", windowSeconds: 60, maxHits: 30 });
    expect(mocks.logRateLimit).toHaveBeenCalledExactlyOnceWith({
      endpoint: `${method} /api/arena/placard/warehouse`, key: "kq_warehouse:authenticated-owner:test", ip: "test",
      retryAfterSeconds: 17, maxHits: 30, windowSeconds: 60,
    });
    expect(request.bodyUsed).toBe(false);
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.quote).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("does not disclose database errors or silently report success", async () => {
    mocks.snapshot.mockRejectedValue(new Error("[supabase:warehouse] secret internal relation"));
    const response = await GET(getRequest());
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("relation");
  });
});
