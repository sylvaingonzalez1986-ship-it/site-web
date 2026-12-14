import type { KqRoomEquipment } from "./kq-warehouse-room-equipment";
import { KQ_WAREHOUSE_CATALOG } from "./kanab-quest-warehouse-catalog";
import { getKqWarehouseOption } from "./kanab-quest-warehouse-options";
import { withKqWarehouseAirService } from "./kanab-quest-warehouse-air";
import { withKqWarehouseStationService } from "./kanab-quest-warehouse-stations";
import { getKqWarehouseLightingCount } from "./kanab-quest-warehouse-fixtures";
import { getKqWarehouseZoneQuote, type KqWarehouseState, type KqWarehouseZone } from "./kanab-quest-warehouse";

export type KqWarehouseAsset = {
  id: string;
  kind: "device" | "option";
  code: string;
  quantity: number;
  /** Actual funded equipment cost, excluding installation and conversion credit. Null means unknown history. */
  purchaseUnitCents: number | null;
  wearPercent: number;
  zoneId: string | null;
  sourceAssetKey?: string;
  lightMeter?: 1;
  pumpMeter?: 1;
};
export type KqWarehouseCondition = { version: 1; assets: KqWarehouseAsset[] };
export type KqWarehouseRemovalQuote = {
  zoneId: string; revision: number; resaleCents: number; unknownPurchaseCount: number;
  lines: Array<{ code: string; name: string; quantity: number; wearPercent: number; broken?: boolean; purchaseCents: number | null; resaleCents: number | null }>;
};

const equipmentKey = (item: Pick<KqWarehouseAsset, "kind" | "code">) => `${item.kind}:${item.code}`;
const natural = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const device = (code: string) => KQ_WAREHOUSE_CATALOG.find(item => item.code === code && (item.kind === "lighting" || item.kind === "air"));

export function isKqWarehouseCondition(value: unknown): value is KqWarehouseCondition {
  if (!record(value) || value.version !== 1 || !Array.isArray(value.assets) || value.assets.length > 20000) return false;
  const ids = new Set<string>();
  for (const item of value.assets) {
    if (!record(item) || typeof item.id !== "string" || !item.id || item.id.length > 200 || ids.has(item.id)
      || typeof item.code !== "string" || (item.kind === "device" ? !device(item.code) : item.kind !== "option" || !getKqWarehouseOption(item.code))
      || !natural(item.quantity) || item.quantity < 1 || item.quantity > 100000
      || (item.purchaseUnitCents !== null && (!natural(item.purchaseUnitCents) || item.purchaseUnitCents > 2147483647))
      || !natural(item.wearPercent) || item.wearPercent > 100
      || (item.zoneId !== null && (typeof item.zoneId !== "string" || !item.zoneId || item.zoneId.length > 80))
      || (item.lightMeter !== undefined && (item.lightMeter !== 1 || item.kind !== "device"
        || device(item.code)?.kind !== "lighting" || item.quantity !== 1))
      || (item.pumpMeter !== undefined && (item.pumpMeter !== 1 || item.kind !== "option"
        || item.code !== "SIM-WATER-03" || item.quantity !== 1 || item.zoneId !== null))
      || (item.sourceAssetKey !== undefined && (typeof item.sourceAssetKey !== "string" || !item.sourceAssetKey || item.sourceAssetKey.length > 200))) return false;
    ids.add(item.id);
  }
  return true;
}

export function getKqWarehouseZoneCondition(zoneId: string, assets: readonly KqWarehouseAsset[]) {
  const selected = assets.filter(asset => asset.zoneId === zoneId);
  const quantity = selected.reduce((sum, asset) => sum + asset.quantity, 0);
  if (!quantity) return { wearPercent: null, yieldPercent: null };
  const wearPercent = selected.reduce((sum, asset) => sum + asset.quantity * asset.wearPercent, 0) / quantity;
  return { wearPercent, yieldPercent: 100 - wearPercent / 2 };
}

/** Deterministic identity for each rendered position. A legacy pooled unit
 * still occupies a place, but never becomes repairable by inference. */
