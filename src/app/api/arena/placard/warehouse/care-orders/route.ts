import { NextResponse } from "next/server";
import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { KQ_MANUAL_WATER_PLAN, KQ_WAREHOUSE_CARE_ACCOUNT_HEADER, KQ_WAREHOUSE_CARE_SETPOINT, KQ_WAREHOUSE_MANUAL_DOSE_LIMIT, type KqWarehouseCareCommand, type KqWarehouseNutritionCode } from "@/lib/kanab-quest-warehouse-care";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { getKqWarehouseCare } from "@/lib/supabase/kanab-quest-warehouse-care-backend";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validId = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= 80;
const validUuid = (value: unknown): value is string => typeof value === "string" && uuid.test(value);
const validZones = (value: unknown): value is string[] => Array.isArray(value)
  && value.length > 0 && value.length <= 52 && value.every(validId) && new Set(value).size === value.length;

function readCommand(value: unknown): KqWarehouseCareCommand | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const { action, kind, zoneIds, requestKey, expectedQuoteKey, missionId, direction, zoneId, targetPercent,
    stationId, enabled, quantity, expectedCents, expectedLineUnitsOwned, productCode, actorId, inputDoses, orderId, intervalDays, count } = body;
  const careKind = kind === "water" || kind === "nutrition";
  const nutritionCode = productCode === "WAREHOUSE-NUTRITION-BASE" || productCode === "WAREHOUSE-NUTRITION-SUPPLEMENT";
  const validProduct = productCode === undefined || kind === "nutrition" && nutritionCode;
  const product: { productCode?: KqWarehouseNutritionCode } = nutritionCode ? { productCode } : {};
  if (inputDoses !== undefined && ((action !== "quote" && action !== "enqueue")
    || kind !== "nutrition" || !nutritionCode || !validZones(zoneIds) || zoneIds.length !== 1
    || typeof inputDoses !== "number" || !Number.isInteger(inputDoses)
    || inputDoses < 1 || inputDoses > KQ_WAREHOUSE_MANUAL_DOSE_LIMIT)) return null;
  const dosage = typeof inputDoses === "number" ? { inputDoses } : {};
  if (actorId !== undefined && (typeof actorId !== "string" || !/^(player|employee:[a-zA-Z0-9_-]{1,128})$/.test(actorId))) return null;
  const operator = typeof actorId === "string" ? { actorId } : {};
  const isQuoteOrEnqueue = action === "quote" || action === "enqueue";
  if (isQuoteOrEnqueue && stationId !== undefined && (!validId(stationId) || inputDoses !== 1
    || actorId !== undefined && actorId !== "player")) return null;
  const stationOverride = isQuoteOrEnqueue && validId(stationId) ? { stationId } : {};
  if (action === "quote") return careKind && validZones(zoneIds) && validProduct ? { action, kind, zoneIds, ...product, ...operator, ...dosage, ...stationOverride } : null;
  if (!validUuid(requestKey)) return null;
  switch (action) {
    case "schedule-water": {
      const replacesOrderId = body.replacesOrderId;
      return validId(zoneId) && typeof actorId === "string" && typeof intervalDays === "number" && Number.isInteger(intervalDays)
        && intervalDays >= 1 && intervalDays <= KQ_MANUAL_WATER_PLAN.maxIntervalDays
        && typeof count === "number" && Number.isInteger(count) && count >= 1 && count <= KQ_MANUAL_WATER_PLAN.maxVisits
        && (replacesOrderId === undefined || validUuid(replacesOrderId))
        ? { action, zoneId, actorId, intervalDays, count, requestKey, ...(typeof replacesOrderId === "string" ? { replacesOrderId } : {}) } : null;
    }
    case "cancel-water-plan":
      return validId(zoneId) && validUuid(orderId) ? { action, zoneId, orderId, requestKey } : null;
    case "enqueue":
      return careKind && validZones(zoneIds) && validProduct && typeof expectedQuoteKey === "string" && /^[a-f0-9]{32}$/.test(expectedQuoteKey)
        ? { action, kind, zoneIds, requestKey, expectedQuoteKey, ...product, ...operator, ...dosage, ...stationOverride } : null;
    case "cancel":
      return validUuid(missionId) ? { action, missionId, requestKey } : null;
    case "reorder":
      return validUuid(missionId) && (direction === "up" || direction === "down") ? { action, missionId, direction, requestKey } : null;
    case "setpoint":
      return validId(zoneId) && typeof targetPercent === "number" && Number.isInteger(targetPercent)
        && targetPercent >= KQ_WAREHOUSE_CARE_SETPOINT.min && targetPercent <= KQ_WAREHOUSE_CARE_SETPOINT.max
        ? { action, zoneId, targetPercent, requestKey } : null;
    case "station":
      return validId(stationId) && validId(zoneId) && typeof enabled === "boolean" ? { action, stationId, zoneId, enabled, requestKey } : null;
    case "buy-lines":
      return typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1 && quantity <= 1000
        && typeof expectedCents === "number" && Number.isInteger(expectedCents) && expectedCents > 0
        && typeof expectedLineUnitsOwned === "number" && Number.isSafeInteger(expectedLineUnitsOwned) && expectedLineUnitsOwned >= 0
        ? { action, quantity, expectedCents, expectedLineUnitsOwned, requestKey } : null;
    case "lay-lines":
    case "release-lines":
    case "connect":
    case "disconnect":
      return validId(stationId) && validId(zoneId) ? { action, stationId, zoneId, requestKey } : null;
    case "fill":
      return validId(stationId) && careKind && validZones(zoneIds) && validProduct ? { action, stationId, kind, zoneIds, requestKey, ...product } : null;
    case "flush":
      return validId(stationId) ? { action, stationId, requestKey } : null;
    case "cycle":
      return validId(stationId) && validZones(zoneIds) ? { action, stationId, zoneIds, requestKey } : null;
    case "program":
      return validId(stationId) && validId(zoneId) && typeof enabled === "boolean" && (careKind || kind === undefined)
        ? { action, stationId, zoneId, enabled, requestKey, ...(careKind ? { kind } : {}) } : null;
    default: return null;
  }
}

