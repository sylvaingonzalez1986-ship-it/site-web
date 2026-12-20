import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqPlayerIdentityEnabled } from "@/lib/kanab-quest-player-request-access";
import { isKqSameOriginRequest } from "@/lib/kanab-quest-request-origin";
import { arenaPublicPlayerKey } from "@/lib/arena-public-player-key";
import { getRequestIp, hitRateLimit } from "@/lib/security-rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { getKqPlayerOwnedBuddies } from "@/lib/supabase/kanab-quest-backend";
import { createStore } from "@/lib/kq-v8/depot.mjs";
import { run } from "@/lib/kq-v8/service.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "Vary": "Cookie" };
function fail(status: number, error: string) {
  return Response.json({ error }, { status, headers });
}

async function serve(request: Request, write: boolean) {
  if (write && !isKqSameOriginRequest(request)) return fail(403, "Origine non autorisée.");
  try {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session) return fail(401, "Connecte-toi à ton compte Kanab Quest pour jouer contre les autres chanvriers.");
    if (!await isKqPlayerIdentityEnabled(session)) return fail(403, "L’accès à la bêta de Kanab Quest est fermé pour ce compte.");
    const owner = session.customerId;
    let cmd;
    if (write) {
      const body = await readRequestBody(request, 4096);
      if (!body.ok) return body.response;
      cmd = await body.body.json().catch(() => null);
      if (!cmd || !["start", "step", "reroll"].includes(cmd.action)) return fail(400, "Coup incorrect.");
      const limit = await hitRateLimit({ key: "kq:v8:" + owner + ":" + getRequestIp(request), windowSeconds: 60, maxHits: 45 });
      if (!limit.allowed) return fail(429, "Attends quelques instants avant de réessayer.");
    } else {
      const params = new URL(request.url).searchParams;
      const action = params.get("action") || "board";
      if (action !== "board" && action !== "pulse") return fail(400, "Demande incorrecte.");
      cmd = { action, day: params.get("day") || undefined };
    }
    const key = arenaPublicPlayerKey(owner);
    const owned = cmd.action === "board" || cmd.action === "start"
      ? (await getKqPlayerOwnedBuddies(owner)).filter(b => /^HH2026-\d{3}$/.test(b.code)).map(b => Number(b.code.slice(-3)))
      : [];
    const me = { owner, id: Number.parseInt(key.slice(0, 13), 16) + 1, name: "Chanvrier " + key.slice(0, 8).toUpperCase(), owned };
    const db = createStore(createSupabaseServiceClient());
    return Response.json(await run(db, me, cmd), { headers });
  } catch (error) {
    if (error instanceof Error && "status" in error && typeof error.status === "number" && [400, 403, 404, 409].includes(error.status)) {
      return fail(error.status, error.message);
    }
    return fail(503, "Le championnat est momentanément indisponible. Actualise pour retrouver le dernier coup validé.");
  }
}

export function GET(request: Request) { return serve(request, false); }
export function POST(request: Request) { return serve(request, true); }
