import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), draw: vi.fn(), present: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: mocks.session }));
vi.mock("@/lib/supabase/monthly-review-draw-backend", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/supabase/monthly-review-draw-backend")>(),
  getMonthlyReviewDraw: mocks.draw,
  presentMonthlyDraw: mocks.present,
}));
import { GET, POST } from "./route";

const launch = { drawDate: "2027-01-01", action: "launch", attemptId: "22222222-2222-4222-8222-222222222222" };
function request(payload: unknown, origin = "https://shop.example") {
  return new Request("https://shop.example/api/contest/monthly-draw", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(payload),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CONTEST_NOTEBOOK_ENABLED", "true");
  vi.stubEnv("CONTEST_FEATURE_ENABLED", "false");
  vi.stubEnv("CONTEST_BETA_ACCESS_ENABLED", "true");
  mocks.session.mockResolvedValue({ customerId: "session-customer" });
  mocks.draw.mockResolvedValue({ prizeGrams: 10 });
});
afterEach(() => vi.unstubAllEnvs());

describe("monthly review draw API", () => {
  it("uses the session identity and opens independently of the game's beta", async () => {
    const response = await GET(request(null));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ draw: { prizeGrams: 10 } });
    expect(mocks.session).toHaveBeenCalledWith("identity");
    expect(mocks.draw).toHaveBeenCalledWith("session-customer");
    expect(response.headers.get("Cache-Control")).toContain("private, no-store");
  });
  it("requests a public preview for guests without inventing a customer identity", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await GET(request(null))).status).toBe(200);
    expect(mocks.draw).toHaveBeenCalledWith(null);
  });
  it("keeps the customer draw independent of the notebook feature switch", async () => {
    vi.stubEnv("CONTEST_NOTEBOOK_ENABLED", "false");
    expect((await GET(request(null))).status).toBe(200);
    expect(mocks.draw).toHaveBeenCalledWith("session-customer");
  });
  it("reports unavailability without leaking database errors or reporting zero participants", async () => {
    mocks.draw.mockRejectedValue(new Error("private SQL candidates"));
    const response = await GET(request(null));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Tirage mensuel momentanément indisponible." });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });
  it("never falls back to a guest preview after a session lookup fails", async () => {
    mocks.session.mockRejectedValue(new Error("auth unavailable"));
    expect((await GET(request(null))).status).toBe(503);
    expect(mocks.draw).not.toHaveBeenCalled();
  });
  it("blocks stale tabs on both read and launch when the signed-in customer changed", async () => {
    const stale = request(launch);
    stale.headers.set("X-Draw-Account", "previous-customer");
    expect((await GET(stale)).status).toBe(401);
    expect((await POST(stale)).status).toBe(401);
    expect(mocks.draw).not.toHaveBeenCalled();
    expect(mocks.present).not.toHaveBeenCalled();
  });
  it("uses only the session identity when presenting a result", async () => {
    const result = { reveal: { drawDate: launch.drawDate, state: "launched", outcome: "lost", firstLaunch: true } };
    mocks.present.mockResolvedValue(result);
    const response = await POST(request({ ...launch, customerId: "another-user", outcome: "won" }));
    expect(await response.json()).toEqual(result);
    expect(mocks.present).toHaveBeenCalledExactlyOnceWith("session-customer", launch);
  });
  it("refuses cross-origin mutation, anonymous presentation and invalid transitions", async () => {
    expect((await POST(request(launch, "https://other.example"))).status).toBe(403);
    expect((await POST(request({ ...launch, attemptId: null }))).status).toBe(400);
    expect((await POST(request({ ...launch, padding: " ".repeat(1024) }))).status).toBe(413);
    mocks.session.mockResolvedValue(null);
    expect((await POST(request(launch))).status).toBe(401);
    expect(mocks.present).not.toHaveBeenCalled();
  });
  it.each([["not-found", 404], ["busy", 409]])("returns %s as a distinct status", async (error, status) => {
    mocks.present.mockResolvedValue({ error });
    expect((await POST(request(launch))).status).toBe(status);
  });
});
