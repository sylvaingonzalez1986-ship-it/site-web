import { readRequestBody } from "@/lib/body-size-guard";
import { getKqPlayerWorkErrorMessage } from "@/lib/kanab-quest-player-work-errors";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import {
  equipKqDurableEquipment,
  getKqEquipmentShopSnapshot,
  purchaseKqDurableEquipment,
  purchaseKqWorkshopTier,
  setKqEquipmentRoutePlan,
  upgradeKqDurableEquipment,
  repairKqMachine,
  replaceKqCultureEquipment,
  expandKqProduction,
} from "@/lib/supabase/kanab-quest-equipment-backend";
import { isKqMarketRouteCode, type KqMarketRouteCode } from "@/lib/kanab-quest-market";
import { getKqStorageSnapshot } from "@/lib/supabase/kanab-quest-storage-backend";

export const runtime = "nodejs";

function publicEquipmentError(error: unknown, fallback: string) {
  const message = getKqPlayerWorkErrorMessage(error) ?? (error instanceof Error ? error.message : fallback);
  return message.startsWith("[supabase:")
    ? { message: "Service momentanément indisponible.", status: 500 }
    : { message, status: 400 };
}

export async function GET(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  try {
    const [equipment, storage] = await Promise.allSettled([
      getKqEquipmentShopSnapshot(session.customerId, Number(new URL(request.url).searchParams.get("tentNumber") ?? 1)),
      getKqStorageSnapshot(session.customerId),
    ]);
    if (equipment.status === "rejected") throw equipment.reason;
    const storageSnapshot = storage.status === "fulfilled" ? storage.value : null;
    return NextResponse.json({ ...equipment.value,
      storageCapacity: storageSnapshot?.capacity ?? null,
      businessClock: storageSnapshot?.businessStartedAt
        ? { startedAt: storageSnapshot.businessStartedAt, serverNow: storageSnapshot.serverNow,
          ...(storageSnapshot.gameClockCutoverAt ? { gameClockCutoverAt: storageSnapshot.gameClockCutoverAt } : {}) } : null,
    });
  } catch (error) {
    const failure = publicEquipmentError(error, "Catalogue matériel indisponible.");
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}

export async function POST(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const ip = getRequestIp(request);
  const key = `kq_equipment_purchase:${session.customerId}:${ip}`;
  const rate = await hitRateLimit({ key, windowSeconds: 600, maxHits: 12 });
  if (!rate.allowed) {
    logRateLimitRejection({ endpoint: "POST /api/arena/placard/equipment", key, ip, actorEmail: session.customer.email, retryAfterSeconds: rate.retryAfterSeconds, maxHits: 12, windowSeconds: 600 });
    return NextResponse.json({ error: "Trop de tentatives.", retryAfterSeconds: rate.retryAfterSeconds }, {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfterSeconds) },
    });
  }
  try {
    const boundedBody = await readRequestBody(request);
    if (!boundedBody.ok) return boundedBody.response;
    const payload = await boundedBody.body.json() as { requestKey?: string; equipmentCodes?: string[]; expectedPriceCents?: number; expectedUnits?: number; tentNumber?: number };
    return NextResponse.json(await purchaseKqDurableEquipment({
      userId: session.customerId,
      requestKey: String(payload.requestKey ?? ""),
      equipmentCodes: Array.isArray(payload.equipmentCodes) ? payload.equipmentCodes : [],
      ...(payload.expectedPriceCents !== undefined ? { expectedPriceCents: payload.expectedPriceCents } : {}),
      expectedUnits: payload.expectedUnits ?? 1,
      ...(payload.tentNumber !== undefined ? { tentNumber: payload.tentNumber } : {}),
    }));
  } catch (error) {
    const failure = publicEquipmentError(error, "Achat d’équipement impossible.");
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}

