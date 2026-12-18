import "server-only";
import { isKqHarvestMassReceipt, reconcileKqHarvestMass } from "@/lib/kq-harvest-mass-receipt";
import { readKqHarvestOrigin } from "@/lib/kq-harvest-origin";
import {readKqIndividualJuryReceipt} from "@/lib/kanab-quest-storage";

import { changeKqStorageCapacity, getKqStorageContainer, getKqStorageMethod, isKqStorageLot, KQ_STORAGE_CONTAINERS, KQ_STORAGE_METHODS, projectKqStorageLot, type KqStorageLot } from "@/lib/kanab-quest-storage";
import { getKqProductionDryingReadyMs } from "@/lib/kanab-quest-staff-production";
import type { KqDryingTransfer, KqDryingTransferReceipt, KqStaffPostHarvestLot, KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { createSupabaseServiceClient } from "./admin";
import { settleKqStaffIfAvailable } from "./kanab-quest-staff-backend";
import { createKqFlowerTrimReader } from "@/lib/kanab-quest-flower-trim";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function uuid(value: unknown): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new Error("Identifiant de stockage invalide.");
  return value;
}
function databaseError(message: string): never {
  const messages: Record<string, string> = {
    drying_transfer_unavailable: "Ce lot n’est pas disponible pour le transfert.",
    drying_transfer_not_ready: "Ce lot n’a pas fini de sécher.",
    drying_transfer_no_space: "Pas assez de contenants libres pour tout le lot. Il reste au Séchoir.",
    staff_trim_required: "Termine le trim de cette récolte dans l’Atelier.",
    storage_invalid_request: "Demande de stockage invalide.", storage_invalid_method: "Installation inconnue.",
    storage_request_mismatch: "Cette demande a déjà servi pour une autre opération.",
    storage_already_owned: "Tu possèdes déjà cette installation.", storage_not_owned: "Achète cette installation avant de l’utiliser.",
    storage_insufficient_cash: "Trésorerie insuffisante pour cette installation.",
    kq_individual_unavailable: "Ce lot ne peut plus être présenté au jury individuel.",
    kq_individual_unprotected: "Range tout le lot dans des contenants avant de le présenter.",
    kq_individual_stats: "Le dossier de cette fleur est incomplet.",
    kq_curing_required: "Termine l’affinage avant de présenter le lot.",
    storage_lot_unavailable: "Ce lot n’est plus disponible dans ton entrepôt.",
    storage_jury_required: "Termine le curing puis présente cette fleur au jury avant de vendre le surplus.",
    storage_invalid_quantity: "Choisis entre 1 et 1 000 contenants par achat.",
    storage_container_not_installed: "Ce modèle de contenant n’est pas installé dans ton entrepôt.",
    storage_container_capacity: "Pas assez de contenants libres de ce modèle pour accueillir tout le lot.",
    warehouse_service_capacity_in_use: "Cette place est réservée aux stocks et aux cultures en cours. Choisis un autre contenant ou agrandis le stockage.",
    warehouse_storage_purchase: "Ajoute ou agrandis une zone de stockage sur le plan de l’entrepôt pour acheter les contenants correspondants.",
    warehouse_storage_method_not_installed: "Cette méthode de conservation n’est pas installée dans une zone du plan.",
    storage_prepared_overflow: "Ce stock transformé nécessite des contenants supplémentaires.",
    warehouse_wholesale_exhausted: "La capacité d’achat des grossistes est épuisée. Consulte la prochaine recharge au comptoir.",
  };
  for (const [code, explanation] of Object.entries(messages)) if (message.includes(code)) throw new Error(explanation);
  throw new Error(`[supabase:storage] ${message}`);
}
export type KqStoredStorageLot = {
  flowerId: string; varietyName: string; harvestGrams: number; flowerStatus: string;
  state: KqStorageLot; gameClockCutoverAt?: string; revision: number; juryScore: number | null; marketStatus?: string | null;
  overflowOffer?: { units: number; payoutCents: number; netPayoutCents: number };
};
type StoredSnapshot = Omit<KqStorageSnapshot, "catalog" | "containers" | "lots"> & {
  lots: KqStoredStorageLot[];
  businessStartedAt?: string | null;
  gameClockCutoverAt?: string;
};

export function projectKqStoredStorageLot(lot: KqStoredStorageLot, nowMs: number, cutoverMs?: number) {
  if (!isKqStorageLot(lot.state)) throw new Error("[supabase:storage] invalid_storage_state");
  const individual=readKqIndividualJuryReceipt(lot.state.individualJury);
  return projectKqStorageLot(lot.state, nowMs, individual ? individual.scoreTenths/10 : lot.juryScore ?? undefined, cutoverMs ?? (lot.gameClockCutoverAt ? Date.parse(lot.gameClockCutoverAt) : undefined));
}
export async function getKqStorageRecords(userId: string): Promise<StoredSnapshot> {
  const result = await createSupabaseServiceClient().rpc("rpc_kq_storage_state", { p_user_id: uuid(userId) });
  if (result.error) databaseError(result.error.message);
  const stored = result.data as StoredSnapshot;
  if (!stored.gameClockCutoverAt) return stored;
  return { ...stored, lots: stored.lots.map(lot => ({ ...lot, gameClockCutoverAt: stored.gameClockCutoverAt })) };
}
/** One comparable horizon for every available model. Only scores are public.
 * UI and placement RPC still check reservations against the entire inventory. */
