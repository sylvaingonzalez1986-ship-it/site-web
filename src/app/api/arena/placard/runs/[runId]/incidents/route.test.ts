import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ session: vi.fn(), access: vi.fn(), rate: vi.fn(), log: vi.fn(), clock: vi.fn(), apply: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: mock.session }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: mock.access }));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp: () => "127.0.0.1", hitRateLimit: mock.rate, logRateLimitRejection: mock.log }));
vi.mock("@/lib/supabase/kanab-quest-culture-cycle-backend", () => ({ settleKqCultureCycles: mock.clock }));
vi.mock("@/lib/supabase/kanab-quest-incidents-backend", () => ({ applyKqIncidentAction: mock.apply }));
import { POST } from "./route";

const request = (body: unknown) => new Request("https://lcb.example.test/api/arena/placard/runs/culture/incidents", {
  method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" },
});
const ctx = { params: Promise.resolve({ runId: "culture" }) };
const clock = { serverNow: "2026-12-07T08:00:00Z", businessStartedAt: "2026-12-01T08:00:00Z" };

describe("living incident action entry point", () => {
  beforeEach(() => {
    vi.clearAllMocks(); mock.access.mockResolvedValue(true); mock.rate.mockResolvedValue({ allowed: true });
    mock.session.mockResolvedValue({ customerId: "authenticated-player" }); mock.clock.mockResolvedValue(clock);
    mock.apply.mockResolvedValue({ incidentView: { observations: [] } });
  });

  it("uses only the session owner and server clock; the browser cannot pass a cause or a simulation", async () => {
    const response = await POST(request({ id:"first", action:"inspect", userId:"other", serverNow:"2099", cause:"MITES", simulation:{ day:999 } }), ctx);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    await expect(response.json()).resolves.toEqual({ state:{ incidentView:{observations:[]} } });
    expect(mock.clock).toHaveBeenCalledExactlyOnceWith("authenticated-player");
    expect(mock.apply).toHaveBeenCalledExactlyOnceWith("authenticated-player","culture","first","inspect",clock);
  });

  it("refuses unauthorized or malformed commands before loading the save", async () => {
    mock.session.mockResolvedValueOnce(null);
    expect((await POST(request({ id:"first", action:"isolate" }), ctx)).status).toBe(401);
    expect((await POST(request({ id:"first", action:"invented" }), ctx)).status).toBe(400);
    expect((await POST(request({ id:"includes spaces", action:"isolate" }), ctx)).status).toBe(400);
    expect(mock.clock).not.toHaveBeenCalled();
    expect(mock.apply).not.toHaveBeenCalled();
  });

  it("does not expose server errors or private incident state on an unavailable action", async () => {
    mock.apply.mockRejectedValueOnce(new Error("private cause MITES"));
    const response = await POST(request({ id:"first", action:"isolate" }), ctx);
    expect(response.status).toBe(409);
    expect(await response.text()).not.toContain("MITES");
  });
});
