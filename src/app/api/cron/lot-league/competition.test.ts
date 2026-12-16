import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc }) }));
vi.mock("@/lib/kq-lot-league", () => ({ resolveLotLeaguePair: (pair: unknown) => pair }));
import { GET } from "./route";

const request = () => new Request("https://test.invalid/api/cron/lot-league", { headers: { authorization: "Bearer cron-test" } });
describe("Ordonnancement indépendant des duels", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "cron-test");
    vi.stubEnv("KQ_GAME_MAINTENANCE", "false");
    vi.stubEnv("KQ_LOT_LEAGUE_ENABLED", "true");
    vi.stubEnv("KQ_COMPETITION_RANKED_ENABLED", "true");
    rpc.mockReset().mockImplementation(async (name: string) => {
      if (name === "rpc_kq_competition_pending") return { data: [{ id: "pair" }], error: null };
      if (name === "rpc_kq_competition_write") return { data: 1, error: null };
      if (name === "rpc_kq_lot_league_freeze") return { data: 0, error: null };
      return { data: [], error: null };
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("règle les nouveaux duels même si la ligue est désactivée", async () => {
    vi.stubEnv("KQ_LOT_LEAGUE_ENABLED", "false");
    const result = await GET(request());
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ competitionDecided: 1 });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["rpc_kq_competition_pending", "rpc_kq_competition_write"]);
  });

  it("règle les nouveaux duels même si le gel de la ligue échoue", async () => {
    rpc.mockImplementation(async (name: string) => {
      if (name === "rpc_kq_lot_league_freeze") throw new Error("league down");
      return { data: name === "rpc_kq_competition_pending" ? [{ id: "pair" }] : 1, error: null };
    });
    const result = await GET(request());
    expect(result.status).toBe(503);
    expect(rpc).toHaveBeenCalledWith("rpc_kq_competition_write", { p_results: [{ id: "pair" }] });
  });

  it("n’admet rien de nouveau en maintenance et conserve la file historique", async () => {
    vi.stubEnv("KQ_GAME_MAINTENANCE", "true");
    expect((await GET(request())).status).toBe(200);
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["rpc_kq_lot_league_pending"]);
  });

  it("ne lance jamais l’Arène sans son feu vert indépendant", async () => {
    vi.stubEnv("KQ_COMPETITION_RANKED_ENABLED", "false");
    expect((await GET(request())).status).toBe(200);
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["rpc_kq_lot_league_freeze", "rpc_kq_lot_league_pending"]);
  });
});
