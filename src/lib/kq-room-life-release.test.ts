import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ identity:vi.fn(), admin:vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend:mocks.identity }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqMaintenanceAdminIdentity:mocks.admin }));

import { isKqRoomLifeEnabledForUser, isKqRoomLifeHostEnabled } from "./kq-room-life-release";

afterEach(()=>{ vi.unstubAllEnvs(); vi.resetAllMocks(); });
it("does not accept the sandbox switch on the production target", async () => {
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","1");
  vi.stubEnv("KQ_ROOM_LIFE_ADMIN_ROLLOUT","0");
  expect(isKqRoomLifeHostEnabled()).toBe(false);
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(false);
  expect(mocks.identity).not.toHaveBeenCalled();
});
it("requires maintenance, verified owner and the exact customer in production", async () => {
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("KQ_ROOM_LIFE_ADMIN_ROLLOUT","1");
  vi.stubEnv("KQ_GAME_MAINTENANCE","false");
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(false);
  expect(mocks.identity).not.toHaveBeenCalled();
  vi.stubEnv("KQ_GAME_MAINTENANCE","true");
  mocks.identity.mockResolvedValue({customerId:"owner",customer:{email:"owner@example.invalid"}});
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(false);
  mocks.admin.mockReturnValue(true);
  expect(await isKqRoomLifeEnabledForUser("other")).toBe(false);
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(true);
});
it("requires the isolated sandbox switch on other hosts", async () => {
  vi.stubEnv("VERCEL_ENV","preview");
  vi.stubEnv("KQ_ROOM_LIFE_ADMIN_ROLLOUT","1");
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","0");
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(false);
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","1");
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(true);
  expect(mocks.identity).not.toHaveBeenCalled();
});
