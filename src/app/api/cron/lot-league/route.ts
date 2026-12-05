import { timingSafeEqual } from "node:crypto";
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
    const admitted = await db.rpc("rpc_kq_lot_league_admit", { p_limit: 10 });
    if (admitted.error || !Number.isSafeInteger(admitted.data)) throw new Error("admit_failed");
    const queue = await db.rpc("rpc_kq_lot_league_pending", { p_limit: 150 });
    if (queue.error || !Array.isArray(queue.data)) throw new Error("league_queue_failed");
    if (queue.data.length === 0) return Response.json({ admitted: admitted.data, decided: 0 }, { headers });
    const results = (queue.data as LotLeaguePair[]).map(resolveLotLeaguePair);
    const settled = await db.rpc("rpc_kq_lot_league_write", { p_results: results });
    if (settled.error || !Number.isSafeInteger(settled.data)) throw new Error("league_settle_failed");
    return Response.json({ admitted: admitted.data, decided: settled.data }, { headers });
  } catch {
    console.warn("[lot-league:cron] processing unavailable");
    return Response.json({ error: "Service unavailable" }, { status: 503, headers });
  }
}
