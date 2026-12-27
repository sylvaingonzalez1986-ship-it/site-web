import { getDailyCulture } from "@/lib/kq-daily-tour";
import { getKqVillageCultureActivity } from "@/lib/kanab-quest-village-activity";
import { readRequestBody } from "@/lib/body-size-guard";
import { getKqPlayerWorkErrorMessage } from "@/lib/kanab-quest-player-work-errors";
import { isKqEnergyMode } from "@/lib/kanab-quest-energy";
import { isKqWarehouseCampaignInputs, isKqWarehouseInputQuantities } from "@/lib/kanab-quest-warehouse-preparations";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { getKqPlayerRunsSnapshot, readKqRunSelection, startKqPlayerRun } from "@/lib/supabase/kanab-quest-backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!await isKqGameRequestEnabled()) {
    return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  let selection;
  try { selection = readKqRunSelection(request); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Sélection invalide." }, { status: 400 }); }
  try {
    const snapshot = await getKqPlayerRunsSnapshot(session.customerId, selection);
    const payload = new URL(request.url).searchParams.get("resume") === "1"
      ? { cultureActivity: getKqVillageCultureActivity(snapshot.activeRuns, snapshot.serverNow), dailyCulture: getDailyCulture(snapshot.activeRuns, snapshot.serverNow), serverNow: snapshot.serverNow }
      : snapshot;
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json({ error: "Culture momentanément indisponible." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!await isKqGameRequestEnabled()) {
    return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });

  const ip = getRequestIp(request);
  const key = `kq_start_run:${session.customerId}:${ip}`;
  const rateLimit = await hitRateLimit({ key, windowSeconds: 60, maxHits: 30 });
  if (!rateLimit.allowed) {
    logRateLimitRejection({
      endpoint: "POST /api/arena/placard/runs",
      key,
      ip,
      actorEmail: session.customer.email,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
      maxHits: 30,
      windowSeconds: 60,
    });
    return NextResponse.json({ error: "Trop de tentatives." }, {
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
  if (!Array.isArray(body.deckCodes) || !body.deckCodes.every((code) => typeof code === "string")) {
    return NextResponse.json({ error: "Deck invalide." }, { status: 400 });
  }
  if (body.energyMode !== undefined && !isKqEnergyMode(body.energyMode)) return NextResponse.json({ error: "Mode énergétique invalide." }, { status: 400 });
  if (body.expectedWarehouseRevision !== undefined && (typeof body.expectedWarehouseRevision !== "number" || !Number.isSafeInteger(body.expectedWarehouseRevision) || body.expectedWarehouseRevision < 1)) return NextResponse.json({ error: "Révision de l’aménagement invalide." }, { status: 400 });
  if (body.expectedProductionReservedZoneId !== undefined && body.expectedProductionReservedZoneId !== null && (typeof body.expectedProductionReservedZoneId !== "string" || !body.expectedProductionReservedZoneId.trim())) return NextResponse.json({ error: "Réservation de production invalide." }, { status: 400 });
  if (body.campaign !== undefined && typeof body.campaign !== "boolean") return NextResponse.json({ error: "Campagne invalide." }, { status: 400 });
  if ((body.zoneId !== undefined && typeof body.zoneId !== "string") || (body.requestKey !== undefined && typeof body.requestKey !== "string")) return NextResponse.json({ error: "Zone ou clé de lancement invalide." }, { status: 400 });
  const warehouseInputs = body.campaign === true
    ? (isKqWarehouseCampaignInputs(body.warehouseInputs) ? body.warehouseInputs : undefined)
    : (typeof body.zoneId === "string" && isKqWarehouseInputQuantities(body.warehouseInputs) ? body.warehouseInputs : undefined);
  if (body.warehouseInputs !== undefined && !warehouseInputs) return NextResponse.json({ error: "Préparation des fournitures invalide." }, { status: 400 });
  const selections = body.campaign === true && isKqWarehouseCampaignInputs(warehouseInputs)
    ? Object.values(warehouseInputs) : isKqWarehouseInputQuantities(warehouseInputs) ? [warehouseInputs] : [];
  if (selections.some(selection => Object.entries(selection).some(([code, quantity]) => code.startsWith("WAREHOUSE-NUTRITION-") && quantity > 0))) {
    return NextResponse.json({ error: "Prépare les apports pendant la culture dans Piloter → Irrigation & nutrition." }, { status: 409 });
  }
  if (body.expectedPreparationKey !== undefined && (typeof body.expectedPreparationKey !== "string" || !/^[a-f0-9]{32}$/.test(body.expectedPreparationKey)
    || (body.campaign !== true && typeof body.zoneId !== "string"))) return NextResponse.json({ error: "Devis de préparation invalide." }, { status: 400 });
  const input = {
    ...(body.campaign === true ? { campaign: true } : {}),
    zoneId: typeof body.zoneId === "string" ? body.zoneId : undefined,
    requestKey: typeof body.requestKey === "string" ? body.requestKey : undefined,
    expectedEnergyCents: typeof body.expectedEnergyCents === "number" ? body.expectedEnergyCents : undefined,
    ...(typeof body.expectedWarehouseRevision === "number" ? { expectedWarehouseRevision: body.expectedWarehouseRevision } : {}),
    ...(body.expectedProductionReservedZoneId !== undefined ? { expectedProductionReservedZoneId: body.expectedProductionReservedZoneId as string | null } : {}),
    ...(warehouseInputs !== undefined ? { warehouseInputs } : {}),
    ...(typeof body.expectedPreparationKey === "string" ? { expectedPreparationKey: body.expectedPreparationKey } : {}),
    energyMode: isKqEnergyMode(body.energyMode) ? body.energyMode : "balanced" as const,
    buddieCode: typeof body.buddieCode === "string" ? body.buddieCode : "",
    deckCodes: body.deckCodes as string[],
    cultureTokens: typeof body.cultureTokens === "number" ? body.cultureTokens : 0,
    heritageCode: typeof body.heritageCode === "string" ? body.heritageCode : undefined,
  };
  try {
    const result = await startKqPlayerRun(session.customerId, input);
    return NextResponse.json({ ...result, serverNow: new Date().toISOString() }, {
      status: 201,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    const token = error instanceof Error ? error.message : "";
    if (token.includes("kq_bed_upgrade_required"))
      return NextResponse.json({ error: "Passe au bac de sol vivant depuis cette zone de l’Entrepôt avant de semer." }, { status: 409 });
    if (token.includes("kq_bed_unfilled"))
      return NextResponse.json({ error: "Remplis le bac de cette zone avant de semer." }, { status: 409 });
    if (token.includes("kq_bed_needs_care") || token.includes("kq_bed_exhausted"))
      return NextResponse.json({ error: token.includes("kq_bed_exhausted")
        ? "Le sol est épuisé. Nourris le bac et attends que l’apport soit disponible."
        : "Remets le bac en état dans Aménager avant de repartir." }, { status: 409 });
    const message = getKqPlayerWorkErrorMessage(error) ?? (error instanceof Error ? error.message : "Culture impossible.");
    if (message.startsWith("[supabase:")) {
      return NextResponse.json({ error: "Culture momentanément indisponible." }, { status: 503 });
    }
    const conflict = message.includes("déjà active") || message.includes("disponible") || message.includes("Les préparations ont changé");
    return NextResponse.json({ error: message }, { status: conflict ? 409 : 400 });
  }
}