export function getKqWarehouseMeteredLightingSlots(zone: KqWarehouseZone, savedState: KqWarehouseState, condition?: KqWarehouseCondition) {
  const saved = savedState.zones.find(item => item.id === zone.id);
  if (!saved || saved.lightingCode !== zone.lightingCode || saved.width !== zone.width || saved.height !== zone.height) return [];
  const count = getKqWarehouseLightingCount(saved.width, saved.height, saved.lightingCode);
  const items = (condition?.assets ?? []).filter(asset => asset.kind === "device" && asset.zoneId === zone.id && asset.code === saved.lightingCode)
    .sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  if (items.reduce((sum,item) => sum + item.quantity,0) !== count) return [];
  return items.flatMap(item => Array.from({ length:item.quantity }, () => item.lightMeter === 1 ? item.id : null));
}

/** Reserve asset rows keep price and wear; the plan attaches at most one
 * funded unit per fixture, without resetting or moving the asset to a crop. */
export function bindKqRoomEquipmentAssets<T extends KqRoomEquipment>(placements: readonly T[], condition: KqWarehouseCondition, kind: KqWarehouseAsset["kind"] = "option") {
  const available = new Map(condition.assets.filter(a => a.kind === kind && a.zoneId === null).map(a => [a.id, { ...a }]));
  const bound = new Map<string, string>();
  const assign = (item: KqRoomEquipment, id: string | undefined) => {
    const asset = id && available.get(id);
    if (!asset || asset.code !== item.code || asset.quantity < 1) throw new Error("Cet exemplaire n’est plus disponible. Actualise le plan.");
    asset.quantity--;
    bound.set(item.id, asset.id);
  };
  // Do not let new unbound fixtures consume a previously reserved exemplar.
  for (const item of placements) if (item.assetId !== undefined) assign(item, item.assetId);
  for (const item of placements) if (!bound.has(item.id)) {
    const availableId = [...available.values()].find(a => a.code === item.code && a.quantity > 0)?.id;
    assign(item, availableId);
  }
  return placements.map(item => ({ ...item, assetId: bound.get(item.id)! }));
}

/**
 * A room placement is one physical unit, even if an old invoice stored
 * several identical units in the same asset row. Keep the original id for
 * the first existing placement and split only the rest, preserving all
 * acquisition and wear metadata and the total stock.
 */
export function isolateKqRoomEquipmentAssets<T extends KqRoomEquipment>(placements: readonly T[], condition: KqWarehouseCondition,
  newId: () => string = () => crypto.randomUUID(), kind: KqWarehouseAsset["kind"] = "option") {
  const resolved = bindKqRoomEquipmentAssets(placements, condition, kind);
  const completed = new Map<string, string>();
  const uses = new Map<string, KqRoomEquipment[]>();
  for (const item of resolved) {
    const group = uses.get(item.assetId) ?? [];
    group.push(item);
    uses.set(item.assetId, group);
  }
  const ids = new Set(condition.assets.map(asset => asset.id));
  const splitId = () => {
    const id = newId();
    if (!id || ids.has(id)) throw new Error("Impossible d’individualiser cet exemplaire.");
    ids.add(id);
    return id;
  };
  const assets = condition.assets.flatMap(asset => {
    const group = uses.get(asset.id);
    if (!group?.length) return [asset];
    if (asset.quantity < group.length) throw new Error("La réserve de cet appareil a changé.");
    // The ordering is stable under relocation and does not depend on x/y.
    const sorted = [...group].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const units = sorted.map((item, index) => {
      const id = index === 0 ? asset.id : splitId();
      completed.set(item.id, id);
      return asset.quantity === 1 ? asset : { ...asset, id, quantity: 1 };
    });
    if (asset.quantity > group.length) units.push({ ...asset, id: splitId(), quantity: asset.quantity - group.length });
    return units;
  });
  return { placements: resolved.map(item => ({ ...item, assetId: completed.get(item.id)! })), condition: { ...condition, assets } };
}

/** The resale value follows the remaining condition of the funded purchase. */
export function getKqWarehouseAssetResaleCents(asset: KqWarehouseAsset): number | null {
  return asset.purchaseUnitCents === null ? null : Math.floor(asset.purchaseUnitCents * asset.quantity * (100 - asset.wearPercent) / 100);
}

