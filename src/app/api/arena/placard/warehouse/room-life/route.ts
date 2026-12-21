import { isKqRoomLifeHostEnabled } from "@/lib/kq-room-life-release";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqPlayerIdentityEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { isRoomLifeAssetId, isRoomLifeCommand, isRoomLifeReport, isRoomLifeReplacement, isRoomLifeReplacementReceipt, type RoomLifeReplacement, type RoomLifeCommand } from "@/lib/kq-room-life-contract";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

async function verifiedId() {
  if (!isKqRoomLifeHostEnabled()) return null;
  const identity = await getCurrentCustomerSessionByBackend("identity");
  return identity && await isKqPlayerIdentityEnabled(identity) ? identity.customerId : null;
}

async function apply(user: string, assetId: string, command?: RoomLifeCommand) {
  const postharvest = assetId.startsWith("postharvest:");
  const id = postharvest ? assetId.slice("postharvest:".length) : assetId;
  if (postharvest && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) return fail("Appareil manquant.", 400);
  const supabase = createSupabaseServiceClient();
  const identity = { p_user_id: user, p_asset_id: id };
  const replacement = isRoomLifeReplacement(command) ? command : null;
  const result = replacement
    ? await supabase.rpc("rpc_kq_postharvest_replace", { ...identity, p_revision: replacement.revision,
      p_expected_cost_cents: replacement.expectedCostCents, p_expected_credit_cents: replacement.expectedCreditCents,
      p_request_key: replacement.requestKey })
    : command
    ? await supabase.rpc(postharvest ? "rpc_kq_postharvest_life_repair" : "rpc_kq_room_life_repair", { ...identity, p_revision: command.revision, p_expected_cost_cents: command.expectedCostCents, p_request_key: command.requestKey })
    : await supabase.rpc(postharvest ? "rpc_kq_postharvest_life_read" : "rpc_kq_room_life_read", identity);
  if (result.error) {
    switch (result.error.message) {
      case "room_life_preview_disabled":
      case "room_life_machine_unavailable": return fail("Appareil indisponible.", 404);
      case "warehouse_active_run": return fail("Termine la culture historique avant un nouvel achat.", 409);
      case "warehouse_revision_changed":
      case "warehouse_request_mismatch": return fail("Le plan a changé. Vérifie le nouvel achat.", 409);
      case "warehouse_insufficient_cash":
      case "room_life_insufficient_cash": return fail("Trésorerie insuffisante. Rien n’a été débité.", 402);
      case "room_life_price_changed": return fail("Le prix a changé. Vérifie le nouveau devis.", 409);
      case "room_life_state_changed":
      case "room_life_repair_mismatch":
      case "room_life_still_operational": return fail("L’état a changé. Rouvre la fiche.", 409);
      default: return fail("L’état de cet appareil n’est pas disponible.", 503);
    }
  }
  if (replacement) return isRoomLifeReplacementReceipt(result.data,replacement)
    ? NextResponse.json(result.data,{headers}) : fail("Achat neuf non confirmé.",503);
  if (!isRoomLifeReport(result.data, assetId) || command && (!result.data.operational || result.data.paidCents !== command.expectedCostCents)) return fail("Réponse de l’atelier non confirmée.", 503);
  if (postharvest && command && (!("requestKey" in result.data) || result.data.requestKey !== command.requestKey.toLowerCase()
    || result.data.revision !== command.revision + 1 || result.data.remainingSeconds !== 2_628_000)) {
    return fail("Reçu de réparation non confirmé.", 503);
  }
  return NextResponse.json(result.data, { headers });
}

export async function GET(request: Request) {
  try {
    const user = await verifiedId();
    if (!user) return fail("Introuvable.", 404);
    const asset = new URL(request.url).searchParams.get("asset");
    if (!isRoomLifeAssetId(asset)) return fail("Appareil manquant.", 400);
    return await apply(user, asset);
  } catch { return fail("L’état de cet appareil n’est pas disponible.", 503); }
}

async function readCommand(request: Request): Promise<RoomLifeCommand | RoomLifeReplacement | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2048) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return isRoomLifeCommand(body) || isRoomLifeReplacement(body) ? body : null;
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export async function POST(request: Request) {
  try {
    const user = await verifiedId();
    if (!user) return fail("Introuvable.", 404);
    if (request.headers.get("origin") !== new URL(request.url).origin) return fail("Réparation non autorisée.", 403);
    if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return fail("Demande illisible.", 400);
    const ip = getRequestIp(request);
    const policy = { key: `kq_room_life:${user}:${ip}`, windowSeconds: 60, maxHits: 20 };
    const limit = await hitRateLimit(policy);
    if (!limit.allowed) {
      logRateLimitRejection({ ...policy, endpoint: "POST /api/arena/placard/warehouse/room-life", ip,
        retryAfterSeconds: limit.retryAfterSeconds });
      return NextResponse.json({ error: "Trop de demandes. Réessaie dans un instant." },
        { status: 429, headers: { ...headers, "Retry-After": String(limit.retryAfterSeconds) } });
    }
    const command = await readCommand(request);
    if (!command) return fail("Demande illisible.", 400);
    return await apply(user, command.assetId, command);
  } catch { return fail("Réparation non confirmée.", 503); }
}
