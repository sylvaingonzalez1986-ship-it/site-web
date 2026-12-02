import { KQ_BUDDIES, getKqRunProjection, isKqCultureDead, type KqGameState } from "./kanab-quest-game";
import { getKqBuddieCultivationProfile, isKqBuddieCultivationProfile, type KqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { getKqWarehouseRunSnapshot, isKqWarehouseRunSnapshot, isKqWarehouseZoneOperational, type KqWarehouseRunSnapshot, type KqWarehouseState } from "./kanab-quest-warehouse";
import { quoteKqWarehouseEnergy } from "./kanab-quest-warehouse-run";
import type { KqWarehouseCondition } from "./kanab-quest-warehouse-condition";

export type KqCampaignParticipant = {
  zoneId: string;
  buddieCode: string;
  warehouse: KqWarehouseRunSnapshot;
  cultivationProfile: KqBuddieCultivationProfile;
};
export type KqCampaignMember = KqCampaignParticipant & { runId: string };
export type KqCampaign = { version: 1; id: string; leaderRunId: string; members: KqCampaignMember[] };

/** All available assigned zones join together; the paid plan stays intact. */
export function getKqCampaignParticipants(state: KqWarehouseState, revision: number, condition?: KqWarehouseCondition, reservedZoneId?: string | null, preparationVersion?: 1 | 2): KqCampaignParticipant[] {
  if (reservedZoneId != null && !state.zones.some(zone => zone.id === reservedZoneId)) throw new Error("La réservation de production ne correspond plus au plan. Actualise la préparation.");
  return state.zones.filter(zone => isKqWarehouseZoneOperational(zone) && zone.buddieCode && zone.id !== reservedZoneId)
    .sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
    .map(zone => ({ zoneId: zone.id, buddieCode: zone.buddieCode!,
      warehouse: { ...getKqWarehouseRunSnapshot(state, revision, zone.id, 2, 2, 2, condition, preparationVersion),
        ...(reservedZoneId !== undefined ? { productionReservedZoneId: reservedZoneId } : {}), },
      cultivationProfile: getKqBuddieCultivationProfile(zone.buddieCode!),
    }));
}

export function getKqCampaignTotals(members: readonly KqCampaignParticipant[]) {
  return members.reduce((total, member) => ({
    areaM2: total.areaM2 + member.warehouse.activeAreaM2,
    energyCostCents: total.energyCostCents + member.warehouse.energyCostCents,
    consumablesCostCents: total.consumablesCostCents + member.warehouse.consumablesCostCents,
    estimatedHarvestGrams: Math.round((total.estimatedHarvestGrams
      + member.warehouse.estimatedHarvestGrams * member.cultivationProfile.yieldFactor) * 10) / 10,
  }), { areaM2: 0, energyCostCents: 0, consumablesCostCents: 0, estimatedHarvestGrams: 0 });
}

/** Display-only aggregate. Every member keeps its own authoritative V2 snapshot. */
export function getKqCampaignWarehouse(members: readonly KqCampaignParticipant[]): KqWarehouseRunSnapshot | null {
  if (!members.length) return null;
  const included = new Set(members.map(member => member.zoneId));
  const first = members[0].warehouse;
  const source = first.sourceState;
  if (source.stationPlacements?.length || source.airPlacements?.length) {
    // Excluded zones still compete for shared equipment on the paid floor.
    const warehouse: KqWarehouseRunSnapshot = { ...first, version: 1, zoneId: undefined };
    delete warehouse.zoneId;
    const total = members.reduce((sum, { warehouse: own }) => ({
      activeAreaM2: sum.activeAreaM2 + own.activeAreaM2,
      estimatedHarvestGrams: sum.estimatedHarvestGrams + own.estimatedHarvestGrams,
      powerWatts: sum.powerWatts + own.powerWatts,
      energyKwh: sum.energyKwh + own.energyKwh,
      energyCostCents: sum.energyCostCents + own.energyCostCents,
      consumablesCostCents: sum.consumablesCostCents + own.consumablesCostCents,
      operatingCostCents: sum.operatingCostCents + own.operatingCostCents,
      qualityPoints: sum.qualityPoints + (own.qualityBonus ?? 0) * own.activeAreaM2,
      freshHarvestGrams: sum.freshHarvestGrams + own.estimatedHarvestGrams / (own.yieldFactor ?? 1),
    }), { activeAreaM2: 0, estimatedHarvestGrams: 0, powerWatts: 0, energyKwh: 0, energyCostCents: 0,
      consumablesCostCents: 0, operatingCostCents: 0, qualityPoints: 0, freshHarvestGrams: 0 });
    const rounded = (value: number) => Math.round(value * 1000) / 1000;
    const estimatedHarvestGrams = rounded(total.estimatedHarvestGrams);
    return {
      ...warehouse,
      zones: source.zones.map(zone => ({ ...zone, active: included.has(zone.id) })),
      activeAreaM2: total.activeAreaM2, estimatedHarvestGrams,
      powerWatts: rounded(total.powerWatts), energyKwh: rounded(total.energyKwh),
      energyCostCents: total.energyCostCents, consumablesCostCents: total.consumablesCostCents,
      operatingCostCents: total.operatingCostCents,
      qualityBonus: Math.floor(total.qualityPoints / total.activeAreaM2),
      ...(warehouse.wearVersion ? { yieldFactor: total.freshHarvestGrams ? estimatedHarvestGrams / total.freshHarvestGrams : 1 } : {}),
    };
  }
  return getKqWarehouseRunSnapshot({ ...first.sourceState,
    zones: first.sourceState.zones.map(zone => ({ ...zone, active: included.has(zone.id) })),
  }, first.revision, undefined, first.balanceVersion ?? 1, first.climateBillingVersion ?? 1, first.postHarvestBalanceVersion ?? 1, first.cultureEquipment, first.preparationVersion);
}

/** Project one shared decision journal without replaying dice, cards or care.
 * The zone's identity, equipment and genetic potential remain frozen. */
export function getKqCampaignMemberState(state: KqGameState, member: KqCampaignMember): KqGameState {
  const buddie = KQ_BUDDIES.find(item => item.code === member.buddieCode);
  if (!buddie) throw new Error("Buddie de campagne inconnu.");
  const dead = isKqCultureDead(state);
  const own: KqGameState = {
    ...state,
    varietyCode: member.buddieCode, varietyName: buddie.name,
    warehouse: member.warehouse, cultivationProfile: member.cultivationProfile,
    energy: quoteKqWarehouseEnergy(member.warehouse),
    quality: dead ? state.quality : state.quality - (state.warehouse?.qualityBonus ?? 0) + (member.warehouse.qualityBonus ?? 0),
  };
  if (state.phase === "complete" && !dead) {
    const beforeHarvest = { ...own, phase: "resolved" as const,
      quality: own.quality - (state.equipmentQualityBonus ?? 0) };
    delete beforeHarvest.harvestGrams;
    delete beforeHarvest.equipmentQualityBonus;
    const projection = getKqRunProjection(beforeHarvest);
    own.quality = projection.projectedQuality;
    own.equipmentQualityBonus = projection.equipmentQualityBonus;
    own.harvestGrams = projection.harvestGrams;
  }
  return own;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

/** Validate the immutable manifest, including its agreement with the saved floor plan. */
export function isKqCampaign(value: unknown): value is KqCampaign {
  if (!record(value) || value.version !== 1 || typeof value.id !== "string" || !uuid.test(value.id)
    || typeof value.leaderRunId !== "string" || !uuid.test(value.leaderRunId)
    || !Array.isArray(value.members) || !value.members.length || value.members.length > 52) return false;
  const runs = new Set<string>(), zones = new Set<string>(), buddies = new Set<string>();
  let source: string | undefined, revision: number | undefined, balanceVersion: number | undefined,
    climateBillingVersion: number | undefined, postHarvestBalanceVersion: number | undefined, condition: string | undefined;
  let reservedZoneId: string | null | undefined;
  for (const member of value.members) {
    if (!record(member) || typeof member.runId !== "string" || !uuid.test(member.runId)
      || typeof member.zoneId !== "string" || typeof member.buddieCode !== "string"
      || !isKqWarehouseRunSnapshot(member.warehouse) || member.warehouse.version !== 2
      || member.warehouse.zoneId !== member.zoneId || member.warehouse.zones[0]?.buddieCode !== member.buddieCode
      || !isKqBuddieCultivationProfile(member.cultivationProfile)
      || member.cultivationProfile.buddieCode !== member.buddieCode
      || runs.has(member.runId) || zones.has(member.zoneId) || buddies.has(member.buddieCode)) return false;
    const ownSource = JSON.stringify(member.warehouse.sourceState);
    const ownBalance = member.warehouse.balanceVersion ?? 1;
    const ownClimateBilling = member.warehouse.climateBillingVersion ?? 1;
    const ownPostHarvestBalance = member.warehouse.postHarvestBalanceVersion ?? 1;
    const ownCondition = JSON.stringify(member.warehouse.cultureEquipment ?? null);
    const ownReservation = member.warehouse.productionReservedZoneId ?? null;
    if (source !== undefined && (source !== ownSource || revision !== member.warehouse.revision || balanceVersion !== ownBalance
      || climateBillingVersion !== ownClimateBilling || postHarvestBalanceVersion !== ownPostHarvestBalance || condition !== ownCondition
      || reservedZoneId !== ownReservation)) return false;
    source = ownSource; revision = member.warehouse.revision; balanceVersion = ownBalance;
    climateBillingVersion = ownClimateBilling; postHarvestBalanceVersion = ownPostHarvestBalance;
    condition = ownCondition;
    reservedZoneId = ownReservation;
    runs.add(member.runId); zones.add(member.zoneId); buddies.add(member.buddieCode);
  }
  const members = value.members as KqCampaignMember[];
  const expected = members[0].warehouse.sourceState.zones.filter(zone => zone.active && zone.buddieCode && zone.id !== reservedZoneId);
  return runs.has(value.leaderRunId) && members[0].runId === value.leaderRunId
    && expected.length === members.length && expected.every(zone => zones.has(zone.id))
    && members.every((member, index) => index === 0 || members[index - 1].zoneId < member.zoneId);
}
