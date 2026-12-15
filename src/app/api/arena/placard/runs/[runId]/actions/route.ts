import { isKqDryingMethod, type KqDryingMethod } from "@/lib/kq-drying-method";
import { readRequestBody } from "@/lib/body-size-guard";
import { getKqPlayerWorkErrorMessage } from "@/lib/kanab-quest-player-work-errors";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { applyKqPlayerRunAction, type KqRunAction } from "@/lib/supabase/kanab-quest-backend";
import { isKqCultureWorkChoice, type KqCultureWorkChoice } from "@/lib/kanab-quest-culture-work";

const ACTIONS = new Set<KqRunAction>(["roll", "observe", "resolve", "advance", "redraw", "heritage", "heritage-swap"]);
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ runId: string }> }) {
  const startedAt = performance.now();
  if (!await isKqGameRequestEnabled()) {
    return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
  const session = await getCurrentCustomerSessionByBackend("identity");
  const authenticatedAt = performance.now();
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });

  const ip = getRequestIp(request);
  const key = `kq_run_action:${session.customerId}:${ip}`;
  const rateLimit = await hitRateLimit({ key, windowSeconds: 60, maxHits: 40 });
  if (!rateLimit.allowed) {
    logRateLimitRejection({
      endpoint: "POST /api/arena/placard/runs/[runId]/actions",
      key,
      ip,
      actorEmail: session.customer.email,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
      maxHits: 40,
      windowSeconds: 60,
    });
    return NextResponse.json({ error: "Trop d’actions rapprochées." }, {
      status: 429,
      headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
    });
  }

  let payload: unknown;
  try {
    const boundedBody = await readRequestBody(request);
    if (!boundedBody.ok) return boundedBody.response;
    payload = await boundedBody.body.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const body = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const action = typeof body.action === "string" ? body.action as KqRunAction : null;
  if (!action || !ACTIONS.has(action)) {
    return NextResponse.json({ error: "Action invalide." }, { status: 400 });
  }
  if (body.workChoice !== undefined && ((action !== "roll" && action !== "observe") || !isKqCultureWorkChoice(body.workChoice))) {
    return NextResponse.json({ error: "Prise en charge invalide." }, { status: 400 });
  }
  if (body.dryingMethod !== undefined && (action !== "advance" || body.expectedStageIndex !== 4 || !isKqDryingMethod(body.dryingMethod))) {
    return NextResponse.json({ error: "Méthode de séchage invalide pour cette étape." }, { status: 400 });
  }
  if (body.expectedStageIndex !== undefined && (typeof body.expectedStageIndex !== "number" || !Number.isInteger(body.expectedStageIndex) || body.expectedStageIndex < 0 || body.expectedStageIndex > 5)) return NextResponse.json({ error: "Étape de culture invalide." }, { status: 400 });
  if ("expectedZoneId" in body && (typeof body.expectedZoneId !== "string"
    || !body.expectedZoneId.trim() || body.expectedZoneId.length > 80)) {
    return NextResponse.json({ error: "Zone de culture invalide." }, { status: 400 });
  }
  const options: { handIndex?: number; reserveIndex?: number; expectedStageIndex?: number; expectedZoneId?: string; workChoice?: KqCultureWorkChoice; dryingMethod?: KqDryingMethod } = {
    ...(action === "heritage-swap" ? { handIndex: Number(body.handIndex), reserveIndex: Number(body.reserveIndex) } : {}),
    ...(typeof body.expectedStageIndex === "number" ? { expectedStageIndex: body.expectedStageIndex } : {}),
    ...(typeof body.expectedZoneId === "string" ? { expectedZoneId: body.expectedZoneId } : {}),
    ...(isKqDryingMethod(body.dryingMethod) ? { dryingMethod: body.dryingMethod } : {}),
    ...(body.workChoice !== undefined ? { workChoice: body.workChoice as KqCultureWorkChoice } : {}),
  };
  if (action === "heritage-swap"
    && (!Number.isInteger(options?.handIndex) || !Number.isInteger(options?.reserveIndex))) {
    return NextResponse.json({ error: "Emplacements de cartes invalides." }, { status: 400 });
  }
  const { runId } = await context.params;
  try {
    const result = await applyKqPlayerRunAction(session.customerId, runId, action,
      action === "roll" || action === "observe" || Object.keys(options).length ? options : undefined);
    return NextResponse.json({ ...result, serverNow: new Date().toISOString() }, {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Server-Timing": `auth;dur=${(authenticatedAt - startedAt).toFixed(1)}, action;dur=${(performance.now() - authenticatedAt).toFixed(1)}`,
      },
    });
  } catch (error) {
    const message = getKqPlayerWorkErrorMessage(error) ?? (error instanceof Error ? error.message : "Action impossible.");
    if (message.startsWith("[supabase:")) {
      return NextResponse.json({ error: "Action momentanément indisponible." }, { status: 503 });
    }
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