function inventory(state: KqWarehouseState) {
  return [
    ...state.equipment.filter(item => device(item.code)).map(item => ({ ...item, kind: "device" as const })),
    ...(state.optionInventory ?? []).map(item => ({ ...item, kind: "option" as const })),
  ];
}
function demands(state: KqWarehouseState) {
  return state.zones.flatMap(zone => {
    const quote = getKqWarehouseZoneQuote(zone);
    // Explicit fans belong to the warehouse pool and survive a zone resale.
    const localDevices = state.airPlacements ? quote.devices.filter(line => line.device.kind !== "air") : quote.devices;
    return [...localDevices.map(item => ({ code: item.code, quantity: item.quantity, kind: "device" as const })),
      ...quote.options.map(item => ({ code: item.code, quantity: item.quantity, kind: "option" as const }))]
      .map(item => ({ ...item, zoneId: zone.id }));
  });
}

/** Validate both the owned totals and the physical allocation, including paused zones. */
export function assertKqWarehouseCondition(state: KqWarehouseState, condition: KqWarehouseCondition) {
  if (!isKqWarehouseCondition(condition)) throw new Error("L’état du matériel est incomplet. Actualise l’entrepôt.");
  const expected = new Map(inventory(state).map(item => [equipmentKey(item), item.quantity]));
  const assigned = new Map(demands(state).map(item => [`${item.zoneId}:${equipmentKey(item)}`, item.quantity]));
  for (const asset of condition.assets) {
    const key = equipmentKey(asset);
    expected.set(key, (expected.get(key) ?? 0) - asset.quantity);
    if (asset.zoneId !== null) {
      const zoneKey = `${asset.zoneId}:${key}`;
      assigned.set(zoneKey, (assigned.get(zoneKey) ?? 0) - asset.quantity);
    }
  }
  if ([...expected.values(), ...assigned.values()].some(quantity => quantity !== 0)) throw new Error("L’affectation du matériel a changé. Actualise l’entrepôt.");
}

/** Keep existing assignments first, then reuse reserve. Splitting never resets condition or price. */
function allocate(state: KqWarehouseState, assets: KqWarehouseAsset[], newId: () => string): KqWarehouseCondition {
  const remaining = new Map(demands(state).map(item => [`${item.zoneId}:${equipmentKey(item)}`, { ...item }]));
  const allocated: KqWarehouseAsset[] = [], reserve: KqWarehouseAsset[] = [];
  for (const asset of assets) {
    const requirement = asset.zoneId === null ? undefined : remaining.get(`${asset.zoneId}:${equipmentKey(asset)}`);
    const kept = Math.min(asset.quantity, requirement?.quantity ?? 0);
    if (kept && requirement) { allocated.push({ ...asset, quantity: kept }); requirement.quantity -= kept; }
    if (asset.quantity > kept) reserve.push({ ...asset, id: kept ? newId() : asset.id, quantity: asset.quantity - kept, zoneId: null });
  }
  for (const requirement of remaining.values()) {
    for (const asset of reserve) {
      if (!requirement.quantity) break;
      if (equipmentKey(asset) !== equipmentKey(requirement) || asset.quantity === 0) continue;
      const quantity = Math.min(requirement.quantity, asset.quantity);
      allocated.push({ ...asset, id: quantity === asset.quantity ? asset.id : newId(), zoneId: requirement.zoneId, quantity });
      asset.quantity -= quantity; requirement.quantity -= quantity;
    }
    if (requirement.quantity) throw new Error("Le matériel de cette zone doit être acheté avant son installation.");
  }
  const result: KqWarehouseCondition = { version: 1, assets: [...allocated, ...reserve.filter(asset => asset.quantity > 0)] };
  assertKqWarehouseCondition(state, result);
  return result;
}

/** Existing acquisition history is unknown; a newly granted starter is explicitly free. */
export function initializeKqWarehouseCondition(state: KqWarehouseState, freeStarter = false, newId: () => string = () => crypto.randomUUID()): KqWarehouseCondition {
  return allocate(state, inventory(state).map(item => ({ ...item, id: newId(), purchaseUnitCents: freeStarter ? 0 : null, wearPercent: 0, zoneId: null })), newId);
}

