import { getKqWarehouseDevice } from "./kanab-quest-warehouse-catalog";
import { doKqWarehouseZonesOverlap, getKqPostHarvestDimensions, type KqWarehouseDimensions, validateKqWarehouseState, getKqWarehouseServiceZoneQuote, getKqWarehouseSummary, type KqWarehouseServiceZone, type KqWarehouseState } from "./kanab-quest-warehouse";

export type KqPostHarvestRoomKind = KqWarehouseServiceZone["kind"];
export type KqPostHarvestRoomView = {
  kind: KqPostHarvestRoomKind;
  capacityGrams: number | null;
  legacy: boolean;
  zones: Array<KqWarehouseServiceZone & { capacityGrams: number }>;
  climateCode: string | null;
  floor?: KqWarehouseDimensions;
};

/** Read model only: no starter purchase, transfer, lot aging or state changes. */
export function getKqPostHarvestRoomView(state: KqWarehouseState | null, kind: KqPostHarvestRoomKind): KqPostHarvestRoomView {
  const zones = (state?.serviceZones ?? []).filter(zone => zone.kind === kind).map(zone => ({
    ...zone, capacityGrams: getKqWarehouseServiceZoneQuote(zone).capacityGrams,
  }));
  const legacy = !!state && state.serviceZones === undefined;
  const summary = legacy ? getKqWarehouseSummary(state) : null;
  const climate = kind === "storage" && zones.length && state?.storageClimateCode ? getKqWarehouseDevice(state.storageClimateCode) : null;
  return { kind, capacityGrams: !state ? null : summary ? kind === "drying" ? summary.dryingCapacityGrams : summary.storageCapacityGrams
    : zones.reduce((sum, zone) => sum + zone.capacityGrams, 0), legacy, zones,
    ...(kind === "drying" && state?.floor && state.postHarvestLayout === 1 ? { floor: getKqPostHarvestDimensions(state, kind) } : {}),
    climateCode: climate?.kind === "climate" && climate.room === "storage" ? climate.code : null };
}

/** A local coordinate frame for each room. Do not write these coordinates to the old plan. */
export function projectKqPostHarvestRoom(view: KqPostHarvestRoomView | null) {
  const zones = view?.zones ?? [];
  if (view?.floor) {
    const { columns, rows } = view.floor;
    return { width: columns + 4, depth: rows + 5, fittings: zones.map(zone => ({ ...zone, x: zone.x + zone.width / 2 - columns / 2, z: zone.y + zone.height / 2 - rows / 2 + .25 })) };
  }
  const left = Math.min(...zones.map(z => z.x));
  const top = Math.min(...zones.map(z => z.y));
  const right = Math.max(...zones.map(z => z.x + z.width));
  const bottom = Math.max(...zones.map(z => z.y + z.height));
  const spanX = zones.length ? right - left : 0;
  const spanY = zones.length ? bottom - top : 0;
  const centreX = zones.length ? (left + right) / 2 : 0;
  const centreY = zones.length ? (top + bottom) / 2 : 0;
  return {
    width: Math.max(11, spanX + 4), depth: Math.max(9, spanY + 5),
    fittings: zones.map(zone => ({ ...zone, x: zone.x + zone.width / 2 - centreX, z: zone.y + zone.height / 2 - centreY + .25 })),
  };
}

/** Find a transitional legal slot without allocating or changing either of the other rooms. */
export function proposeKqPostHarvestPost(state: KqWarehouseState,
  input: Pick<KqWarehouseServiceZone, "id" | "kind" | "name" | "deviceCode" | "width" | "height">,
  validate: (next: KqWarehouseState) => readonly string[] = validateKqWarehouseState): KqWarehouseState | null {
  const { columns, rows } = getKqPostHarvestDimensions(state, input.kind);
  if (!Number.isSafeInteger(input.width) || !Number.isSafeInteger(input.height) || input.width < 1 || input.height < 1
    || input.width > columns || input.height > rows || getKqWarehouseDevice(input.deviceCode)?.kind !== input.kind) return null;
  const all = [...state.zones, ...(state.serviceZones ?? [])];
  const normalised = state.serviceZones !== undefined ? { ...state, postHarvestLayout: 1 as const } : state;
  const occupied = normalised.postHarvestLayout === 1 ? (state.serviceZones ?? []).filter(zone => zone.kind === input.kind) : all;
  if (all.some(zone => zone.id === input.id)) return null;
  for (let y = 0; y <= rows - input.height; y++) for (let x = 0; x <= columns - input.width; x++) {
    const zone = { ...input, x, y };
    if (occupied.some(existing => doKqWarehouseZonesOverlap(zone, existing))) continue;
    const next = { ...normalised, serviceZones: [...(state.serviceZones ?? []), zone] };
    if (!validate(next).length) return next;
  }
  return null;
}
