import { doesKqWarehouseAirCrossWall, isKqWarehousePartitionCell } from "./kanab-quest-warehouse-air";
import { getKqWarehouseOption, isKqWarehouseZoneDevice } from "./kanab-quest-warehouse-options";
import type { KqWarehouseDimensions, KqWarehouseState } from "./kanab-quest-warehouse";

type Cell = { x: number; y: number };
export type KqRoomEquipment = Cell & { id: string; code: string; assetId?: string };
type Floor = Pick<KqWarehouseState, "zones" | "postHarvestLayout" | "serviceZones" | "partitions" | "airPlacements" | "stationPlacements" | "handlingPlacements">;
type Family = "climate" | "control";
const key = (p: Cell) => `${p.x},${p.y}`;
const distance = (a: Cell, b: Cell) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const inArea = (p: Cell, a: Cell & { width: number; height: number }) =>
  p.x >= a.x && p.x < a.x + a.width && p.y >= a.y && p.y < a.y + a.height;
const inside = (p: Cell, d: KqWarehouseDimensions) => Number.isInteger(p.x) && Number.isInteger(p.y)
  && p.x >= 0 && p.y >= 0 && p.x < d.columns && p.y < d.rows;

export function getKqRoomEquipmentOffer(code: string) {
  const option = getKqWarehouseOption(code);
  if (!option || !isKqWarehouseZoneDevice(option) || (option.family !== "climate" && option.family !== "control")) return;
  const family: Family = option.family;
  return { ...option, family, radiusM: Math.ceil(Math.sqrt(option.capacityM2 / Math.PI)) };
}

export function validateKqRoomEquipment(floor: Floor, dimensions: KqWarehouseDimensions, equipment: KqRoomEquipment[], occupied: Cell[] = []) {
  const objects = [...(floor.airPlacements ?? []), ...(floor.stationPlacements ?? [])];
  const ids = new Set([...floor.zones, ...(floor.serviceZones ?? []), ...(floor.partitions ?? []), ...objects].map(item => item.id));
  const taken = new Set([...occupied, ...(floor.airPlacements ?? []).filter(a => !a.mount), ...(floor.stationPlacements ?? []), ...(floor.handlingPlacements ?? [])].map(key));
  const areas = [...floor.zones, ...(floor.postHarvestLayout === 1 ? [] : floor.serviceZones ?? [])];
  for (const item of equipment) {
    if (!item || typeof item.id !== "string" || !item.id.trim() || item.id.length > 80 || ids.has(item.id)
      || (item.assetId !== undefined && (typeof item.assetId !== "string" || !item.assetId.trim() || item.assetId.length > 200))
      || typeof item.code !== "string" || !getKqRoomEquipmentOffer(item.code)) return "Appareil ou identifiant invalide.";
    if (!inside(item, dimensions) || areas.some(area => inArea(item, area)) || taken.has(key(item))
      || floor.partitions?.some(wall => isKqWarehousePartitionCell(item, wall))) return "Choisis une case libre, hors des zones de culture.";
    ids.add(item.id); taken.add(key(item));
  }
  return null;
}

export function projectKqRoomEquipment(floor: Floor, dimensions: KqWarehouseDimensions, equipment: KqRoomEquipment[]) {
  const walls = floor.partitions ?? [];
  const zones = new Map(floor.zones.map(zone => {
    const legacy = new Set((zone.optionCodes ?? []).map(code => getKqWarehouseOption(code)?.family));
    return [zone.id, { areaM2: zone.width * zone.height, legacy, climate: 0, control: 0, yieldCellPoints: 0, qualityCellPoints: 0, cycleCostCents: 0 }];
  }));
  const cells = floor.zones.flatMap(zone => Array.from({ length: zone.width * zone.height }, (_, n) =>
    ({ x: zone.x + n % zone.width, y: zone.y + Math.floor(n / zone.width), zoneId: zone.id })));
  const assigned: Record<Family, Set<string>> = { climate: new Set(), control: new Set() };
  const sorted = equipment.flatMap(item => {
    const offer = getKqRoomEquipmentOffer(item.code);
    return offer && inside(item, dimensions) ? [{ item, offer }] : [];
  }).sort((a, b) => b.offer.capacityM2 - a.offer.capacityM2 || a.item.y - b.item.y || a.item.x - b.item.x
    || (a.item.id < b.item.id ? -1 : a.item.id === b.item.id ? 0 : 1));
  const devices = sorted.map(({ item, offer }) => {
    const reaches = (point: Cell) => !walls.some(wall => isKqWarehousePartitionCell(point, wall))
      && distance(item, point) <= offer.radiusM ** 2 && !walls.some(wall => doesKqWarehouseAirCrossWall(item, point, wall));
    const radius = offer.radiusM;
    const footprint: Cell[] = [];
    for (let y = Math.max(0, item.y - radius); y <= Math.min(dimensions.rows - 1, item.y + radius); y++)
      for (let x = Math.max(0, item.x - radius); x <= Math.min(dimensions.columns - 1, item.x + radius); x++)
        if (reaches({ x, y })) footprint.push({ x, y });
    const covered = cells.filter(cell => !assigned[offer.family].has(key(cell))
      && !zones.get(cell.zoneId)!.legacy.has(offer.family) && reaches(cell))
      .sort((a, b) => distance(item, a) - distance(item, b) || a.y - b.y || a.x - b.x)
      .slice(0, offer.capacityM2);
    for (const cell of covered) {
      assigned[offer.family].add(key(cell));
      const zone = zones.get(cell.zoneId)!;
      zone[offer.family]++;
      zone.yieldCellPoints += offer.yieldBonusPercent;
      zone.qualityCellPoints += offer.qualityBonus;
      zone.cycleCostCents += offer.consumablesCentsPerM2;
    }
    return { ...item, family: offer.family, radiusM: radius, capacityM2: offer.capacityM2, footprint, covered };
  });
  const service = Object.fromEntries([...zones].map(([id, z]) => [id, {
    areaM2: z.areaM2, climateM2: z.climate, controlM2: z.control,
    yieldCellPoints: z.yieldCellPoints, qualityCellPoints: z.qualityCellPoints, cycleCostCents: z.cycleCostCents,
  }]));
  return { devices, service, zones: Object.fromEntries([...zones].map(([id, zone]) => [id, {
    areaM2: zone.areaM2, climateM2: zone.climate, controlM2: zone.control,
    yieldBonusPercent: zone.yieldCellPoints / zone.areaM2, qualityPoints: zone.qualityCellPoints / zone.areaM2, cycleCostCents: zone.cycleCostCents,
  }])) };
}

export type KqRoomEquipmentService = ReturnType<typeof projectKqRoomEquipment>["service"];
export function withKqRoomEquipmentService<T extends Floor & { roomEquipment?: KqRoomEquipment[] }>(floor: T, dimensions: KqWarehouseDimensions) {
  return floor.roomEquipment === undefined ? floor : { ...floor, roomEquipmentService: projectKqRoomEquipment(floor, dimensions, floor.roomEquipment).service };
}