export function reconcileKqWarehouseCondition(previous: KqWarehouseState, next: KqWarehouseState, condition: KqWarehouseCondition,
  purchase: { requestKey: string; fundedFraction: number; fundedCents?: number; investmentCents?: number; individualLighting?: boolean; individualIrrigation?: boolean }, newId: () => string = () => crypto.randomUUID()): KqWarehouseCondition {
  assertKqWarehouseCondition(previous, condition);
  if (!Number.isFinite(purchase.fundedFraction) || purchase.fundedFraction < 0 || purchase.fundedFraction > 1) throw new Error("Financement du matériel invalide.");
  const exactFunding = purchase.fundedCents !== undefined || purchase.investmentCents !== undefined;
  if (exactFunding && (!natural(purchase.fundedCents) || !natural(purchase.investmentCents) || purchase.fundedCents > purchase.investmentCents)) throw new Error("Financement du matériel invalide.");
  // Integer arithmetic matches PostgreSQL's exact numeric calculation, including a partial conversion credit.
  const fundedUnitPrice = (price: number) => exactFunding
    ? purchase.investmentCents === 0 ? 0 : Number(BigInt(price) * BigInt(purchase.fundedCents!) / BigInt(purchase.investmentCents!))
    : Math.floor(price * purchase.fundedFraction);
  const before = new Map(inventory(previous).map(item => [equipmentKey(item), item.quantity]));
  const nextAssets = condition.assets.map(asset => ({ ...asset }));
  for (const item of inventory(next)) {
    const quantity = item.quantity - (before.get(equipmentKey(item)) ?? 0);
    if (quantity < 0) throw new Error("Une revente doit être confirmée séparément.");
    if (quantity) {
      const price = item.kind === "device" ? device(item.code)!.priceCents : getKqWarehouseOption(item.code)!.unitPriceCents;
      const lamp = purchase.individualLighting && item.kind === "device" && device(item.code)?.kind === "lighting";
      const pump = purchase.individualIrrigation && item.kind === "option" && item.code === "SIM-WATER-03";
      const individual = lamp || pump;
      // Only a new paid/free acquisition gets new identities. Never split the frozen
      // manifest of an existing culture or fabricate the history of an old batch.
      const unit = { ...item, purchaseUnitCents: fundedUnitPrice(price), wearPercent: 0, zoneId: null, sourceAssetKey: `warehouse:${purchase.requestKey}` };
      if (individual && nextAssets.length + quantity > 20_000) throw new Error("Trop d’appareils dans l’inventaire.");
      for (let i = 0; i < (individual ? quantity : 1); i++) {
        nextAssets.push({ ...unit, id: newId(), quantity: individual ? 1 : quantity, ...(lamp ? { lightMeter: 1 as const } : {}), ...(pump ? { pumpMeter: 1 as const } : {}) });
      }
    }
  }
  return allocate(next, nextAssets, newId);
}

export type KqLightResaleQuote = Record<string,{resaleCents:number|null;wearPercent:number;broken:boolean}>;

export function getKqWarehouseRemovalQuote(state: KqWarehouseState, condition: KqWarehouseCondition, zoneId: string, revision: number,
  light?: KqLightResaleQuote): KqWarehouseRemovalQuote {
  assertKqWarehouseCondition(state, condition);
  if (!state.zones.some(zone => zone.id === zoneId)) throw new Error("Cette zone de culture n’existe plus.");
  const assets = condition.assets.filter(asset => asset.zoneId === zoneId);
  const lines = assets.map(asset => {
    const priced = asset.lightMeter === 1 && light && Object.hasOwn(light,asset.id) ? light[asset.id] : undefined;
    return { code: asset.code, name: asset.kind === "device" ? device(asset.code)!.name : getKqWarehouseOption(asset.code)!.name,
      quantity: asset.quantity, wearPercent: priced?.wearPercent ?? asset.wearPercent,
      ...(priced?.broken ? {broken:true} : {}),
      purchaseCents: asset.purchaseUnitCents === null ? null : asset.purchaseUnitCents * asset.quantity,
      resaleCents: priced ? priced.resaleCents : getKqWarehouseAssetResaleCents(asset) };
  });
  return { zoneId, revision, resaleCents: lines.reduce((sum,line)=>sum+(line.resaleCents ?? 0),0),
    unknownPurchaseCount: assets.filter(asset => asset.purchaseUnitCents === null).reduce((sum, asset) => sum + asset.quantity, 0),lines };
}

