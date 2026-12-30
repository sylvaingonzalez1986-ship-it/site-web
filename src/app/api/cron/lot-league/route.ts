import { timingSafeEqual } from "node:crypto";
import { isKqMaintenanceEnabled } from "@/lib/kq-maintenance";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { resolveLotLeaguePair, type LotLeaguePair } from "@/lib/kq-lot-league";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  // The legacy flower league is closed; keep the cards competition independent.
  const leagueEnabled = false;
  const maintenance = isKqMaintenanceEnabled();
  const competitionEnabled = !maintenance && process.env.KQ_COMPETITION_RANKED_ENABLED === "true";
  if (!leagueEnabled && !competitionEnabled) return Response.json({ status: "disabled" }, { headers });
  try {
    const db = createSupabaseServiceClient();
    const [league, competition] = await Promise.allSettled([
      leagueEnabled ? settleLegacyLeague(db, maintenance) : Promise.resolve({ admitted: 0, decided: 0 }),
      competitionEnabled ? settleCompetition(db) : Promise.resolve(0),
    ]);
    if (league.status === "rejected") console.warn("[lot-league:cron] legacy processing unavailable");
    if (competition.status === "rejected") console.warn("[lot-league:cron] competition processing unavailable");
    if (league.status === "rejected" || competition.status === "rejected") {
      return Response.json({ error: "Service unavailable" }, { status: 503, headers });
    }
    return Response.json({ ...league.value, ...(competition.value ? { competitionDecided: competition.value } : {}) }, { headers });
  } catch {
    console.warn("[lot-league:cron] processing unavailable");
    return Response.json({ error: "Service unavailable" }, { status: 503, headers });
  }
}

type ServiceClient = ReturnType<typeof createSupabaseServiceClient>;

async function settleLegacyLeague(db: ServiceClient, maintenance: boolean) {
  // Current results can finish; do not generate a new public roster in maintenance.
  const admitted = maintenance ? {data:0,error:null} : await db.rpc("rpc_kq_lot_league_freeze");
  if (admitted.error || !Number.isSafeInteger(admitted.data)) throw new Error("admit_failed");
  let decided = 0;
  for (let batch = 0; batch < 2; batch++) {
    const queue = await db.rpc("rpc_kq_lot_league_pending", { p_limit: 150 });
    if (queue.error || !Array.isArray(queue.data)) throw new Error("league_queue_failed");
    if (queue.data.length === 0) break;
    const results = (queue.data as LotLeaguePair[]).map(resolveLotLeaguePair);
    const settled = await db.rpc("rpc_kq_lot_league_write", { p_results: results });
    if (settled.error || !Number.isSafeInteger(settled.data)) throw new Error("league_settle_failed");
    decided += settled.data;
    if (queue.data.length < 150 || settled.data === 0) break;
  }
  return { admitted: admitted.data, decided };
}

async function settleCompetition(db: ServiceClient) {
  // Preserve the existing per-run bound. The leaderboard only counts cycles
  // with every verdict persisted, regardless of how many cron runs they take.
  const queued = await db.rpc("rpc_kq_competition_pending", { p_limit: 150 });
  if (queued.error || !Array.isArray(queued.data)) throw new Error("competition_queue_failed");
  if (!queued.data.length) return 0;
  const outcomes = (queued.data as LotLeaguePair[]).map(resolveLotLeaguePair);
  const settled = await db.rpc("rpc_kq_competition_write", { p_results: outcomes });
  if (settled.error || !Number.isSafeInteger(settled.data)) throw new Error("competition_settle_failed");
  return settled.data;
}
