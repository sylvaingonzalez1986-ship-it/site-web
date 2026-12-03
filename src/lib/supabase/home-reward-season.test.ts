import { beforeEach, describe, expect, it, vi } from "vitest";
import { hasOpenHomeRewardSeason } from "./home-reward-season";

const mocks = vi.hoisted(() => ({ gate: vi.fn(), from: vi.fn(), read: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/kanab-quest-player-access", () => ({ isKqPublicPlayerApiEnabled: mocks.gate }));
vi.mock("@/lib/arena-shared-cache", () => ({ cacheArenaSharedRead: (_key: string, fn: () => unknown) => fn }));
vi.mock("./admin", () => ({ createSupabaseServiceClient: () => ({ from: mocks.from }) }));

const active = {
  status: "active",
  starts_at: "2020-01-01T00:00:00Z",
  ends_at: "2099-01-01T00:00:00Z",
  formula_version: "arena-customer-prizes-v3",
  ranking_formula_version: "arena-v3-tasting-first",
  min_human_battles: 3,
  surprise_bps: 1000,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.gate.mockReturnValue(true);
  mocks.from.mockReturnValue({
    select: () => ({ eq: () => ({ abortSignal: () => ({ maybeSingle: mocks.read }) }) }),
  });
  mocks.read.mockResolvedValue({ data: active, error: null });
});

describe("season advertised on the homepage", () => {
  it("uses only the active read model when public access is enabled", async () => {
    await expect(hasOpenHomeRewardSeason()).resolves.toBe(true);
    expect(mocks.from).toHaveBeenCalledWith("arena_customer_reward_seasons");
  });

  it("does not consult the database while the public gate is closed", async () => {
    mocks.gate.mockReturnValue(false);
    await expect(hasOpenHomeRewardSeason()).resolves.toBe(false);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each([
    { ends_at: "2020-02-01T00:00:00Z" },
    { starts_at: "2098-01-01T00:00:00Z" },
    { formula_version: "legacy" },
    { ranking_formula_version: "legacy" },
    { min_human_battles: 5 },
    { surprise_bps: 1500 },
  ])("omits a season that cannot use the published home terms: %j", async (overrides) => {
    mocks.read.mockResolvedValue({ data: { ...active, ...overrides }, error: null });
    await expect(hasOpenHomeRewardSeason()).resolves.toBe(false);
  });

  it("omits the Pot if status is unavailable", async () => {
    mocks.read.mockResolvedValue({ data: null, error: new Error("offline") });
    await expect(hasOpenHomeRewardSeason()).resolves.toBe(false);
  });
});
