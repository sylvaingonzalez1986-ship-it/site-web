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
  if (process.env.KQ_LOT_LEAGUE_ENABLED === "false") return Response.json({ status: "disabled" }, { headers });
  try {
    const db = createSupabaseServiceClient();
    // Current results can finish; do not generate a new public roster while
    // the owner alone is rehearsing the release.
    const admitted = isKqMaintenanceEnabled() ? {data:0,error:null} : await db.rpc("rpc_kq_lot_league_freeze");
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
    let competitionDecided = 0;
    // Keep the new format behind its own release flag; the old league keeps
    // receiving and settling exactly the same results as before.
    if (!isKqMaintenanceEnabled() && process.env.KQ_COMPETITION_RANKED_ENABLED === "true") {
      const queued = await db.rpc("rpc_kq_competition_pending", { p_limit: 150 });
      if (queued.error || !Array.isArray(queued.data)) throw new Error("competition_queue_failed");
      if (queued.data.length) {
        const outcomes = (queued.data as LotLeaguePair[]).map(resolveLotLeaguePair);
        const settled = await db.rpc("rpc_kq_competition_write", { p_results: outcomes });
        if (settled.error || !Number.isSafeInteger(settled.data)) throw new Error("competition_settle_failed");
        competitionDecided = settled.data;
      }
    }
    return Response.json({ admitted: admitted.data, decided, ...(competitionDecided ? { competitionDecided } : {}) }, { headers });
  } catch {
    console.warn("[lot-league:cron] processing unavailable");
    return Response.json({ error: "Service unavailable" }, { status: 503, headers });
  }
}
