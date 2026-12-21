import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqPlayerIdentityEnabled } from "@/lib/kanab-quest-player-request-access";
import { isKqSameOriginRequest } from "@/lib/kanab-quest-request-origin";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { KQ_COMPETITION_DECK_LIMIT, type CompetitionAction } from "@/lib/kq-competition-contract";
import { CompetitionConflict, getCompetitionBoard, runCompetitionAction } from "@/lib/supabase/kq-competition";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const uuid = (value: unknown): value is string => typeof value === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
const card = (value: unknown): value is string => typeof value === "string" && /^BOTTE-\d{3}$/.test(value);

function parse(data: unknown): CompetitionAction | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const item = data as Record<string, unknown>;
  if (!uuid(item.key)) return null;
  if (item.action === "start") {
    if ((item.mode !== "practice" && item.mode !== "ranked") || typeof item.buddieCode !== "string" || !/^HH2026-\d{3}$/.test(item.buddieCode)
      || !Array.isArray(item.deck) || item.deck.length > KQ_COMPETITION_DECK_LIMIT || !item.deck.every(card)) return null;
    return { action: "start", mode: item.mode, buddieCode: item.buddieCode, deck: item.deck, key: item.key };
  }
  if (!uuid(item.attemptId) || typeof item.revision !== "number" || !Number.isSafeInteger(item.revision) || item.revision < 0 || item.revision > 100) return null;
  const base = { key: item.key, attemptId: item.attemptId, revision: item.revision };
  if (item.action === "card") return card(item.code) ? { ...base, action: "card", code: item.code } : null;
  if (item.action === "roll" || item.action === "resolve" || item.action === "next" || item.action === "submit" || item.action === "stabilize") return { ...base, action: item.action };
  return null;
}

async function identity() {
  const session = await getCurrentCustomerSessionByBackend("identity");
  return session && await isKqPlayerIdentityEnabled(session) ? session : null;
}

export async function GET() {
  try {
    const session = await identity();
    if (!session) return Response.json({ error: "Arène inaccessible." }, { status: 403, headers });
    return Response.json(await getCompetitionBoard(session.customerId), { headers });
  } catch {
    return Response.json({ error: "L’arène ne répond pas pour le moment." }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  if (!isKqSameOriginRequest(request)) return Response.json({ error: "Origine non autorisée." }, { status: 403, headers });
  try {
    const session = await identity();
    if (!session) return Response.json({ error: "Arène inaccessible." }, { status: 403, headers });
    const body = await readRequestBody(request, 4096);
    if (!body.ok) return body.response;
    const cmd = await body.body.json().then(parse).catch(() => null);
    if (!cmd) return Response.json({ error: "Action incorrecte." }, { status: 400, headers });
    const owner = session.customerId;
    const ip = getRequestIp(request);
    const policy = { key: `kq:competition:${owner}:${ip}`, windowSeconds: 60, maxHits: 45 };
    const limit = await hitRateLimit(policy);
    if (!limit.allowed) {
      logRateLimitRejection({ ...policy, endpoint: "POST /api/arena/placard/competition", ip,
        retryAfterSeconds: limit.retryAfterSeconds });
      return Response.json({ error: "Attends un instant puis réessaie la même action." },
        { status: 429, headers: { ...headers, "Retry-After": String(limit.retryAfterSeconds) } });
    }
    return Response.json(await runCompetitionAction(owner, cmd), { headers });
  } catch (error) {
    if (error instanceof CompetitionConflict) return Response.json({ error: error.message }, { status: 409, headers });
    return Response.json({ error: "Reçu incertain. Vérifie la partie avant de rejouer." }, { status: 503, headers });
  }
}