async function handle(request?: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404, headers });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401, headers });
  const scoped = { ...headers, [KQ_WAREHOUSE_CARE_ACCOUNT_HEADER]: session.customerId };
  const expected = request?.headers.get(KQ_WAREHOUSE_CARE_ACCOUNT_HEADER);
  if (expected != null && expected !== session.customerId) {
    return NextResponse.json({ error: "Le compte a changé. Relis la file du compte connecté." }, { status: 409, headers: scoped });
  }
  try {
    let command: KqWarehouseCareCommand | undefined;
    if (request) {
      const ip = getRequestIp(request);
      const key = `kq_warehouse_care:${session.customerId}:${ip}`;
      const rate = await hitRateLimit({ key, windowSeconds: 60, maxHits: 30 });
      if (!rate.allowed) {
        logRateLimitRejection({ endpoint: "POST /api/arena/placard/warehouse/care-orders", key, ip, retryAfterSeconds: rate.retryAfterSeconds, maxHits: 30, windowSeconds: 60 });
        return NextResponse.json({ error: "Trop de demandes. Réessaie dans un instant." }, { status: 429, headers: { ...scoped, "Retry-After": String(rate.retryAfterSeconds) } });
      }
      const bounded = await readRequestBody(request);
      if (!bounded.ok) return bounded.response;
      const received = readCommand(await bounded.body.json().catch(() => null));
      if (!received) return NextResponse.json({ error: "Demande de soin invalide." }, { status: 400, headers: scoped });
      command = received;
    }
    return NextResponse.json(await getKqWarehouseCare(session.customerId, command), { headers: scoped });
  } catch (error) {
    const message = error instanceof Error ? error.message : "[supabase]";
    if (message.startsWith("[supabase")) return NextResponse.json({ error: "Suivi des soins momentanément indisponible." }, { status: 503, headers: scoped });
    return NextResponse.json({ error: message }, { status: 409, headers: scoped });
  }
}

export async function GET() { return handle(); }
export async function POST(request: Request) { return handle(request); }