function storageOutlook(lot: KqStoredStorageLot, current: StoredSnapshot, nowMs: number) {
  const cutoverAt = current.gameClockCutoverAt ?? lot.gameClockCutoverAt;
  const cutover = cutoverAt ? Date.parse(cutoverAt) : undefined;
  const projection = projectKqStoredStorageLot(lot, nowMs, cutover);
  const capacity = lot.state.capacity;
  if (!capacity?.totalUnits) return { projection };
  const at = projection.nextChangeAt;
  const installed = current.installedContainers ?? current.ownedContainers;
  const scores: Record<string, number> = {};
  for (const container of KQ_STORAGE_CONTAINERS) {
    const quantity = Math.ceil(capacity.totalUnits / container.capacityUnits);
    if ((installed?.[container.code] ?? 0) < quantity) continue;
    const state = changeKqStorageCapacity(lot.state, {
      ...capacity, allocations: [{ containerCode: container.code, quantity, storedUnits: capacity.totalUnits }],
    }, nowMs, cutover);
    scores[container.code] = projectKqStoredStorageLot({ ...lot, state }, Date.parse(at), cutover).conditionScore;
  }
  return { projection, placementForecast: { at, scores } };
}

function snapshot(current: StoredSnapshot, staff?: unknown): KqStorageSnapshot {
  const nowMs = Date.parse(current.serverNow);
  const trim = createKqFlowerTrimReader(staff);
  const originFields=(value:unknown)=>{const origin=readKqHarvestOrigin(value);return origin?{origin}:{};};
  return { ...current,
    ...(current.dryingTransfers?{dryingTransfers:current.dryingTransfers.map(({origin,...lot})=>({...lot,...originFields(origin)}))}:{}),
    catalog: KQ_STORAGE_METHODS, containers: KQ_STORAGE_CONTAINERS, lots: current.lots.filter(lot => lot.marketStatus !== "sold").map(lot => ({
    flowerId: lot.flowerId, varietyName: lot.varietyName, harvestGrams: Number(lot.harvestGrams), flowerStatus: lot.flowerStatus,
    trim: trim(lot.flowerId, lot.state.harvestedAt),
    individualJury: readKqIndividualJuryReceipt(lot.state.individualJury),
    ...originFields(lot.state.origin),
    ...(lot.state.dryingTransfer ? { dryingTransfer: lot.state.dryingTransfer } : {}),
    ...storageOutlook(lot, current, nowMs),
    ...(lot.overflowOffer ? { overflowOffer: lot.overflowOffer } : {}),
  })) };
}
async function withKqDryingTransferMass(
  client: ReturnType<typeof createSupabaseServiceClient>, userId: string, transfers: KqDryingTransfer[],
): Promise<KqDryingTransfer[]> {
  const flowerIds = transfers.map(lot => lot.flowerId);
  if (!flowerIds.length) return transfers;
  try {
    const { data, error } = await client.from("kq_flowers")
      .select("id,run:kq_runs!inner(id,reserved:state->cultureCycle->dryingMethod->reservedGrams,net:state->harvestGrams,spoiled:state->cultureCycle->spoiledDryGrams,mass:state->harvestMassReceipt)")
      .eq("owner_id", userId).eq("run.user_id", userId).in("id", flowerIds);
    if (error || !data) return transfers;
    const runsByFlower = new Map(data.map(row => [row.id, row.run]));
    return transfers.map(lot => {
      const row = runsByFlower.get(lot.flowerId);
      // An absent recorded support is not a zero reservation. Capacity for
      // confirmed lots with a selected support follows its equipment guard.
      const run = Array.isArray(row) ? row[0] : row;
      if (!run) return lot;
      if (lot.source === "campaign") return typeof run.id === "string" ? { ...lot, runId: run.id } : lot;
      const mass = isKqHarvestMassReceipt(run.mass) && run.mass.lotId === run.id
        ? { harvestMassReceipt: run.mass } : {};
      const balance = mass.harvestMassReceipt && typeof run.spoiled === "number" && typeof run.net === "number"
        ? reconcileKqHarvestMass(mass.harvestMassReceipt, run.spoiled, run.net) : null;
      const receipt = { ...(typeof run.id === "string" ? { runId: run.id } : {}), ...mass, ...(balance ? { confirmedMassBalance: balance } : {}) };
      if (typeof run.reserved !== "number" || !Number.isFinite(run.reserved) || run.reserved <= 0
        || typeof run.net !== "number" || !Number.isFinite(run.net) || run.net < 0) return {...lot, ...receipt};
      return {...lot, ...receipt, reservedDryGrams: run.reserved, occupiedDryGrams: Math.max(run.reserved, run.net)};
    });
  } catch { return transfers; }
}