export function removeKqWarehouseZone(state: KqWarehouseState, condition: KqWarehouseCondition, zoneId: string, resell: boolean) {
  assertKqWarehouseCondition(state, condition);
  if (!state.zones.some(zone => zone.id === zoneId)) throw new Error("Cette zone de culture n’existe plus.");
  const sold = condition.assets.filter(asset => asset.zoneId === zoneId && resell && asset.purchaseUnitCents !== null);
  const soldIds = new Set(sold.map(asset => asset.id));
  const remaining: KqWarehouseCondition = { version: 1, assets: condition.assets.filter(asset => !soldIds.has(asset.id))
    .map(asset => asset.zoneId === zoneId ? { ...asset, zoneId: null } : { ...asset }) };
  const reduce = (kind: KqWarehouseAsset["kind"], items: KqWarehouseState["equipment"]) => items.map(item => ({ ...item,
    quantity: item.quantity - sold.filter(asset => asset.kind === kind && asset.code === item.code).reduce((sum, asset) => sum + asset.quantity, 0) })).filter(item => item.quantity > 0);
  const next: KqWarehouseState = { ...state, zones: state.zones.filter(zone => zone.id !== zoneId), equipment: reduce("device", state.equipment),
    ...(state.optionInventory === undefined ? {} : { optionInventory: reduce("option", state.optionInventory) }),
    ...(state.stationPlacements === undefined ? {} : {
      stationPlacements: state.stationPlacements.map(station => station.code === "SIM-WATER-03" && station.zoneIds?.includes(zoneId)
        ? { ...station, zoneIds: station.zoneIds.filter(id => id !== zoneId) } : station),
    }) };
  assertKqWarehouseCondition(next, remaining);
  return { state: withKqWarehouseStationService(withKqWarehouseAirService(next)), condition: remaining, sold };
}


// Binding is derived from the previously saved plan, never the incoming draft.
export function isolateKqVentilationAssets(placements: readonly import("./kanab-quest-warehouse-air").KqWarehouseAirPlacement[],
  saved: readonly import("./kanab-quest-warehouse-air").KqWarehouseAirPlacement[], condition: KqWarehouseCondition,
  newId: () => string = () => crypto.randomUUID()) {
  const clean = placements.map(item => {
    const old = saved.find(match => match.id === item.id && match.code === item.code);
    return { ...item, assetId: old?.assetId };
  });
  return isolateKqRoomEquipmentAssets(clean,condition,newId,"device");
}

/** A placement is not a purchase. Keep the saved link on moves and use only
 * owned, individually acquired units on new installations. Unknown legacy
 * placements keep their own old reading; they never inherit a funded unit. */
export function bindKqIrrigationAssets(
  placements: NonNullable<KqWarehouseState["stationPlacements"]>,
  saved: readonly NonNullable<KqWarehouseState["stationPlacements"]>[number][],
  condition: KqWarehouseCondition,
): NonNullable<KqWarehouseState["stationPlacements"]> {
  const prior = new Map(saved.filter(item => item.code === "SIM-WATER-03").map(item => [item.id,item]));
  const available = new Set(condition.assets.filter(item => item.pumpMeter === 1 && item.kind === "option"
    && item.code === "SIM-WATER-03" && item.zoneId === null && item.quantity === 1).map(item => item.id).sort());
  const resolved = new Map<string,string>();
  for (const item of placements) {
    if (item.code !== "SIM-WATER-03") continue;
    const assetId = prior.get(item.id)?.assetId;
    if (assetId === undefined) continue;
    if (!available.delete(assetId)) throw new Error("Cet exemplaire de centrale n’est plus disponible. Actualise le plan.");
    resolved.set(item.id,assetId);
  }
  for (const item of [...placements].sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    if (item.code !== "SIM-WATER-03" || prior.has(item.id)) continue;
    const assetId = available.values().next().value;
    if (assetId === undefined) continue;
    resolved.set(item.id,assetId);
    available.delete(assetId);
  }
  return placements.map(({ id, code, x, y, zoneIds }) => {
    const item = { id, code, x, y, ...(zoneIds === undefined ? {} : { zoneIds }) };
    const assetId = resolved.get(item.id);
    return assetId === undefined ? item : { ...item, assetId };
  });
}
