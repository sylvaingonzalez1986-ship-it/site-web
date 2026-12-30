import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, _context: { params: Promise<{ battleId: string }> }) {
  if (!await isKqGameRequestEnabled()) {
    return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const ip = getRequestIp(request);
  const key = `kq_battle_verdict:${session.customerId}:${ip}`;
  const rateLimit = await hitRateLimit({ key, windowSeconds: 600, maxHits: 10 });
  if (!rateLimit.allowed) {
    logRateLimitRejection({
      endpoint: "POST /api/arena/placard/battles/[battleId]/verdict",
      key,
      ip,
      actorEmail: session.customer.email,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
      maxHits: 10,
      windowSeconds: 600,
    });
    return NextResponse.json({ error: "Trop de demandes de verdict." }, {
      status: 429,
      headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
    });
  }
  return NextResponse.json({error:"Les duels de fleurs sont clos. Retrouve le jury individuel dans Mes récoltes."},
    {status:410,headers:{"Cache-Control":"private, no-store, max-age=0"}});
}
