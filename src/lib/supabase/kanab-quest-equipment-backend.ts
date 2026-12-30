import "server-only";
import { getKqJuryReadiness } from "./kanab-quest-jury-readiness";
import type { ChanvrierCareerSnapshot } from "@/lib/chanvrier-career";
import { getChanvrierCareer, getChanvrierCareerError } from "./chanvrier-career-backend";
import { quoteKqEnergy } from "@/lib/kanab-quest-energy";
import { getKqProductionExpansion, getKqProductionUnits, KQ_PRODUCTION_UNITS, type KqProductionExpansion } from "@/lib/kanab-quest-production";
import { parseChanvrierProfile, type ChanvrierProfile, type ChanvrierStrength } from "@/lib/arena-chanvrier";
import { getKqMachineCondition, type KqMachineCondition } from "@/lib/kanab-quest-maintenance";
import { getKqCultureEquipmentCondition, getKqCultureOperationalCodes, type KqCultureEquipmentCondition } from "@/lib/kanab-quest-culture-wear";
import { getKqWorkshopTierPrice } from "@/lib/kanab-quest-workshop-machines";

import {
  getKqEquipmentDefinition,
  getKqEquipmentStorageTent,
  getKqEquipmentBuildingNumber,
  isKqBuildingEquipment,
  isKqProcessingEquipment,
  getKqEquipmentAtLevel,
  getKqEquipmentUpgradeCost,
  getKqEquipmentRequirementState,
  KQ_EQUIPMENT_CATALOG,
  KQ_STARTING_EQUIPMENT_CODES,
  KQ_RETIRED_EQUIPMENT_CODES,
} from "@/lib/kanab-quest-equipment";
import {
  isKqMarketRouteCode,
  KQ_MARKET_ROUTES,
  type KqMarketRouteCode,
} from "@/lib/kanab-quest-market";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function assertUuid(value: string, message: string) {
  if (!UUID_PATTERN.test(value)) throw new Error(message);
}

function assertProductionUnits(value: number) {
  if (!KQ_PRODUCTION_UNITS.some(units => units === value)) throw new Error("Capacité de production invalide.");
}

function assertTentNumber(value: number) {
  if (!Number.isInteger(value) || value < 1 || value > 8) throw new Error("Tente invalide.");
}

// Building conversion can be deferred while an old culture is running. SQL maps
// its selected tent using the owner's scope version in the same transaction.
function equipmentRequestTent(code: string, tentNumber: number) {
  return isKqProcessingEquipment(code) ? 1 : tentNumber;
}

export type KqTentEquipmentSnapshot = {
  tentNumber: number;
  ownedCodes: string[];
  purchasedCodes: string[];
  equippedCodes: string[];
  levels: Record<string, number>;
  maintenance: Record<string, KqMachineCondition>;
  cultureWear: Record<string, KqCultureEquipmentCondition>;
  cultureOperationalCodes: string[];
  operationalCodes: string[];
};

export type KqSharedEquipmentSnapshot = Omit<KqTentEquipmentSnapshot, "tentNumber">;
export type KqBuildingEquipmentSnapshot = KqSharedEquipmentSnapshot & { buildingNumber: number; anchorTentNumber: number };

export type KqEquipmentShopSnapshot = {
  equipmentScopeVersion: 2 | 3;
  buildings: KqBuildingEquipmentSnapshot[];
  career: ChanvrierCareerSnapshot;
  chanvrierProfile?: ChanvrierProfile | null;
  expansionEnergyCents: number;
  tentNumber: number;
  equipmentPricingUnits: 1;
  tents: KqTentEquipmentSnapshot[];
  sharedEquipment: KqSharedEquipmentSnapshot;
  productionUnits: number;
  production: KqProductionExpansion;
  strength?: ChanvrierStrength | null;
  maintenance?: Record<string, KqMachineCondition>;
  cultureWear?: Record<string, KqCultureEquipmentCondition>;
  cultureOperationalCodes?: string[];
  operationalCodes?: string[];
  cashCents: number;
  reputation: number;
  ownedCodes: string[];
  purchasedCodes: string[];
  equippedCodes: string[];
  levels: Record<string, number>;
  activeRun: boolean;
  readyLotCount: number;
  availableFlowerCount: number;
  curingFlowerCount?: number;
  trimFlowerCount?: number;
  routePlan: KqEquipmentRoutePlan | null;
  routeMasteries: KqRouteMasterySummary[];
  catalog: typeof KQ_EQUIPMENT_CATALOG;
};

