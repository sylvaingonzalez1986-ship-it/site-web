import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const {
  getCurrentCustomerSessionByBackend,
  getKqPlayerRunsSnapshot,
  startKqPlayerRun,
  hitRateLimit,
  logRateLimitRejection,
} = vi.hoisted(() => ({
  getCurrentCustomerSessionByBackend: vi.fn(),
  getKqPlayerRunsSnapshot: vi.fn(),
  startKqPlayerRun: vi.fn(),
  hitRateLimit: vi.fn(),
  logRateLimitRejection: vi.fn(),
}));

vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend }));
vi.mock("@/lib/supabase/kanab-quest-backend", async (importOriginal) => ({
  readKqRunSelection: (await importOriginal<typeof import("@/lib/supabase/kanab-quest-backend")>()).readKqRunSelection, getKqPlayerRunsSnapshot, startKqPlayerRun }));
vi.mock("@/lib/security-rate-limit", () => ({
  getRequestIp: () => "127.0.0.1",
  hitRateLimit,
  logRateLimitRejection,
}));

import { GET, POST } from "@/app/api/arena/placard/runs/route";

const previousFlag = process.env.KQ_PLAYER_API_LIVE;
const customerId = "33333333-3333-3333-3333-333333333333";
const request = (body: unknown) => new Request("http://localhost/api/arena/placard/runs", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

describe("POST /api/arena/placard/runs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.KQ_PLAYER_API_LIVE = "true";
    getCurrentCustomerSessionByBackend.mockResolvedValue({
      customerId,
      customer: { email: "player@example.test" },
    });
    hitRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  });

  afterAll(() => {
    if (previousFlag === undefined) delete process.env.KQ_PLAYER_API_LIVE;
    else process.env.KQ_PLAYER_API_LIVE = previousFlag;
  });

  it("cannot burn a substrate while the player API is dormant", async () => {
    process.env.KQ_PLAYER_API_LIVE = "false";
    expect((await POST(request({}))).status).toBe(404);
    expect(startKqPlayerRun).not.toHaveBeenCalled();
  });

  it("resumes only the authenticated player's active culture", async () => {
    getKqPlayerRunsSnapshot.mockResolvedValue({ activeRun: { runId: "run-1" }, activeRuns: [{ runId: "run-1" }] });
    const response = await GET(new Request("http://localhost/api/arena/placard/runs"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(getKqPlayerRunsSnapshot).toHaveBeenCalledWith(customerId, {});
  });

  it("returns only navigation context for the signed-in owner's village", async () => {
    const runId = "11111111-1111-4111-8111-111111111111";
    getKqPlayerRunsSnapshot.mockResolvedValue({
      serverNow: "2026-12-04T10:00:00Z",
      activeRuns: [{ runId, state: { phase: "prepare", stageIndex: 1,
        incidentSimulation: { hiddenCause: "hidden" },
        incidentView: { observations: [{ stage: "early" }], pendingSectors: [] },
      } }],
    });
    const response = await GET(new Request("http://localhost/api/arena/placard/runs?resume=1&userId=foreign"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cultureActivity: { kind: "inspect", runId }, dailyCulture: [], serverNow: "2026-12-04T10:00:00Z" });
    expect(getKqPlayerRunsSnapshot).toHaveBeenCalledWith(customerId, {});
  });

  it("requires authentication before parsing or mutating", async () => {
    getCurrentCustomerSessionByBackend.mockResolvedValue(null);
    expect((await POST(request({}))).status).toBe(401);
    expect(startKqPlayerRun).not.toHaveBeenCalled();
  });

  it("passes a valid run and zone selection with authenticated ownership only", async () => {
    const runId = "11111111-1111-4111-8111-111111111111";
    getKqPlayerRunsSnapshot.mockResolvedValue({ activeRun: null, activeRuns: [] });
    const response = await GET(new Request(`http://localhost/api/arena/placard/runs?runId=${runId}&zoneId=starter&userId=foreign`));
    expect(response.status).toBe(200);
    expect(getKqPlayerRunsSnapshot).toHaveBeenCalledWith(customerId, { runId, zoneId: "starter" });
    expect(await response.json()).toEqual({ activeRun: null, activeRuns: [] });
  });

  it.each(["runId=invalid", "zoneId="])("rejects malformed selection before reading the database: %s", async query => {
    expect((await GET(new Request(`http://localhost/api/arena/placard/runs?${query}`))).status).toBe(400);
    expect(getKqPlayerRunsSnapshot).not.toHaveBeenCalled();
  });

  it("forwards the stable request key, assigned zone and exact confirmed energy", async () => {
    startKqPlayerRun.mockResolvedValue({ runId: "run-1", replayed: true });
    const payload = { zoneId: "starter", requestKey: "11111111-1111-4111-8111-111111111111", buddieCode: "HH2026-001", deckCodes: [], expectedEnergyCents: 123 };
    expect((await POST(request(payload))).status).toBe(201);
    expect(startKqPlayerRun).toHaveBeenCalledWith(customerId, expect.objectContaining(payload));
  });

  it("forwards the reviewed warehouse revision with a campaign launch", async () => {
    startKqPlayerRun.mockResolvedValue({ runId: "run-1" });
    const payload = { campaign: true, requestKey: "11111111-1111-4111-8111-111111111111", buddieCode: "HH2026-003", deckCodes: [], expectedWarehouseRevision: 4 };
    expect((await POST(request(payload))).status).toBe(201);
    expect(startKqPlayerRun).toHaveBeenCalledWith(customerId, expect.objectContaining(payload));
  });

  it.each(["starter", null])("forwards the reviewed autonomous reservation: %j", async expectedProductionReservedZoneId => {
    startKqPlayerRun.mockResolvedValue({ runId: "run-1" });
    const payload = { campaign: true, buddieCode: "HH2026-003", deckCodes: [], expectedProductionReservedZoneId };
    expect((await POST(request(payload))).status).toBe(201);
    expect(startKqPlayerRun).toHaveBeenCalledWith(customerId, expect.objectContaining(payload));
  });

  it.each(["", "  ", 42, false, {}, []])("rejects an invalid reviewed reservation: %j", async expectedProductionReservedZoneId => {
    expect((await POST(request({ campaign: true, buddieCode: "HH2026-003", deckCodes: [], expectedProductionReservedZoneId }))).status).toBe(400);
    expect(startKqPlayerRun).not.toHaveBeenCalled();
  });

  it.each([null, "4", 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])("rejects an invalid reviewed revision instead of dropping its precondition: %j", async expectedWarehouseRevision => {
    const response = await POST(request({ campaign: true, buddieCode: "HH2026-003", deckCodes: [], expectedWarehouseRevision }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Révision de l’aménagement invalide." });
    expect(startKqPlayerRun).not.toHaveBeenCalled();
  });

  it("starts the atomic run for the authenticated owner only", async () => {
    startKqPlayerRun.mockResolvedValue({ runId: "run-1", burnReceipt: { id: "burn-1" } });
    const payload = {
      buddieCode: "HH2026-003",
      deckCodes: ["BOTTE-001", "BOTTE-003"],
      cultureTokens: 2,
      heritageCode: "HERITAGE-005",
    };
    const response = await POST(request(payload));
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(startKqPlayerRun).toHaveBeenCalledWith(customerId, { ...payload, energyMode: "balanced", expectedEnergyCents: undefined });
  });

  it("rate limits repeated burn attempts per customer and IP", async () => {
    hitRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 42 });
    const response = await POST(request({}));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(startKqPlayerRun).not.toHaveBeenCalled();
    expect(logRateLimitRejection).toHaveBeenCalled();
  });

  it("accepts an explicitly empty deck without a substrate", async () => {
    startKqPlayerRun.mockResolvedValue({ runId: "run-soil", burnReceipt: null });
    const response = await POST(request({ buddieCode: "HH2026-003", deckCodes: [] }));
    expect(response.status).toBe(201);
    expect(startKqPlayerRun).toHaveBeenCalledWith(customerId, expect.objectContaining({ deckCodes: [] }));
  });

  it.each([undefined, null, "BOTTE-017", [17]])("rejects malformed decks instead of silently starting with no cards: %j", async (deckCodes) => {
    expect((await POST(request({ buddieCode: "HH2026-003", deckCodes }))).status).toBe(400);
    expect(startKqPlayerRun).not.toHaveBeenCalled();
  });

  it("returns a conflict with the remaining rotation and no start receipt", async () => {
    const message = "Ce Buddie sera disponible apr\u00e8s avoir utilis\u00e9 2 autres Buddies diff\u00e9rents.";
    startKqPlayerRun.mockRejectedValue(new Error(message));
    const response = await POST(request({ buddieCode: "HH2026-003", deckCodes: [] }));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: message });
  });

  it("does not expose unexpected Supabase errors", async () => {
    startKqPlayerRun.mockRejectedValue(new Error("[supabase:secret_table] private detail"));
    const response = await POST(request({
      buddieCode: "HH2026-003",
      deckCodes: ["BOTTE-001", "BOTTE-003"],
    }));
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain("secret_table");
  });
});
