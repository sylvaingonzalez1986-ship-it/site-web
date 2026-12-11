import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { getKqWarehouseSnapshot, readKqWarehouseLotBed, readKqPostHarvestRoom, observeKqWarehouseRoom, KqWarehouseError, saveKqWarehouseLayout, quoteKqWarehouseZoneRemoval, removeKqWarehouseCultureZone } from "@/lib/supabase/kanab-quest-warehouse-backend";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 300_000;
const noStore = { "Cache-Control": "no-store" };

function failure(error: unknown) {
  if (error instanceof KqWarehouseError) return NextResponse.json({ error: error.message, ...(error.requiresPlanReload ? { requiresPlanReload: true } : {}) }, { status: error.status, headers: noStore });
  return NextResponse.json({ error: "Entrepôt momentanément indisponible." }, { status: 500, headers: noStore });
}

async function readPayload(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) throw new KqWarehouseError("Le plan envoyé est trop volumineux.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new KqWarehouseError("Plan d’aménagement manquant.");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new KqWarehouseError("Le plan envoyé est trop volumineux.", 413);
      }
      chunks.push(value);
    }
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_json_object");
    return value as Record<string, unknown>;
  } catch (error) {
    if (error instanceof KqWarehouseError) throw error;
    throw new KqWarehouseError("Le plan d’aménagement est illisible.");
  } finally { reader.releaseLock(); }
}

export async function GET(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404, headers: noStore });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401, headers: noStore });
  try {
    const params = new URL(request.url).searchParams;
    const layout = params.get("layout");
    if (layout === "lot-origin") {
      const flowerId = params.get("flower");
      if (!flowerId) return NextResponse.json({ error: "Lot manquant." }, { status: 400, headers: noStore });
      return NextResponse.json({ zoneId: await readKqWarehouseLotBed(session.customerId, flowerId) }, { headers: noStore });
    }
    if (layout === "observation") return NextResponse.json(await observeKqWarehouseRoom(session.customerId), { headers: noStore });
    if (layout === "drying" || layout === "storage") return NextResponse.json(await readKqPostHarvestRoom(session.customerId, layout), { headers: noStore });
    const preserveLayout = layout === "spatial";
    return NextResponse.json(await getKqWarehouseSnapshot(session.customerId, preserveLayout ? { preserveLayout: true } : { cultureDetails: true }), { headers: noStore });
  }
  catch (error) { return failure(error); }
}

export async function PATCH(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404, headers: noStore });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401, headers: noStore });
  const ip = getRequestIp(request);
  const key = `kq_warehouse:${session.customerId}:${ip}`;
  const rate = await hitRateLimit({ key, windowSeconds: 60, maxHits: 30 });
  if (!rate.allowed) {
    logRateLimitRejection({ endpoint: "PATCH /api/arena/placard/warehouse", key, ip, retryAfterSeconds: rate.retryAfterSeconds, maxHits: 30, windowSeconds: 60 });
    return NextResponse.json({ error: "Trop de modifications. Réessaie dans un instant.", retryAfterSeconds: rate.retryAfterSeconds }, {
      status: 429, headers: { ...noStore, "Retry-After": String(rate.retryAfterSeconds) },
    });
  }
  try {
    const payload = await readPayload(request);
    return NextResponse.json(await saveKqWarehouseLayout({
      userId: session.customerId, requestKey: payload.requestKey as string,
      expectedRevision: payload.expectedRevision as number, state: payload.state,
      expectedCostCents: payload.expectedCostCents as number,
    }), { headers: noStore });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404, headers: noStore });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401, headers: noStore });
  const ip = getRequestIp(request);
  const key = `kq_warehouse:${session.customerId}:${ip}`;
  const rate = await hitRateLimit({ key, windowSeconds: 60, maxHits: 30 });
  if (!rate.allowed) {
    logRateLimitRejection({ endpoint: "POST /api/arena/placard/warehouse", key, ip, retryAfterSeconds: rate.retryAfterSeconds, maxHits: 30, windowSeconds: 60 });
    return NextResponse.json({ error: "Trop de demandes. Réessaie dans un instant." }, { status: 429, headers: { ...noStore, "Retry-After": String(rate.retryAfterSeconds) } });
  }
  try {
    const payload = await readPayload(request);
    const input = { userId: session.customerId, zoneId: payload.zoneId as string, expectedRevision: payload.expectedRevision as number };
    if (payload.action === "quote-zone-removal") return NextResponse.json(await quoteKqWarehouseZoneRemoval(input), { headers: noStore });
    if (payload.action === "remove-zone") return NextResponse.json(await removeKqWarehouseCultureZone({ ...input,
      requestKey: payload.requestKey as string, resellEquipment: payload.resellEquipment as boolean, expectedResaleCents: payload.expectedResaleCents as number,
    }), { headers: noStore });
    throw new KqWarehouseError("Action d’entrepôt inconnue.");
  } catch (error) { return failure(error); }
}
