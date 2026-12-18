import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_ALLOWED_EMAIL } from "@/lib/admin-allowlist";
import { ARENA_OPENING_AT } from "@/lib/arena-opening";

const openingAt = Date.parse(ARENA_OPENING_AT);

const mocks = vi.hoisted(() => ({ session: vi.fn(), introduction: vi.fn(), lookupNotice: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: mocks.session }));
vi.mock("@/components/contest/ArenaGameEntry", () => ({ ArenaGameEntry: () => null }));
vi.mock("@/lib/supabase/arena-introduction-backend", () => ({ getArenaIntroductionState: mocks.introduction }));
vi.mock("@/lib/supabase/arena-beta-connection", () => ({ getArenaBetaConnectionKey: async () => "test-connection" }));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseServiceClient: () => ({ from: (table: string) => ({
    select: (column: string) => ({
      eq: (filter: string, value: string) => ({ maybeSingle: () => mocks.lookupNotice(table, column, filter, value) }),
    }),
  }) }),
}));

import PlacardPlayerPage from "./page";

function renderPage(query: Record<string, string | string[] | undefined> = {}) {
  return PlacardPlayerPage({ searchParams: Promise.resolve(query) });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(openingAt + 1);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("KQ_GAME_MAINTENANCE", "false");
  vi.stubEnv("KQ_BETA_RESET_NOTICE_VERSION", "");
  vi.stubEnv("KQ_BETA_RESET_NOTICE_OWNERS", "");
  vi.stubEnv("CONTEST_FEATURE_ENABLED", "true");
  vi.stubEnv("CONTEST_FEATURE_ALLOW_PRODUCTION", "true");
  vi.stubEnv("CONTEST_BETA_ACCESS_ENABLED", "true");
  vi.stubEnv("KQ_PLAYER_API_LIVE", "false");
  mocks.session.mockResolvedValue(null);
  mocks.introduction.mockResolvedValue("new");
});

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("Placard page entry", () => {
  it("shows maintenance to unsigned visitors and signed-in beta players", async () => {
    vi.stubEnv("KQ_GAME_MAINTENANCE", "true");
    for (const session of [null, { customerId: "player", customer: { email: "ordinary@example.test", contestBetaEnabled: true } }]) {
      mocks.session.mockResolvedValue(session);
      const result = await renderPage({ view: "workshop", admin: "1" });
      expect(result.type.name).toBe("KanabQuestMaintenance");
    }
  });

  it("renders the real game only for the verified owner during maintenance", async () => {
    vi.stubEnv("KQ_GAME_MAINTENANCE", "true");
    vi.stubEnv("ADMIN_ALLOWED_EMAILS", ADMIN_ALLOWED_EMAIL);
    mocks.session.mockResolvedValue({customerId: "owner-id", customer: {email: ADMIN_ALLOWED_EMAIL}});
    const result = await renderPage({ view: "workshop" });
    expect(result.key).toBe("owner-id");
    expect(result.props.userId).toBe("owner-id");
    expect(result.props.roomEquipmentAdmin).toBe(true);
    expect(mocks.session).toHaveBeenCalledExactlyOnceWith("identity");
  });
  it("does not enable the room-equipment trial outside the maintenance gate", async () => {
    vi.stubEnv("KQ_PLAYER_API_LIVE", "true");
    mocks.session.mockResolvedValue({customerId: "player-id", customer: {email: "ordinary@example.test"}});
    const result = await renderPage({ admin: "1", roomEquipmentAdmin: "true" });
    expect(result.props.roomEquipmentAdmin).toBeUndefined();
  });

  it("sends a visitor without a customer session to login with a return to the Placard", async () => {
    vi.stubEnv("CONTEST_BETA_ACCESS_ENABLED", "false");
    await expect(renderPage()).rejects.toMatchObject({
      digest: "NEXT_REDIRECT;replace;/compte/connexion?next=%2Farene%2Fplacard;307;",
    });
    expect(mocks.introduction).not.toHaveBeenCalled();
  });

  it.each([
    { view: "staff", employee: "employee-a" },
    { view: "workshop", section: "processing", workshop: "trim", flower: "flower-b", employee: "employee-a", from: "harvests", fromSection: "storage", fromFlower: "flower-b" },
    { world: "3d", view: "game", zone: "zone-a", run: "run-a", from: "missions" },
  ])("returns a logged-out player to the same Staff or Trim context: %j", async query => {
    const error = await renderPage(query).catch(error => error);
    const login = new URL(error.digest.split(";")[2], "https://example.test");
    const destination = new URL(login.searchParams.get("next")!, login.origin);
    expect(login.pathname).toBe("/compte/connexion");
    expect(destination.origin).toBe(login.origin);
    expect(destination.pathname).toBe("/arene/placard");
    expect(Object.fromEntries(destination.searchParams)).toEqual(query);
    expect(mocks.introduction).not.toHaveBeenCalled();
  });

  it("preserves repeated and encoded query values without treating a nested next as the destination", async () => {
    const query = {
      view: ["workshop", "staff"],
      flower: "lot & reprise + été 20% #1",
      employee: ["employee/a", "employee?b=1"],
      from: "",
      next: "https://elsewhere.invalid/compte?view=staff",
      absent: undefined,
    };
    const error = await renderPage(query).catch(error => error);
    const login = new URL(error.digest.split(";")[2], "https://example.test");
    const destination = new URL(login.searchParams.get("next")!, login.origin);
    expect([...login.searchParams.keys()]).toEqual(["next"]);
    expect(destination.origin).toBe(login.origin);
    expect(destination.pathname).toBe("/arene/placard");
    expect(destination.searchParams.getAll("view")).toEqual(query.view);
    expect(destination.searchParams.get("flower")).toBe(query.flower);
    expect(destination.searchParams.getAll("employee")).toEqual(query.employee);
    expect(destination.searchParams.get("from")).toBe("");
    expect(destination.searchParams.get("next")).toBe(query.next);
    expect(destination.searchParams.has("absent")).toBe(false);
    expect(destination.hash).toBe("");
  });

  it.each(["employee\\other", "employee\nother", "%255celsewhere.invalid"])("falls back safely when a query makes the return path unsafe: %j", async employee => {
    await expect(renderPage({ view: "staff", employee })).rejects.toMatchObject({
      digest: "NEXT_REDIRECT;replace;/compte/connexion?next=%2Farene%2Fplacard;307;",
    });
  });

  it("keeps the page unavailable when the module is disabled", async () => {
    vi.stubEnv("CONTEST_FEATURE_ENABLED", "false");
    await expect(renderPage()).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
    expect(mocks.session).not.toHaveBeenCalled();
    expect(mocks.introduction).not.toHaveBeenCalled();
  });

  it("still denies a connected customer without admin or beta access", async () => {
    mocks.session.mockResolvedValue({
      customerId: "ordinary-customer",
      customer: { email: "ordinary@example.test", contestBetaEnabled: false },
    });
    await expect(renderPage()).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
    expect(mocks.introduction).not.toHaveBeenCalled();
  });

  it("opens an ordinary customer's own quarter during the public beta", async () => {
    vi.stubEnv("CONTEST_BETA_ACCESS_ENABLED", "false");
    mocks.session.mockResolvedValue({ customerId: "ordinary-id", customer: { email: "ordinary@example.test", contestBetaEnabled: false } });
    const entry = await renderPage();
    expect(entry.key).toBe("ordinary-id");
    expect(entry.props).toEqual({ userId: "ordinary-id", connectionKey: "test-connection", betaConnectionKey: null });
    expect(mocks.session).toHaveBeenCalledExactlyOnceWith("identity");
  });

  it("only requests the authenticated owner's committed database notice", async () => {
    vi.stubEnv("CONTEST_BETA_ACCESS_ENABLED", "false");
    const owners = ["10000000-0000-4000-8000-000000000001", "10000000-0000-4000-8000-000000000002",
      "10000000-0000-4000-8000-000000000003"];
    const outsider = "10000000-0000-4000-8000-000000000004";
    mocks.lookupNotice.mockImplementation((_t, _c, _f, id) => Promise.resolve({
      data: owners.includes(id) ? { version: "ecosysteme-2026-12-18" } : null,
    }));
    for (const owner of owners) {
      mocks.session.mockResolvedValue({ customerId: owner, customer: {} });
      expect((await renderPage()).props.resetVersion).toBe("ecosysteme-2026-12-18");
    }
    mocks.session.mockResolvedValue({ customerId: outsider, customer: {} });
    expect((await renderPage({ userId: owners[0] })).props).not.toHaveProperty("resetVersion");
    expect(mocks.lookupNotice).toHaveBeenLastCalledWith("kq_beta_reset_notices", "version", "user_id", outsider);
  });

  it("targets a reset notice from the server session in the public beta, not query parameters", async () => {
    vi.stubEnv("CONTEST_BETA_ACCESS_ENABLED", "false");
    vi.stubEnv("KQ_BETA_RESET_NOTICE_VERSION", "ecosysteme-2026-12-18");
    vi.stubEnv("KQ_BETA_RESET_NOTICE_OWNERS", "another-player, affected-player");
    mocks.session.mockResolvedValue({ customerId: "affected-player", customer: {} });
    expect((await renderPage()).props.resetVersion).toBe("ecosysteme-2026-12-18");
    mocks.session.mockResolvedValue({ customerId: "unaffected-player", customer: {} });
    expect((await renderPage({ resetVersion: "ecosysteme-2026-12-18", userId: "affected-player" })).props).not.toHaveProperty("resetVersion");
  });

  it("does not show the reset copy until an actual campaign is configured", async () => {
    vi.stubEnv("CONTEST_BETA_ACCESS_ENABLED", "false");
    vi.stubEnv("KQ_BETA_RESET_NOTICE_OWNERS", "affected-player");
    mocks.session.mockResolvedValue({ customerId: "affected-player", customer: {} });
    expect((await renderPage()).props).not.toHaveProperty("resetVersion");
  });

  it("opens the verified player's quarter independently of the retired introduction", async () => {
    mocks.session.mockResolvedValue({ customerId: "verified-id", customer: { email: "player@example.test", contestBetaEnabled: true } });
    const entry = await renderPage();
    expect(mocks.introduction).not.toHaveBeenCalled();
    expect(entry.props).toEqual({ userId: "verified-id", connectionKey: "test-connection", betaConnectionKey: "test-connection" });
    expect(entry.key).toBe("verified-id");
  });

  it("returns a signed-out player with a 2D bookmark to the same activity in 3D", async () => {
    const query = { world: "2d", view: "treasury", pole: "bank" };
    const error = await renderPage(query).catch(error => error);
    const login = new URL(error.digest.split(";")[2], "https://example.test");
    expect(login.searchParams.get("next")).toBe("/arene/placard?world=3d&view=treasury&pole=bank");
  });

  it.each([{ world: "2d" }, { world: "3d" }, { world: "invalid" }, { world: ["3d", "2d"] }])("ignores presentation overrides at the game entry: %j", async query => {
    mocks.session.mockResolvedValue({ customerId: "verified-id", customer: { email: "player@example.test", contestBetaEnabled: true } });
    const entry = await renderPage(query);
    expect(entry.props).not.toHaveProperty("worldMode");
  });
});

it.each([true, false])("allows only beta players into the Placard before opening: %s", async beta => {
  vi.spyOn(Date, "now").mockReturnValue(openingAt - 1);
  mocks.session.mockResolvedValue({ customerId: "verified-id", customer: { email: "player@example.test", contestBetaEnabled: beta } });
  if (beta) expect(await renderPage()).toBeTruthy();
  else await expect(renderPage()).rejects.toMatchObject({ digest: "NEXT_REDIRECT;replace;/arene?mode=jouer&ouverture=1;307;" });
});
