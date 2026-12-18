import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { resolveArenaBetaResetVersion } from "@/lib/arena-beta-reset-server";
import { KQ_INITIAL_BETA_GENERATION } from "@/lib/kq-beta-generation";
import { getChanvrierProfile } from "@/lib/supabase/arena-chanvrier-backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session) return NextResponse.json({ error: "Connecte-toi pour découvrir le parcours." }, { status: 401, headers });
    if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Parcours indisponible." }, { status: 404, headers });
    const [chanvrier, version] = await Promise.all([
      getChanvrierProfile(session.customerId),
      resolveArenaBetaResetVersion(session.customerId, true),
    ]);
    return NextResponse.json({ userId: session.customerId, chanvrier, gameGeneration: version ?? KQ_INITIAL_BETA_GENERATION }, { headers });
  } catch {
    return NextResponse.json({ error: "Le personnage est momentanément indisponible." }, { status: 503, headers });
  }
}