export type KqEquipmentRoutePlan = {
  route: KqMarketRouteCode;
  equipmentCode: string;
};

export type KqRouteMasterySummary = {
  route: KqMarketRouteCode;
  saleCount: number;
  bestJuryScore: number;
  totalPayoutCents: number;
  totalReputation: number;
  masteredAt: string;
};

function parseKqEquipmentRoutePlan(wallet: {
  planned_route_code?: unknown;
  planned_equipment_code?: unknown;
} | null): KqEquipmentRoutePlan | null {
  const plannedRoute = String(wallet?.planned_route_code ?? "");
  const plannedEquipmentCode = String(wallet?.planned_equipment_code ?? "");
  const plannedEquipment = getKqEquipmentDefinition(plannedEquipmentCode);
  const plannedRouteDefinition = KQ_MARKET_ROUTES.find((route) => route.code === plannedRoute);
  return isKqMarketRouteCode(plannedRoute)
    && plannedEquipment
    && plannedRouteDefinition?.requiredUnlocks.some((unlock) => plannedEquipment.unlocks.includes(unlock))
    ? { route: plannedRoute, equipmentCode: plannedEquipmentCode }
    : null;
}

export async function getKqEquipmentRoutePlan(userId: string): Promise<KqEquipmentRoutePlan | null> {
  assertUuid(userId, "Compte équipement invalide.");
  const result = await createSupabaseServiceClient()
    .from("kq_equipment_wallets")
    .select("planned_route_code,planned_equipment_code")
    .eq("user_id", userId)
    .maybeSingle();
  if (result.error) throw new Error(`[supabase:kq_equipment_wallets:route-plan] ${result.error.message}`);
  return parseKqEquipmentRoutePlan(result.data);
}

