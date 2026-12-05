import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (process.env.KQ_LOT_LEAGUE_ENABLED === "false" || !await isKqGameRequestEnabled()) {
    return Response.json({ error: "Introuvable." }, { status: 404, headers });
  }
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return Response.json({ error: "Non autorisé." }, { status: 401, headers });
  const season = new URL(request.url).searchParams.get("saison");
  if (season !== null && !/^[a-zA-Z0-9_-]{1,60}$/.test(season)) {
    return Response.json({ error: "Saison invalide." }, { status: 400, headers });
  }
  try {
    const result = await createSupabaseServiceClient().rpc("rpc_kq_lot_league_ranking", {
      p_user: session.customerId, p_season: season,
    });
    if (result.error || !result.data) throw new Error("league_read_failed");
    return Response.json(result.data, { headers });
  } catch {
    return Response.json({ error: "Classement momentanément indisponible." }, { status: 503, headers });
  }
}
