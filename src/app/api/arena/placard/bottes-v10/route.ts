import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqPlayerIdentityEnabled } from "@/lib/kanab-quest-player-request-access";
import { isKqSameOriginRequest } from "@/lib/kanab-quest-request-origin";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { getBotteState } from "@/lib/supabase/kq-bottes-v101";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "Vary": "Cookie" };
const isId = (id: unknown): id is string =>
  typeof id === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);

function fail(status: number, error: string, extraHeaders?: Record<string, string>) {
  return Response.json({ error }, { status, headers: { ...headers, ...extraHeaders } });
}

async function serve(request: Request, write: boolean) {
  if (write && !isKqSameOriginRequest(request)) return fail(403, "Origine non autorisée.");
  try {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session) return fail(401, "Connecte-toi pour retrouver tes packs.");
    if (!await isKqPlayerIdentityEnabled(session)) return fail(403, "Accès au jeu fermé pour ce compte.");
    const owner = session.customerId;
    if (!write) {
      const lot = new URL(request.url).searchParams.get("lot") ?? undefined;
      if (lot !== undefined && !isId(lot)) return fail(400, "Lot incorrect.");
      return Response.json(await getBotteState(owner, { action: "read", lot }), { headers });
    }
    const bounded = await readRequestBody(request, 1024);
    if (!bounded.ok) return bounded.response;
    const cmd = await bounded.body.json().catch(() => null);
    if (!cmd || typeof cmd !== "object" || Array.isArray(cmd)) return fail(400, "Demande incorrecte.");
    const open = cmd.action === "open" && isId(cmd.packId) && (cmd.lot === undefined || isId(cmd.lot))
      && Object.keys(cmd).every(k => ["action", "packId", "lot"].includes(k));
    const gild = cmd.action === "gild" && Number.isInteger(cmd.card) && cmd.card >= 1 && cmd.card <= 42
      && Object.keys(cmd).length === 2;
    if (!open && !gild) return fail(400, "Demande incorrecte.");
    const ip = getRequestIp(request);
    const policy = { key: `kq:bottes-v101:${owner}:${ip}`, windowSeconds: 60, maxHits: 45 };
    const rate = await hitRateLimit(policy);
    if (!rate.allowed) {
      logRateLimitRejection({ ...policy, endpoint: "POST /api/arena/placard/bottes-v10", ip,
        retryAfterSeconds: rate.retryAfterSeconds });
      return fail(429, "Patiente un instant puis réessaie.", { "Retry-After": String(rate.retryAfterSeconds) });
    }
    const result = await getBotteState(owner, open
      ? { action: "open", packId: cmd.packId, lot: cmd.lot }
      : { action: "gild", card: cmd.card });
    return Response.json(result, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "kq_v101_need_copies") return fail(409, "Il faut trois doublons pour cette dorure.");
    if (message === "kq_v101_unowned") return fail(409, "Cette carte manque encore à ta collection.");
    if (message === "kq_v101_unknown_pack" || message === "kq_v101_source_unavailable")
      return fail(409, "Ce pack est indisponible. Actualise ta collection.");
    return fail(503, "Collection momentanément indisponible. Réessaie la même action.");
  }
}

export function GET(request: Request) { return serve(request, false); }
export function POST(request: Request) { return serve(request, true); }
