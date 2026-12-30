import { readRequestBody } from "@/lib/body-size-guard";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const rateLimit = await hitRateLimit({
    key: `kq_bot_battle:${session.customerId}:${getRequestIp(request)}`,
    windowSeconds: 3600,
    maxHits: 12,
  });
  if (!rateLimit.allowed) {
    logRateLimitRejection({
      endpoint: "POST /api/arena/placard/bot-battles",
      key: `kq_bot_battle:${session.customerId}:${getRequestIp(request)}`,
      ip: getRequestIp(request),
      actorEmail: session.customer.email,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
      maxHits: 12,
      windowSeconds: 3600,
    });
    return NextResponse.json({ error: "Trop de tentatives rapprochées." }, {
      status: 429,
      headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
    });
  }
  const boundedBody = await readRequestBody(request);
  if (!boundedBody.ok) return boundedBody.response;
  const body = await boundedBody.body.json().catch(() => null) as null | Record<string, unknown>;
  const flowerId = typeof body?.flowerId === "string" ? body.flowerId : "";
  if (!flowerId) return NextResponse.json({ error: "Fleur manquante." }, { status: 400 });
  return NextResponse.json({error:"Les duels de fleurs sont clos. Retrouve le jury individuel dans Mes récoltes."},
    {status:410,headers:{"Cache-Control":"private, no-store, max-age=0"}});
}
