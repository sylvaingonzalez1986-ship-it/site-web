import "server-only";
import { KQ_ENERGY_MODES, quoteKqTentEnergy, type KqEnergyMode, type KqEnergySummary, type KqEnergySnapshot } from "@/lib/kanab-quest-energy";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { getKqEquipmentShopSnapshot } from "./kanab-quest-equipment-backend";
import { getKqEquipmentDefinition } from "../kanab-quest-equipment";
import { getKqEffectiveTentProfiles } from "../kanab-quest-production";
import { getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse-backend";
import { quoteKqWarehouseEnergy } from "../kanab-quest-warehouse-run";
import { getKqPlayerActiveRun, type KqRunSelection } from "./kanab-quest-backend";
import { getKqCampaignParticipants, getKqCampaignTotals, getKqCampaignWarehouse } from "../kanab-quest-campaign";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getKqEnergySummary(userId: string): Promise<KqEnergySummary> {
  if (!UUID.test(userId)) throw new Error("Compte énergie invalide.");
  const result = await createSupabaseServiceClient().rpc("rpc_kq_energy_snapshot", { p_user_id: userId });
  if (result.error) throw new Error(`[supabase:energy] ${result.error.message}`);
  return result.data as KqEnergySummary;
}
export async function getKqEnergySnapshot(userId: string, selection: KqRunSelection & { campaign?: boolean } = {}): Promise<KqEnergySnapshot> {
  const selected = selection.runId || selection.zoneId ? await getKqPlayerActiveRun(userId, selection) : null;
  if (selection.runId && !selected) throw new Error("Culture introuvable pour ce compte.");
  const [rawSummary, shop, storedWarehouse] = await Promise.all([
    getKqEnergySummary(userId), getKqEquipmentShopSnapshot(userId),
    selected ? Promise.resolve(selected.state.warehouse ?? null)
      : selection.zoneId ? getKqWarehouseRunSnapshot(userId, selection.zoneId) : getKqWarehouseRunSnapshot(userId),
  ]);
  const campaignMembers = selected?.state.campaign?.members ?? (selection.campaign && storedWarehouse
    ? getKqCampaignParticipants(storedWarehouse.sourceState, storedWarehouse.revision, storedWarehouse.cultureEquipment, storedWarehouse.productionReservedZoneId, 2) : null);
  const aggregate = campaignMembers ? getKqCampaignWarehouse(campaignMembers) : storedWarehouse;
  const totals = campaignMembers ? getKqCampaignTotals(campaignMembers) : null;
  const warehouse = aggregate && totals ? { ...aggregate, energyCostCents: totals.energyCostCents, consumablesCostCents: totals.consumablesCostCents,
    operatingCostCents: totals.energyCostCents + totals.consumablesCostCents } : aggregate;
  const supplierInvoices = rawSummary.supplierInvoices ?? (rawSummary.supplierInvoice ? [rawSummary.supplierInvoice] : []);
  const memberRunIds = selected?.state.campaign?.members.map(member => member.runId);
  const summary = { serverNow: new Date().toISOString(), ...rawSummary, supplierInvoices: memberRunIds ? supplierInvoices.filter(invoice => memberRunIds.includes(invoice.runId)) : supplierInvoices,
    supplierInvoice: campaignMembers ? null : selected ? supplierInvoices.find(invoice => invoice.runId === selected.runId) ?? null
      : selection.zoneId ? null : rawSummary.supplierInvoice ?? null };
  if (warehouse) {
    const quote = quoteKqWarehouseEnergy(warehouse);
    return { ...summary, dogCare: null, warehouse, cashCents: shop.cashCents, chanvrierStrength: shop.strength,
      ...(campaignMembers ? { campaignZoneCount: campaignMembers.length } : {}),
      quotes: { eco: quote, balanced: quote, intensive: quote }, maintenanceDueNext: [],
      cultureEquipmentCodes: [], cultureOperationalCodes: [], cultureWear: {} };
  }
  if (selected?.state.energy) {
    const quote = selected.state.energy;
    return { ...summary, cashCents: shop.cashCents, chanvrierStrength: shop.strength,
      quotes: { eco: quote, balanced: quote, intensive: quote }, maintenanceDueNext: [],
      cultureEquipmentCodes: [], cultureOperationalCodes: [], cultureWear: {} };
  }
  return { ...summary, tents: shop.tents, buildings: shop.buildings, equipmentScopeVersion: shop.equipmentScopeVersion, productionUnits: shop.productionUnits, cashCents: shop.cashCents, chanvrierStrength: shop.strength,
    cultureWear: shop.cultureWear, cultureEquipmentCodes: shop.equippedCodes, cultureOperationalCodes: shop.cultureOperationalCodes,
    maintenanceDueNext: shop.sharedEquipment.equippedCodes.filter(code => shop.sharedEquipment.maintenance[code]?.remaining <= 1).map(code => `Atelier commun · ${getKqEquipmentDefinition(code)?.name ?? code}`),
    quotes: Object.fromEntries(
    (Object.keys(KQ_ENERGY_MODES) as KqEnergyMode[]).map((mode) => [mode, quoteKqTentEnergy(getKqEffectiveTentProfiles(shop), mode, shop.equipmentScopeVersion === 3 ? "building" : "tent")]),
  ) as KqEnergySnapshot["quotes"] };
}
export async function payKqEnergy(input: { userId: string; requestKey: string; expectedCents: number }) {
  if (!UUID.test(input.userId) || !UUID.test(input.requestKey) || !Number.isSafeInteger(input.expectedCents) || input.expectedCents <= 0 || input.expectedCents > 2147483647) throw new Error("Règlement invalide.");
  const result = await createSupabaseServiceClient().rpc("rpc_kq_pay_energy", {
    p_user_id: input.userId, p_request_key: input.requestKey, p_expected_cents: input.expectedCents,
  });
  if (result.error) {
    if (result.error.message.includes("energy_balance_changed")) throw new Error("Le montant dû a changé. Actualise avant de payer.");
    if (result.error.message.includes("insufficient_equipment_cash")) throw new Error("Trésorerie insuffisante. Les prochaines ventes régleront progressivement la facture.");
    if (result.error.message.includes("energy_request_mismatch")) throw new Error("Demande déjà utilisée. Actualise avant de payer.");
    throw new Error(`[supabase:energy-payment] ${result.error.message}`);
  }
  return result.data as { paidCents: number; cashAfterCents: number; replayed: boolean };
}
