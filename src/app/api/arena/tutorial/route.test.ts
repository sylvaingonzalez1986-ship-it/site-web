import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { KQ_INITIAL_BETA_GENERATION } from "@/lib/kq-beta-generation";

const mocks = vi.hoisted(() => ({ session: vi.fn(), enabled: vi.fn(), profile: vi.fn(), generation: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: mocks.session }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: mocks.enabled }));
vi.mock("@/lib/supabase/arena-chanvrier-backend", () => ({ getChanvrierProfile: mocks.profile }));

vi.mock("@/lib/arena-beta-reset-server", () => ({ resolveArenaBetaResetVersion: mocks.generation }));

describe("Quartier character entry", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.session.mockResolvedValue({ customerId: "player" });
    mocks.enabled.mockResolvedValue(true);
    mocks.generation.mockResolvedValue(null);
  });
  it("reads only the authenticated player's character", async () => {
    mocks.profile.mockResolvedValue(null);
    const response = await GET();
    expect(await response.json()).toEqual({ userId: "player", chanvrier: null, gameGeneration: KQ_INITIAL_BETA_GENERATION });
    expect(mocks.profile).toHaveBeenCalledExactlyOnceWith("player");
    expect(mocks.generation).toHaveBeenCalledExactlyOnceWith("player", true);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });
  it("requires both a session and access to the game", async () => {
    mocks.enabled.mockResolvedValue(false);
    expect((await GET()).status).toBe(404);
    mocks.session.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(mocks.generation).not.toHaveBeenCalled();
  });
  it("returns only the authenticated player's resolved generation", async () => {
    mocks.profile.mockResolvedValue(null);
    mocks.generation.mockResolvedValue("beta-fixture-v2");
    const response = await GET();
    expect(await response.json()).toEqual({ userId: "player", chanvrier: null, gameGeneration: "beta-fixture-v2" });
    expect(mocks.generation).toHaveBeenCalledExactlyOnceWith("player", true);
  });
  it("does not substitute the old generation when that lookup fails", async () => {
    mocks.profile.mockResolvedValue(null);
    mocks.generation.mockRejectedValue(new Error("database"));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).not.toHaveProperty("gameGeneration");
  });
  it("allows retry when the profile is unavailable", async () => {
    mocks.profile.mockRejectedValue(new Error("database"));
    expect((await GET()).status).toBe(503);
  });
});
