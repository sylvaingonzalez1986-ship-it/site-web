import { kqObjectiveOwnerMatches, kqObjectiveOwnerHeaders } from "@/lib/kq-objective-owner";
import { financeOwnerProblem } from "@/lib/kanab-quest-finance-recovery";
import { readRequestBody } from "@/lib/body-size-guard";
import { getKqPlayerWorkErrorMessage } from "@/lib/kanab-quest-player-work-errors";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { getKqCommerceSnapshot, handleKqCommerceAction } from "@/lib/supabase/kanab-quest-commerce-backend";
import { KqCommerceOfferChangedError } from "@/lib/kanab-quest-commerce-errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function failure(error: unknown) {
  if (error instanceof KqCommerceOfferChangedError) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
  const message = getKqPlayerWorkErrorMessage(error) ?? (error instanceof Error ? error.message : "Marché indisponible.");
  return NextResponse.json({ error: message.startsWith("[supabase:") ? "Le comptoir est momentanément indisponible. Réessaie dans un instant." : message }, { status: message.startsWith("[supabase:") ? 503 : 400 });
}
export async function GET(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  if (!kqObjectiveOwnerMatches(request, session.customerId)) return NextResponse.json({ error: "Compte changé." }, { status: 409 });
  try {
    const query = new URL(request.url).searchParams;
    const shopOnly = query.get("shop") === "1";
    const snapshot = shopOnly && query.get("village") === "1"
      ? await getKqCommerceSnapshot(session.customerId, true, true)
      : await getKqCommerceSnapshot(session.customerId, shopOnly);
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "private, no-store", ...kqObjectiveOwnerHeaders(request, session.customerId) } });
  }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const ip = getRequestIp(request);
  const key = `kq_commerce:${session.customerId}:${ip}`;
  const rate = await hitRateLimit({ key, windowSeconds: 60, maxHits: 90 });
  if (!rate.allowed) {
    logRateLimitRejection({ endpoint: "POST /api/arena/placard/commerce", key, ip, actorEmail: session.customer.email, retryAfterSeconds: rate.retryAfterSeconds, maxHits: 90, windowSeconds: 60 });
    return NextResponse.json({ error: "Patiente un instant avant de réessayer." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }
  try {
    const boundedBody = await readRequestBody(request);
    if (!boundedBody.ok) return boundedBody.response;
    const body: unknown = await boundedBody.body.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Demande invalide.");
    const ownerProblem = financeOwnerProblem(body, session.customerId);
    if (ownerProblem) return NextResponse.json({ code: "finance_owner_changed", error: "Reconnecte-toi au compte de cette confirmation." }, { status: ownerProblem === "invalid" ? 400 : 409 });
    return NextResponse.json(await handleKqCommerceAction(session.customerId, body as Record<string, unknown>));
  } catch (error) { return failure(error); }
}
