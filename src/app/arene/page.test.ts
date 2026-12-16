import { afterEach, expect, it, vi } from "vitest";
import ArenaPage from "./page";
import { ADMIN_ALLOWED_EMAIL } from "@/lib/admin-allowlist";

const { session } = vi.hoisted(() => ({session: vi.fn()}));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: session }));
vi.mock("@/components/contest/ContestArenaPage", () => ({ ContestArenaPage: () => null }));
vi.mock("@/components/contest/KanabQuestMaintenance", () => ({ KanabQuestMaintenance: () => null }));
afterEach(() => {vi.unstubAllEnvs(); session.mockReset();});

it("keeps the illustrated lobby and only gates an explicit play link", async () => {
  vi.stubEnv("KQ_GAME_MAINTENANCE","true");
  vi.stubEnv("CONTEST_FEATURE_ENABLED","true");
  vi.stubEnv("CONTEST_FEATURE_ALLOW_PRODUCTION","true");
  vi.stubEnv("ADMIN_ALLOWED_EMAILS",ADMIN_ALLOWED_EMAIL);
  session.mockResolvedValue(null);
  expect((await ArenaPage({searchParams: Promise.resolve({})})).type.name).toBe("ContestArenaPage");
  expect(session).not.toHaveBeenCalled();
  expect((await ArenaPage({searchParams: Promise.resolve({vue:"jouer"})})).type.name).toBe("KanabQuestMaintenance");
  session.mockResolvedValue({customerId:"owner",customer:{email:ADMIN_ALLOWED_EMAIL}});
  await expect(ArenaPage({searchParams:Promise.resolve({mode:"jouer"})})).rejects.toMatchObject({digest:"NEXT_REDIRECT;replace;/arene/placard;307;"});
  session.mockClear();
  expect((await ArenaPage({searchParams:Promise.resolve({vue:"classement"})})).type.name).toBe("ContestArenaPage");
  expect(session).not.toHaveBeenCalled();
});
