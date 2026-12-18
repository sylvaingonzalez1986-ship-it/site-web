import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

describe("Kanab Quest release freeze", () => {
  const request = (path: string, method = "GET") => new NextRequest("https://example.test" + path, {
    method,
    headers: { host: "example.test", origin: "https://example.test", cookie: "sb-local-auth-token=fixture" },
  });

  it.each([
    ["/api/arena/placard/warehouse?layout=drying", "GET"],
    ["/api/arena/placard/warehouse", "PATCH"],
    ["/api/arena/placard/bootstrap", "GET"],
    ["/api/admin/placard/runs/fixture/actions", "POST"],
    ["/api/admin/arena/customer-rewards", "GET"],
    ["/api/account/order-cash-rewards", "POST"],
    ["/api/contest/producer-rewards", "POST"],
    ["/api/contest/badges/claim/", "POST"],
    ["/api/cron/placard-crypto", "GET"],
    ["/api/cron/placard-online", "GET"],
    ["/api/cron/lot-league", "GET"],
  ])("closes %s %s before admin, player or cron processing", async (path, method) => {
    vi.stubEnv("KQ_RELEASE_FREEZE", "true");
    const result = await proxy(request(path, method));
    expect(result.status).toBe(503);
    expect(result.headers.get("Cache-Control")).toContain("no-store");
    expect(await result.json()).toMatchObject({ code: "kq_release_freeze" });
  });

  it("keeps the storefront, checkout, payment tasks, notebook and login behavior unchanged", async () => {
    const paths = [
      ["/boutique", "GET"], ["/api/checkout/viva/webhook", "POST"],
      ["/api/support/swiss-bitcoin-pay/webhook", "POST"], ["/api/cron/swiss-bitcoin-pay", "GET"],
      ["/api/cron/support-payments", "GET"], ["/api/contest/reviews", "POST"],
      ["/api/account/login", "POST"], ["/api/account/order-cash-rewards", "GET"],
    ];
    for (const [path, method] of paths) {
      vi.stubEnv("KQ_RELEASE_FREEZE", "");
      const normal = await proxy(request(path, method));
      vi.stubEnv("KQ_RELEASE_FREEZE", "true");
      const during = await proxy(request(path, method));
      expect([during.status, during.headers.get("location")]).toEqual([normal.status, normal.headers.get("location")]);
      expect(during.status).not.toBe(503);
    }
  });

  it("keeps the current route handling by default and closes the real game entry only when explicit", async () => {
    vi.stubEnv("KQ_RELEASE_FREEZE", "true");
    const closed = await proxy(request("/arene/placard"));
    expect(closed.status).toBe(503);
    expect(await closed.text()).toContain("maintenance");
    vi.stubEnv("KQ_RELEASE_FREEZE", "false");
    expect((await proxy(request("/arene/placard"))).status).not.toBe(503);
  });
});
