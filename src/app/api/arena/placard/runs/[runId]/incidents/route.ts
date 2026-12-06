import { readRequestBody } from "@/lib/body-size-guard";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { settleKqCultureCycles } from "@/lib/supabase/kanab-quest-culture-cycle-backend";
import { applyKqIncidentAction } from "@/lib/supabase/kanab-quest-incidents-backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ runId: string }> }) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const ip = getRequestIp(request);
  const key = `kq_incident:${session.customerId}:${ip}`;
  const limits = { windowSeconds: 60, maxHits: 24 };
  const rate = await hitRateLimit({ key, ...limits });
  if (!rate.allowed) {
    logRateLimitRejection({ endpoint: "POST /api/arena/placard/runs/[runId]/incidents", key, ip,
      retryAfterSeconds: rate.retryAfterSeconds, ...limits });
    return NextResponse.json({ error: "Trop d’observations rapprochées." }, {
      status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) },
    });
  }
  const bounded = await readRequestBody(request);
  if (!bounded.ok) return bounded.response;
  let body: { id?: unknown; action?: unknown } | null;
  try { body = await bounded.body.json(); } catch { body = null; }
  if (!body || typeof body.id !== "string" || !/^[\w-]{1,80}$/.test(body.id) || (body.action !== "inspect" && body.action !== "isolate")) {
    return NextResponse.json({ error: "Observation invalide." }, { status: 400 });
  }
  const { runId } = await context.params;
  try {
    const clock = await settleKqCultureCycles(session.customerId);
    const state = await applyKqIncidentAction(session.customerId, runId, body.id, body.action, clock);
    return NextResponse.json({ state }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Le suivi a changé ou n’est pas disponible. Actualise la culture." }, { status: 409 });
  }
}
