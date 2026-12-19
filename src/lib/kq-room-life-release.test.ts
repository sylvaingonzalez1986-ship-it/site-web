import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ identity:vi.fn(), allowed:vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend:mocks.identity }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqPlayerIdentityEnabled:mocks.allowed }));

import { isKqRoomLifeEnabledForUser, isKqRoomLifeHostEnabled } from "./kq-room-life-release";

afterEach(()=>{ vi.unstubAllEnvs(); vi.resetAllMocks(); });
it("does not grant access without a production session", async () => {
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","1");
  vi.stubEnv("KQ_ROOM_LIFE_ADMIN_ROLLOUT","0");
  expect(isKqRoomLifeHostEnabled()).toBe(true);
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(false);
  expect(mocks.allowed).not.toHaveBeenCalled();
});
it("admits only the verified player for their own equipment", async () => {
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("KQ_ROOM_LIFE_ADMIN_ROLLOUT","1");
  vi.stubEnv("KQ_GAME_MAINTENANCE","false");
  mocks.allowed.mockResolvedValue(false);
  mocks.identity.mockResolvedValue({customerId:"owner",customer:{email:"owner@example.invalid"}});
  expect(await isKqRoomLifeEnabledForUser("owner")).toBe(false);
  mocks.allowed.mockResolvedValue(true);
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
