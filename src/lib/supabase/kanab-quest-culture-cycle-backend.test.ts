import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("./admin", () => ({ createSupabaseServiceClient: () => ({ rpc }) }));

import { settleKqCultureCycles } from "./kanab-quest-culture-cycle-backend";

const owner = "11000000-0000-4000-8000-000000000001";
const clock = {
  serverNow: "2026-10-13T12:00:00.000Z",
  businessStartedAt: "2026-10-01T00:00:00.000Z",
};

describe("culture clock boundary", () => {
  beforeEach(() => rpc.mockReset());

  it("uses the authoritative time without settling a lot when none is due", async () => {
    rpc.mockResolvedValue({ data: { ...clock, pending: [] }, error: null });

    expect(await settleKqCultureCycles(owner)).toEqual(clock);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_culture_cycle_clock", { p_user_id: owner });
  });

  it("propagates a real database failure rather than falling back to local time", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied" } });

    await expect(settleKqCultureCycles(owner)).rejects.toThrow("[supabase:kq-culture-clock] permission denied");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
