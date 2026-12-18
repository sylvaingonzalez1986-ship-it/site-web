import { NextResponse } from "next/server";
import { resolveArenaBetaResetVersion } from "@/lib/arena-beta-reset-server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { KQ_INITIAL_BETA_GENERATION } from "@/lib/kq-beta-generation";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session) return NextResponse.json({ error: "Reconnecte-toi au jeu." }, { status: 401, headers });
    if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Le jeu est momentanément indisponible." }, { status: 404, headers });
    const version = await resolveArenaBetaResetVersion(session.customerId, true);
    return NextResponse.json({ gameGeneration: version ?? KQ_INITIAL_BETA_GENERATION }, { headers });
  } catch {
    return NextResponse.json({ error: "Impossible de vérifier la version du jeu." }, { status: 503, headers });
  }
}