export async function getKqEquipmentShopSnapshot(userId: string, requestedTentNumber = 1): Promise<KqEquipmentShopSnapshot> {
  assertUuid(userId, "Compte équipement invalide.");
  assertTentNumber(requestedTentNumber);
  const supabase = createSupabaseServiceClient();
  const ensured = await supabase.rpc("rpc_kq_ensure_equipment_profile", { p_user_id: userId });
  if (ensured.error) throw new Error(`[supabase:rpc_kq_ensure_equipment_profile] ${ensured.error.message}`);

  const [wallet, owned, loadout, activeRuns, readyLots, availableFlowers, routeMasteries, career] = await Promise.all([
    supabase.from("kq_equipment_wallets").select("cash_cents,production_units,equipment_scope_version,reputation,planned_route_code,planned_equipment_code,chanvrier:arena_chanvrier_profiles(nickname,gender,clothing,skin,strength,appearance)").eq("user_id", userId).single(),
    supabase.from("kq_player_equipment").select("tent_number,equipment_code,purchase_price_cents,level,wear_cycles,maintenance_version,culture_wear_percent,culture_wear_version").eq("user_id", userId).order("acquired_at"),
    supabase.from("kq_equipment_loadouts").select("tent_number,equipment_code").eq("user_id", userId).order("slot"),
    supabase.from("kq_runs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "active"),
    supabase.from("kq_market_lots").select("flower_id", { count: "exact", head: true }).eq("owner_id", userId).eq("status", "ready"),
    getKqJuryReadiness(userId),
    supabase.from("kq_player_route_masteries")
      .select("route,sale_count,best_jury_score,total_payout_cents,total_reputation,mastered_at")
      .eq("user_id", userId)
      .order("mastered_at", { ascending: false }),
    getChanvrierCareer(userId),
  ]);
  if (wallet.error) throw new Error(`[supabase:kq_equipment_wallets] ${wallet.error.message}`);
  if (owned.error) throw new Error(`[supabase:kq_player_equipment] ${owned.error.message}`);
  if (loadout.error) throw new Error(`[supabase:kq_equipment_loadouts] ${loadout.error.message}`);
  if (activeRuns.error) throw new Error(`[supabase:kq_runs] ${activeRuns.error.message}`);
  if (readyLots.error) throw new Error(`[supabase:kq_market_lots] ${readyLots.error.message}`);
  if (routeMasteries.error) throw new Error(`[supabase:kq_player_route_masteries] ${routeMasteries.error.message}`);
  const routePlan = parseKqEquipmentRoutePlan(wallet.data);
  const productionUnits = getKqProductionUnits(Number(wallet.data.production_units ?? 1));
  const profile = wallet.data.chanvrier as unknown as { strength: ChanvrierStrength } | null;
  const strength = profile?.strength ?? null;
  const equipmentScopeVersion = wallet.data.equipment_scope_version === 3 ? 3 : 2;
  const buildProfile = (tentNumber: number, scope: "tent" | "building" | "workshop"): KqSharedEquipmentSnapshot => {
    const belongsToProfile = (row: { tent_number?: number; equipment_code: string }) => Number(row.tent_number ?? 1) === tentNumber
      && (scope === "workshop" ? isKqProcessingEquipment(row.equipment_code)
        : scope === "building" ? isKqBuildingEquipment(row.equipment_code)
          : !isKqProcessingEquipment(row.equipment_code) && (equipmentScopeVersion === 2 || !isKqBuildingEquipment(row.equipment_code)));
    const availableOwned = (owned.data ?? []).filter(row => belongsToProfile(row)
      && !KQ_RETIRED_EQUIPMENT_CODES.includes(String(row.equipment_code)));
    const levels = Object.fromEntries(availableOwned.map(row => [String(row.equipment_code), Number(row.level ?? 1)]));
    const maintenance = Object.fromEntries(availableOwned.flatMap(row => {
      const condition = getKqMachineCondition(String(row.equipment_code), Number(row.level ?? 1), Number(row.wear_cycles ?? 0), Number(row.maintenance_version ?? 0), strength);
      return condition ? [[String(row.equipment_code), condition]] : [];
    })) as Record<string, KqMachineCondition>;
    const equippedCodes = (loadout.data ?? []).filter(belongsToProfile)
      .map(row => String(row.equipment_code)).filter(code => !KQ_RETIRED_EQUIPMENT_CODES.includes(code));
    const cultureWear = Object.fromEntries(availableOwned.flatMap(row => {
      const condition = getKqCultureEquipmentCondition(String(row.equipment_code), Number(row.level ?? 1), Number(row.culture_wear_percent ?? 0), Number(row.culture_wear_version ?? 0));
      return condition ? [[String(row.equipment_code), condition]] : [];
    })) as Record<string, KqCultureEquipmentCondition>;
    const cultureOperationalCodes = scope === "tent" ? getKqCultureOperationalCodes(equippedCodes, cultureWear)
      : equippedCodes.filter(code => !cultureWear[code]?.due);
    return {
      levels, maintenance, cultureWear, equippedCodes, cultureOperationalCodes,
      operationalCodes: cultureOperationalCodes.filter(code => !maintenance[code]?.due),
      ownedCodes: availableOwned.map(row => String(row.equipment_code)),
      purchasedCodes: availableOwned.filter(row => Number(row.purchase_price_cents ?? 0) > 0).map(row => String(row.equipment_code)),
    };
  };
  const sharedEquipment = buildProfile(1, "workshop");
  const buildings: KqBuildingEquipmentSnapshot[] = equipmentScopeVersion === 3
    ? Array.from({ length: Math.ceil(productionUnits / 4) }, (_, index) => ({
      buildingNumber: index + 1, anchorTentNumber: index * 4 + 1, ...buildProfile(index * 4 + 1, "building"),
    })) : [];
  const tents = Array.from({ length: productionUnits }, (_, index): KqTentEquipmentSnapshot => ({
    tentNumber: index + 1,
    ...buildProfile(index + 1, "tent"),
  }));
  const selectedTent = tents[(requestedTentNumber <= productionUnits ? requestedTentNumber : 1) - 1];
  const building = buildings.find(item => item.buildingNumber === getKqEquipmentBuildingNumber(selectedTent.tentNumber));
  const selected = {
    tentNumber: selectedTent.tentNumber,
    ownedCodes: [...selectedTent.ownedCodes, ...(building?.ownedCodes ?? []), ...sharedEquipment.ownedCodes],
    purchasedCodes: [...selectedTent.purchasedCodes, ...(building?.purchasedCodes ?? []), ...sharedEquipment.purchasedCodes],
    equippedCodes: [...selectedTent.equippedCodes, ...(building?.equippedCodes ?? []), ...sharedEquipment.equippedCodes],
    levels: { ...selectedTent.levels, ...building?.levels, ...sharedEquipment.levels },
    maintenance: { ...selectedTent.maintenance, ...sharedEquipment.maintenance },
    cultureWear: { ...selectedTent.cultureWear, ...building?.cultureWear },
    cultureOperationalCodes: [...selectedTent.cultureOperationalCodes, ...(building?.cultureOperationalCodes ?? []), ...sharedEquipment.cultureOperationalCodes],
    operationalCodes: [...selectedTent.operationalCodes, ...(building?.operationalCodes ?? []), ...sharedEquipment.operationalCodes],
  };
  return {
    ...selected, tents, buildings, equipmentScopeVersion, sharedEquipment, equipmentPricingUnits: 1, career,
    chanvrierProfile: parseChanvrierProfile(wallet.data.chanvrier),
    expansionEnergyCents: productionUnits < 8 ? quoteKqEnergy([...KQ_STARTING_EQUIPMENT_CODES]).totalCents : 0,
    productionUnits, production: getKqProductionExpansion(productionUnits, selected.purchasedCodes, selected.levels),
    strength,
    cashCents: Number(wallet.data.cash_cents ?? 0),
    reputation: Number(wallet.data.reputation ?? 0),
    activeRun: Number(activeRuns.count ?? 0) > 0,
    readyLotCount: Number(readyLots.count ?? 0) + (availableFlowers.individualUnpersistedCount ?? 0),
    availableFlowerCount: availableFlowers.availableFlowerCount,
    curingFlowerCount: availableFlowers.curingFlowerCount,
    ...(availableFlowers.trimFlowerCount !== undefined ? { trimFlowerCount: availableFlowers.trimFlowerCount } : {}),
    routePlan,
    routeMasteries: (routeMasteries.data ?? []).flatMap((row) => {
      const route = String(row.route ?? "");
      if (!isKqMarketRouteCode(route)) return [];
      return [{
        route,
        saleCount: Math.max(0, Math.trunc(Number(row.sale_count ?? 0))),
        bestJuryScore: Math.max(0, Math.min(10, Number(row.best_jury_score ?? 0))),
        totalPayoutCents: Math.max(0, Math.trunc(Number(row.total_payout_cents ?? 0))),
        totalReputation: Math.trunc(Number(row.total_reputation ?? 0)),
        masteredAt: String(row.mastered_at ?? ""),
      }];
    }),
    catalog: KQ_EQUIPMENT_CATALOG.filter((item) => item.purchasable).map((item) => ({ ...getKqEquipmentAtLevel(item.code, selected.levels[item.code])!, priceCents: item.priceCents })),
  };
}

export async function setKqEquipmentRoutePlan(input: {
  userId: string;
  routePlan: KqEquipmentRoutePlan | null;
}) {
  assertUuid(input.userId, "Compte équipement invalide.");
  if (input.routePlan) {
    const route = KQ_MARKET_ROUTES.find((item) => item.code === input.routePlan?.route);
    const equipment = getKqEquipmentDefinition(input.routePlan.equipmentCode);
    if (!route || !equipment?.purchasable) throw new Error("Objectif de filière invalide.");
    if (!route.requiredUnlocks.some((unlock) => equipment.unlocks.includes(unlock))) {
      throw new Error("Cette machine ne contribue pas à la filière choisie.");
    }
  }
  const result = await createSupabaseServiceClient().rpc("rpc_kq_set_equipment_route_plan", {
    p_user_id: input.userId,
    p_route_code: input.routePlan?.route ?? null,
    p_equipment_code: input.routePlan?.equipmentCode ?? null,
  });
  if (result.error) throw new Error(`[supabase:rpc_kq_set_equipment_route_plan] ${result.error.message}`);
  return result.data as { route: KqMarketRouteCode | null; equipmentCode: string | null };
}

export async function purchaseKqDurableEquipment(input: {
  userId: string;
  requestKey: string;
  equipmentCodes: string[];
  expectedPriceCents?: number;
  expectedUnits?: number;
  tentNumber?: number;
}) {
  assertTentNumber(input.tentNumber === undefined ? 1 : input.tentNumber);
  assertUuid(input.userId, "Compte équipement invalide.");
  assertUuid(input.requestKey, "Demande d’achat invalide.");
  assertProductionUnits(input.expectedUnits ?? 1);
  const equipmentCodes = [...new Set(input.equipmentCodes.map((code) => String(code).trim()))];
  if (equipmentCodes.length !== input.equipmentCodes.length || equipmentCodes.length < 1 || equipmentCodes.length > 8) {
    throw new Error("Panier d’équipement invalide.");
  }
  if (equipmentCodes.some((code) => !KQ_EQUIPMENT_CATALOG.some((item) => item.code === code && item.purchasable))) {
    throw new Error("Un équipement du panier n’est pas disponible.");
  }

  const workshopCart = equipmentCodes.some(isKqProcessingEquipment);
  if (workshopCart && input.expectedPriceCents !== undefined && (!Number.isSafeInteger(input.expectedPriceCents) || input.expectedPriceCents <= 0)) {
    throw new Error("Montant du panier invalide.");
  }
  const rpc = createSupabaseServiceClient();
  const args = { p_user_id: input.userId, p_request_key: input.requestKey, p_equipment_codes: equipmentCodes };
  const result = workshopCart
    ? await rpc.rpc("rpc_kq_purchase_workshop_cart", { ...args, p_tent_number: input.tentNumber ?? null, p_expected_price_cents: input.expectedPriceCents ?? null,
      ...(input.tentNumber === undefined ? { p_expected_units: input.expectedUnits ?? 1 } : {}) })
    : input.tentNumber === undefined
      ? await rpc.rpc("rpc_kq_purchase_production_equipment", { ...args, p_expected_units: input.expectedUnits ?? 1 })
      : await rpc.rpc("rpc_kq_purchase_tent_equipment", { ...args, p_tent_number: input.tentNumber });
  if (result.error) {
    if (result.error.message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise ton entrepôt pour sélectionner une tente.");
    if (result.error.message.includes("production_invalid_tent")) throw new Error("Cette tente n’est pas disponible. Actualise ton entrepôt.");
    const message = result.error.message || "Achat d’équipement impossible.";
    const careerError = getChanvrierCareerError(message);
    if (careerError) throw new Error(careerError);
    if (message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise le panier.");
    if (message.includes("insufficient_equipment_cash")) throw new Error("Solde insuffisant.");
    if (message.includes("workshop_cart_price_changed")) throw new Error("Le prix du panier a changé. Recharge la page pour voir le nouveau total.");
    if (message.includes("equipment_already_owned")) throw new Error("Tu possèdes déjà un équipement du panier.");
    if (message.includes("equipment_unavailable")) throw new Error("Un équipement du panier n’est plus disponible.");
    throw new Error(`[supabase:rpc_kq_purchase_equipment] ${message}`);
  }
  return result.data as {
    purchaseId: string;
    equipmentCodes: string[];
    totalPriceCents: number;
    cashAfterCents: number;
    replayed: boolean;
  };
}

export async function purchaseKqWorkshopTier(input: {
  userId: string; requestKey: string; equipmentCode: string; targetLevel: number; expectedLevel: number; expectedPriceCents: number;
}) {
  assertUuid(input.userId, "Compte équipement invalide.");
  assertUuid(input.requestKey, "Demande d’achat invalide.");
  const price = getKqWorkshopTierPrice(input.equipmentCode, input.targetLevel, input.expectedLevel);
  if (price === null) throw new Error("Gamme d’atelier invalide ou déjà atteinte.");
  if (!Number.isSafeInteger(input.expectedPriceCents) || input.expectedPriceCents <= 0) {
    throw new Error("Prix de gamme invalide.");
  }
  const result = await createSupabaseServiceClient().rpc("rpc_kq_purchase_workshop_tier", {
    p_user_id: input.userId, p_request_key: input.requestKey, p_equipment_code: input.equipmentCode,
    p_target_level: input.targetLevel, p_expected_level: input.expectedLevel, p_expected_price_cents: input.expectedPriceCents,
  });
  if (result.error) {
    const message = result.error.message ?? "Achat de gamme impossible.";
    const careerError = getChanvrierCareerError(message);
    if (careerError) throw new Error(careerError);
    if (message.includes("equipment_level_changed")) throw new Error("Le niveau a changé. Actualise les gammes de l’atelier.");
    if (message.includes("workshop_tier_price_changed")) throw new Error("Le prix a changé. Recharge la page pour voir les nouveaux tarifs de l’atelier.");
    if (message.includes("insufficient_equipment_cash")) throw new Error("Solde insuffisant pour cette gamme.");
    if (message.includes("workshop_tier_maintenance")) throw new Error("Entretiens cette machine avant de changer de gamme.");
    if (message.includes("workshop_tier_request_mismatch")) throw new Error("Cette demande d’achat a déjà été utilisée pour un autre choix.");
    if (message.includes("equipment_unavailable") || message.includes("workshop_tier_invalid")) throw new Error("Cette gamme n’est plus disponible.");
    throw new Error(`[supabase:rpc_kq_purchase_workshop_tier] ${message}`);
  }
  return result.data as { equipmentCode: string; previousLevel: number; level: number; priceCents: number; cashAfterCents: number; replayed: boolean };
}

export async function upgradeKqDurableEquipment(input: {
  userId: string; requestKey: string; equipmentCode: string; expectedLevel: number; expectedPriceCents?: number; expectedUnits?: number; tentNumber?: number;
}) {
  assertTentNumber(input.tentNumber === undefined ? 1 : input.tentNumber);
  assertUuid(input.userId, "Compte équipement invalide.");
  assertUuid(input.requestKey, "Demande d’amélioration invalide.");
  assertProductionUnits(input.expectedUnits ?? 1);
  if (getKqEquipmentUpgradeCost(input.equipmentCode, input.expectedLevel) === null) {
    throw new Error("Niveau maximal atteint ou équipement non améliorable.");
  }
  const workshop = isKqProcessingEquipment(input.equipmentCode);
  if (workshop && input.expectedPriceCents !== undefined && (!Number.isSafeInteger(input.expectedPriceCents) || input.expectedPriceCents <= 0)) {
    throw new Error("Prix d’amélioration invalide.");
  }
  const rpc = createSupabaseServiceClient();
  const args = { p_user_id: input.userId, p_request_key: input.requestKey, p_equipment_code: input.equipmentCode, p_expected_level: input.expectedLevel };
  const result = workshop
    ? await rpc.rpc("rpc_kq_upgrade_workshop_machine", { ...args, p_expected_price_cents: input.expectedPriceCents ?? null,
      ...(input.tentNumber === undefined ? { p_expected_units: input.expectedUnits ?? 1 } : {}) })
    : input.tentNumber === undefined
      ? await rpc.rpc("rpc_kq_upgrade_production_equipment", { ...args, p_expected_units: input.expectedUnits ?? 1 })
      : await rpc.rpc("rpc_kq_upgrade_tent_equipment", { ...args, p_tent_number: equipmentRequestTent(input.equipmentCode, input.tentNumber) });
  if (result.error) {
    if (result.error.message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise ton entrepôt pour sélectionner une tente.");
    if (result.error.message.includes("production_invalid_tent")) throw new Error("Cette tente n’est pas disponible. Actualise ton entrepôt.");
    const message = result.error.message;
    const careerError = getChanvrierCareerError(message);
    if (careerError) throw new Error(careerError);
    if (message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise le prix de l’amélioration.");
    if (message.includes("insufficient_equipment_cash")) throw new Error("Solde insuffisant pour cette amélioration.");
    if (message.includes("equipment_level_changed")) throw new Error("Le niveau a changé. Actualise le matériel avant de réessayer.");
    if (message.includes("workshop_upgrade_price_changed")) throw new Error("Le prix de l’amélioration a changé. Recharge la page pour voir le nouveau montant.");
    if (message.includes("equipment_not_purchased")) throw new Error("Achète d’abord cet équipement.");
    if (message.includes("equipment_max_level")) throw new Error("Niveau 10 déjà atteint.");
    if (message.includes("equipment_upgrade_request_mismatch")) throw new Error("Demande d’amélioration déjà utilisée.");
    throw new Error(`[supabase:rpc_kq_upgrade_equipment] ${message}`);
  }
  return result.data as { equipmentCode: string; level: number; priceCents: number; cashAfterCents: number; replayed: boolean };
}

export async function repairKqMachine(input: { userId: string; equipmentCode: string; requestKey: string; expectedVersion: number; expectedCostCents: number; tentNumber?: number }) {
  assertTentNumber(input.tentNumber === undefined ? 1 : input.tentNumber);
  assertUuid(input.userId, "Compte équipement invalide.");
  assertUuid(input.requestKey, "Demande de réparation invalide.");
  if (!getKqMachineCondition(input.equipmentCode, 1, 0) || !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 0
    || !Number.isSafeInteger(input.expectedCostCents) || input.expectedCostCents < 0) throw new Error("Réparation invalide.");
  const result = await createSupabaseServiceClient().rpc(input.tentNumber === undefined ? "rpc_kq_repair_machine" : "rpc_kq_repair_tent_machine", {
    p_user_id: input.userId, p_equipment_code: input.equipmentCode, p_request_key: input.requestKey,
    p_expected_version: input.expectedVersion, p_expected_cost_cents: input.expectedCostCents,
    ...(input.tentNumber !== undefined ? { p_tent_number: equipmentRequestTent(input.equipmentCode, input.tentNumber) } : {}),
  });
  if (result.error) {
    if (result.error.message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise ton entrepôt pour sélectionner une tente.");
    if (result.error.message.includes("production_invalid_tent")) throw new Error("Cette tente n’est pas disponible. Actualise ton entrepôt.");
    const messages: Record<string, string> = {
      machine_not_owned: "Cette machine ne t’appartient pas.", machine_unavailable: "Cette machine ne peut pas être réparée.",
      machine_not_due: "Cette machine fonctionne encore : aucune réparation nécessaire.", machine_condition_changed: "L’état ou le coût a changé. Actualise ton entrepôt.",
      machine_insufficient_cash: "Trésorerie insuffisante pour réparer. Tu peux continuer à vendre tes fleurs brutes.",
      machine_request_mismatch: "Cette demande a déjà servi à une autre réparation.",
    };
    for (const [code, message] of Object.entries(messages)) if (result.error.message.includes(code)) throw new Error(message);
    throw new Error(`[supabase:machine-repair] ${result.error.message}`);
  }
  return result.data;
}

export async function equipKqDurableEquipment(input: { userId: string; equipmentCode: string; tentNumber?: number }) {
  assertTentNumber(input.tentNumber === undefined ? 1 : input.tentNumber);
  assertUuid(input.userId, "Compte équipement invalide.");
  if (KQ_RETIRED_EQUIPMENT_CODES.includes(input.equipmentCode)) throw new Error("Cet équipement n’est plus disponible.");
  const equipment = getKqEquipmentDefinition(input.equipmentCode);
  if (!equipment) throw new Error("Équipement inconnu.");
  const supabase = createSupabaseServiceClient();
  const storageTent = getKqEquipmentStorageTent(input.equipmentCode, input.tentNumber ?? 1);
  if (!isKqBuildingEquipment(input.equipmentCode) || storageTent === (input.tentNumber ?? 1)) {
  const owned = await supabase.from("kq_player_equipment").select("equipment_code,purchase_price_cents,culture_wear_percent").eq("user_id", input.userId).eq("tent_number", storageTent);
  if (owned.error) throw new Error(`[supabase:kq_player_equipment] ${owned.error.message}`);
  const ownedCodes = (owned.data ?? []).map((row) => String(row.equipment_code));
  const ownership = (owned.data ?? []).find((row) => String(row.equipment_code) === equipment.code);
  if (!ownership) throw new Error("Cet équipement ne t’appartient pas.");
  if (Number(ownership.culture_wear_percent ?? 0) >= 100 && getKqCultureEquipmentCondition(equipment.code)) {
    throw new Error("Cet équipement est en fin de vie. Remplace-le dans ton entrepôt.");
  }
  if (equipment.purchasable && Number(ownership.purchase_price_cents ?? 0) <= 0) {
    throw new Error("Cet équipement doit être acheté avant de pouvoir être installé.");
  }
  if ((equipment.requirements ?? []).length > 0) {
    const requirementState = getKqEquipmentRequirementState({
      equipment,
      ownedCodes,
    });
    if (!requirementState.compatible) {
      throw new Error(`Installation bloquée · prérequis : ${requirementState.missing.map((requirement) => requirement.label).join(" ou ")}.`);
    }
  }
  }
  const result = await supabase.rpc(input.tentNumber === undefined ? "rpc_kq_equip_durable" : "rpc_kq_equip_tent_equipment", {
    p_user_id: input.userId,
    p_equipment_code: input.equipmentCode,
    ...(input.tentNumber !== undefined ? { p_tent_number: equipmentRequestTent(input.equipmentCode, input.tentNumber) } : {}),
  });
  if (result.error) {
    if (result.error.message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise ton entrepôt pour sélectionner une tente.");
    if (result.error.message.includes("production_invalid_tent")) throw new Error("Cette tente n’est pas disponible. Actualise ton entrepôt.");
    const message = result.error.message || "Installation impossible.";
    if (message.includes("equipment_not_owned")) throw new Error("Cet équipement ne t’appartient pas.");
    if (message.includes("equipment_not_purchased")) throw new Error("Cet équipement doit être acheté avant de pouvoir être installé.");
    if (message.includes("culture_equipment_broken")) throw new Error("Cet équipement est en fin de vie. Remplace-le dans ton entrepôt.");
    throw new Error(`[supabase:rpc_kq_equip_durable] ${message}`);
  }
  return result.data as { equipmentCode: string; slot: string; equipped: boolean };
}

export async function replaceKqCultureEquipment(input: { userId: string; equipmentCode: string; requestKey: string; expectedVersion: number; expectedCostCents: number; tentNumber?: number }) {
  assertTentNumber(input.tentNumber === undefined ? 1 : input.tentNumber);
  assertUuid(input.userId, "Compte équipement invalide.");
  assertUuid(input.requestKey, "Demande de remplacement invalide.");
  if (!getKqCultureEquipmentCondition(input.equipmentCode) || !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 0
    || !Number.isSafeInteger(input.expectedCostCents) || input.expectedCostCents <= 0 || input.expectedCostCents > 2147483647) {
    throw new Error("Remplacement invalide.");
  }
  const result = await createSupabaseServiceClient().rpc(input.tentNumber === undefined ? "rpc_kq_replace_culture_equipment" : "rpc_kq_replace_tent_culture_equipment", {
    p_user_id: input.userId, p_equipment_code: input.equipmentCode, p_request_key: input.requestKey,
    p_expected_version: input.expectedVersion, p_expected_cost_cents: input.expectedCostCents,
    ...(input.tentNumber !== undefined ? { p_tent_number: equipmentRequestTent(input.equipmentCode, input.tentNumber) } : {}),
  });
  if (result.error) {
    if (result.error.message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise ton entrepôt pour sélectionner une tente.");
    if (result.error.message.includes("production_invalid_tent")) throw new Error("Cette tente n’est pas disponible. Actualise ton entrepôt.");
    const messages: Record<string, string> = {
      culture_equipment_not_owned: "Cet équipement ne t’appartient pas.",
      culture_equipment_unavailable: "Cet équipement ne peut pas être remplacé.",
      culture_equipment_not_due: "Cet équipement fonctionne encore : aucun remplacement nécessaire.",
      culture_equipment_condition_changed: "L’état ou le prix a changé. Actualise ton entrepôt.",
      culture_equipment_active_run: "Termine la culture en cours avant de remplacer le matériel.",
      culture_equipment_insufficient_cash: "Trésorerie insuffisante pour remplacer cet équipement. Le matériel de départ permet de continuer à cultiver.",
      culture_equipment_request_mismatch: "Cette demande a déjà servi à un autre remplacement. Actualise ton entrepôt.",
    };
    for (const [code, message] of Object.entries(messages)) if (result.error.message.includes(code)) throw new Error(message);
    throw new Error(`[supabase:culture-equipment-replacement] ${result.error.message}`);
  }
  return result.data as { equipmentCode: string; paidCents: number; cashAfterCents: number; level: number; version: number; replayed: boolean };
}


export async function expandKqProduction(input: {
  userId: string; requestKey: string; expectedUnits: number; expectedCostCents: number;
}) {
  assertUuid(input.userId, "Compte équipement invalide.");
  assertUuid(input.requestKey, "Demande d’agrandissement invalide.");
  if (!KQ_PRODUCTION_UNITS.some(units => units === input.expectedUnits) || input.expectedUnits === 8
    || !Number.isSafeInteger(input.expectedCostCents) || input.expectedCostCents <= 0 || input.expectedCostCents > 2147483647) {
    throw new Error("Devis d’agrandissement invalide.");
  }
  const result = await createSupabaseServiceClient().rpc("rpc_kq_expand_production", {
    p_user_id: input.userId, p_request_key: input.requestKey,
    p_expected_units: input.expectedUnits, p_expected_cost_cents: input.expectedCostCents,
  });
  if (result.error) {
    const careerError = getChanvrierCareerError(result.error.message);
    if (careerError) throw new Error(careerError);
    if (result.error.message.includes("production_units_changed")) throw new Error("Ton installation a changé. Actualise ton entrepôt pour sélectionner une tente.");
    if (result.error.message.includes("production_invalid_tent")) throw new Error("Cette tente n’est pas disponible. Actualise ton entrepôt.");
    const messages: Record<string, string> = {
      production_invalid_request: "Devis d’agrandissement invalide.",
      production_request_mismatch: "Cette demande a déjà servi à un autre agrandissement.",
      production_active_run: "Termine la culture en cours avant d’agrandir ton installation.",
      production_units_changed: "Ton installation a changé. Actualise ton entrepôt.",
      production_max_units: "Tes deux entrepôts sont déjà entièrement équipés.",
      production_equipment_maintenance: "Remplace ou répare le matériel hors service avant d’agrandir ton installation.",
      production_price_changed: "Le prix du matériel a changé. Actualise le devis d’agrandissement.",
      production_insufficient_cash: "Trésorerie insuffisante pour cet agrandissement.",
    };
    for (const [code, message] of Object.entries(messages)) if (result.error.message.includes(code)) throw new Error(message);
    throw new Error("[supabase:production-expansion] " + result.error.message);
  }
  return result.data as { productionUnits: number; previousUnits: number; addedUnits: number; priceCents: number; cashAfterCents: number; replayed: boolean };
}