export async function PATCH(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const ip = getRequestIp(request);
  const key = `kq_equipment_update:${session.customerId}:${ip}`;
  const rate = await hitRateLimit({ key, windowSeconds: 60, maxHits: 20 });
  if (!rate.allowed) {
    return NextResponse.json({ error: "Trop de tentatives.", retryAfterSeconds: rate.retryAfterSeconds }, {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfterSeconds) },
    });
  }
  try {
    const boundedBody = await readRequestBody(request);
    if (!boundedBody.ok) return boundedBody.response;
    const payload = await boundedBody.body.json() as {
      action?: "route-plan" | "upgrade" | "workshop-tier" | "repair" | "replace" | "expand-production";
      expectedUnits?: number;
      tentNumber?: number;
      expectedVersion?: number;
      expectedCostCents?: number;
      requestKey?: string;
      expectedLevel?: number;
      targetLevel?: number;
      expectedPriceCents?: number;
      route?: string | null;
      equipmentCode?: string | null;
    };
    if (payload.action === "workshop-tier") return NextResponse.json(await purchaseKqWorkshopTier({
      userId: session.customerId, requestKey: String(payload.requestKey ?? ""), equipmentCode: String(payload.equipmentCode ?? ""),
      targetLevel: payload.targetLevel ?? 0, expectedLevel: payload.expectedLevel ?? -1, expectedPriceCents: payload.expectedPriceCents ?? -1,
    }));
    if (payload.action === "expand-production") return NextResponse.json(await expandKqProduction({
      userId: session.customerId, requestKey: String(payload.requestKey ?? ""),
      expectedUnits: payload.expectedUnits ?? -1, expectedCostCents: payload.expectedCostCents ?? -1,
    }));
    if (payload.action === "replace") return NextResponse.json(await replaceKqCultureEquipment({
      userId: session.customerId, equipmentCode: String(payload.equipmentCode ?? ""), requestKey: String(payload.requestKey ?? ""),
      expectedVersion: payload.expectedVersion ?? -1, expectedCostCents: payload.expectedCostCents ?? -1,
      ...(payload.tentNumber !== undefined ? { tentNumber: payload.tentNumber } : {}),
    }));
    if (payload.action === "repair") return NextResponse.json(await repairKqMachine({
      userId: session.customerId, equipmentCode: String(payload.equipmentCode ?? ""), requestKey: String(payload.requestKey ?? ""),
      expectedVersion: payload.expectedVersion ?? -1, expectedCostCents: payload.expectedCostCents ?? -1,
      ...(payload.tentNumber !== undefined ? { tentNumber: payload.tentNumber } : {}),
    }));
    if (payload.action === "upgrade") {
      return NextResponse.json(await upgradeKqDurableEquipment({
        userId: session.customerId,
        requestKey: String(payload.requestKey ?? ""),
        equipmentCode: String(payload.equipmentCode ?? ""),
        expectedLevel: payload.expectedLevel ?? 0,
        ...(payload.expectedPriceCents !== undefined ? { expectedPriceCents: payload.expectedPriceCents } : {}),
        expectedUnits: payload.expectedUnits ?? 1,
        ...(payload.tentNumber !== undefined ? { tentNumber: payload.tentNumber } : {}),
      }));
    }
    if (payload.action === "route-plan") {
      const clearing = payload.route === null && payload.equipmentCode === null;
      const route = String(payload.route ?? "");
      if (!clearing && (!isKqMarketRouteCode(route) || !payload.equipmentCode)) {
        throw new Error("Objectif de filière invalide.");
      }
      return NextResponse.json(await setKqEquipmentRoutePlan({
        userId: session.customerId,
        routePlan: clearing ? null : {
          route: route as KqMarketRouteCode,
          equipmentCode: String(payload.equipmentCode),
        },
      }));
    }
    return NextResponse.json(await equipKqDurableEquipment({
      userId: session.customerId,
      ...(payload.tentNumber !== undefined ? { tentNumber: payload.tentNumber } : {}),
      equipmentCode: String(payload.equipmentCode ?? ""),
    }));
  } catch (error) {
    const failure = publicEquipmentError(error, "Installation impossible.");
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}