export async function getKqStorageSnapshot(userId: string) {
  uuid(userId);
  let staff: Awaited<ReturnType<typeof settleKqStaffIfAvailable>> = null;
  // Keep stock readable when trim cannot be confirmed; never grant readiness.
  try { staff = await settleKqStaffIfAvailable(userId); } catch { /* unknown trim */ }
  const client = createSupabaseServiceClient();
  const result = await client.rpc("rpc_kq_warehouse_storage_state", { p_user_id: uuid(userId) });
  if (result.error) databaseError(result.error.message);
  const stored = result.data as StoredSnapshot;
  const storage = snapshot(stored, staff);
  if (storage.dryingTransfers?.length) {
    storage.dryingTransfers = await withKqDryingTransferMass(client, userId, storage.dryingTransfers);
  }
  // Older SQL snapshots omitted the origin. The staff snapshot uses the same rule.
  const businessStartedAt = stored.businessStartedAt === undefined ? staff?.context?.businessStartedAt : stored.businessStartedAt;
  const cutover = staff?.context.gameClockCutoverAt ? Date.parse(staff.context.gameClockCutoverAt) : undefined;
  const production = staff?.state?.production;
  const staffPostHarvest = production?.lots.flatMap((lot): KqStaffPostHarvestLot[] => {
    if (!(lot.grams > 0) || lot.stage === "culture") return [];
    const step = lot.stage === "ready" ? "sell" : lot.stage;
    const job = production.jobs.find(job => job.lotId === lot.id && job.step === step);
    const origin=readKqHarvestOrigin(lot.origin);
    return [{ id: lot.id, grams: lot.grams, route: lot.route, stage: lot.stage,
      ...(origin?.source==="staff"?{origin}:{}),
      readyAt: new Date(getKqProductionDryingReadyMs(lot, cutover)).toISOString(),
      ...(lot.dryingClimate && lot.dryingStartedAt ? {dryingStartedAt:lot.dryingStartedAt} : {}),
      ...(job ? { workEndsAt: job.completesAt } : {}) }];
  });
  return { ...storage, businessStartedAt, ...(staff ? { staffPostHarvest: staffPostHarvest ?? [] } : {}) };
}
export async function handleKqStorageAction(userId: string, body: Record<string, unknown>) {
  uuid(userId);
  const action = String(body.action);
  if (action === "individual-jury") {
    const flowerId=uuid(body.flowerId);
    if(Object.keys(body).some(key=>!["action","flowerId","requestKey"].includes(key)))throw new Error("Demande de jury invalide.");
    await settleKqStaffIfAvailable(userId);
    const result=await createSupabaseServiceClient().rpc("rpc_kq_confirm_individual_jury",{p_user_id:userId,p_flower_id:flowerId});
    if(result.error)databaseError(result.error.message);
    return getKqStorageSnapshot(userId);
  }
  if (action === "transfer-dried") {
    const flowerId = uuid(body.flowerId);
    if (Object.keys(body).some(key => !["action", "flowerId"].includes(key))) throw new Error("Demande de transfert invalide.");
    const result = await createSupabaseServiceClient().rpc("rpc_kq_transfer_dried_lot", { p_user_id: userId, p_flower_id: flowerId });
    if (result.error) databaseError(result.error.message);
    return result.data as KqDryingTransferReceipt;
  }
  const needsLot = action === "assign" || action === "place" || action === "sell-overflow";
  if (!["buy", "select-default", "assign", "place", "sell-overflow"].includes(action)
    || (!needsLot && body.flowerId !== undefined)) throw new Error("Demande de stockage invalide.");
  if (action === "buy") {
    if (typeof body.containerCode !== "string" || !getKqStorageContainer(body.containerCode)
      || typeof body.quantity !== "number" || !Number.isSafeInteger(body.quantity) || body.quantity < 1 || body.quantity > 1000
      || body.methodCode !== undefined) throw new Error("Quantité ou contenant invalide.");
  } else if (action === "place") {
    if (typeof body.containerCode !== "string" || !getKqStorageContainer(body.containerCode)
      || body.methodCode !== undefined || body.quantity !== undefined) throw new Error("Demande de placement invalide.");
  } else if (action === "select-default" || action === "assign") {
    if (typeof body.methodCode !== "string" || !getKqStorageMethod(body.methodCode)
      || body.containerCode !== undefined || body.quantity !== undefined) throw new Error("Demande de stockage invalide.");
  } else if (body.methodCode !== undefined || body.containerCode !== undefined || body.quantity !== undefined) throw new Error("Demande de stockage invalide.");
  const result = await createSupabaseServiceClient().rpc("rpc_kq_storage_capacity_command", {
    p_user_id: userId, p_action: action, p_method_code: body.methodCode ?? null,
    p_container_code: body.containerCode ?? null, p_quantity: body.quantity ?? null,
    p_flower_id: needsLot ? uuid(body.flowerId) : null, p_request_key: uuid(body.requestKey),
  });
  if (result.error) databaseError(result.error.message);
  return snapshot(result.data as StoredSnapshot);
}
