import { readRequestBody } from "@/lib/body-size-guard";
import { getRequestIp, hitRateLimit } from "@/lib/security-rate-limit";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { settleKqCultureCycles } from "@/lib/supabase/kanab-quest-culture-cycle-backend";
import { useKqIncidentAction } from "@/lib/supabase/kanab-quest-incidents-backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ runId: string }> }) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const rate = await hitRateLimit({ key: `kq_incident:${session.customerId}:${getRequestIp(request)}`, windowSeconds: 60, maxHits: 24 });
  if (!rate.allowed) return NextResponse.json({ error: "Trop d’observations rapprochées." }, { status: 429 });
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
    const state = await useKqIncidentAction(session.customerId, runId, body.id, body.action, clock);
    return NextResponse.json({ state }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Le suivi a changé ou n’est pas disponible. Actualise la culture." }, { status: 409 });
  }
}
