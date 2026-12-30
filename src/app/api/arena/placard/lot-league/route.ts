import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request) {
  if (process.env.KQ_LOT_LEAGUE_ENABLED === "false" || !await isKqGameRequestEnabled()) {
    return Response.json({ error: "Introuvable." }, { status: 404, headers });
  }
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return Response.json({ error: "Non autorisé." }, { status: 401, headers });
  return Response.json({ error: "La Ligue des lots est close. Consulte tes récoltes." }, { status: 410, headers });
}
