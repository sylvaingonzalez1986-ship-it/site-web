import { getKqRoomEquipmentOffer, projectKqRoomEquipment } from "./kq-warehouse-room-equipment";
import { getKqWarehouseAirCoverage } from "./kanab-quest-warehouse-air";
import { getKqWarehouseDevice, getKqWarehouseDeviceQualityBonus } from "./kanab-quest-warehouse-catalog";
import { getKqWarehouseOption, getKqWarehouseZoneModuleEffect } from "./kanab-quest-warehouse-options";
import { KQ_WAREHOUSE_STATIONS } from "./kanab-quest-warehouse-stations";
import { getKqWarehouseLightingCount } from "./kanab-quest-warehouse-fixtures";
import { getKqWarehouseMeteredLightingSlots, type KqWarehouseCondition } from "./kanab-quest-warehouse-condition";
import { getKqWarehouseDimensions, KQ_WAREHOUSE_SIMULATION, type KqWarehouseState } from "./kanab-quest-warehouse";
import type { KqWarehouseIrrigationNetwork } from "./kanab-quest-warehouse-care";

export type KqZoneEquipmentStatus = "verified" | "plan" | "unknown" | "broken" | "off";
export type KqZoneCoverageMap = { width:number; height:number; cells:{x:number;y:number}[] };
export type KqZoneEquipmentPlanTarget = "room" | "air" | "lighting" | "station";
export type KqZoneEquipmentEffect = { id: string; name: string; role: string;
  family: "climate" | "control" | "air" | "light" | "water"; status: KqZoneEquipmentStatus; map?: KqZoneCoverageMap;
  planTarget?: KqZoneEquipmentPlanTarget; area?: number; zoneArea?: number; yieldPercent?: number; qualityPoints?: number };
type Options = { condition?: KqWarehouseCondition | null; network?: KqWarehouseIrrigationNetwork;
  metered?: boolean; reports?: Readonly<Record<string, { operational: boolean }>>; powerOutage?: boolean };

export function getKqZoneEquipmentEffects(state: KqWarehouseState, zoneId: string, {
  condition, network, metered = false, reports = {}, powerOutage = false,
}: Options = {}) {
  const effects: KqZoneEquipmentEffect[] = [], readAssets = new Set<string>();
  const zone = state.zones.find(z => z.id === zoneId);
  if (!zone) return { effects, readAssets: [] };
  const zoneArea = zone.width * zone.height;
  const localMap = (cells: readonly {x:number;y:number}[]): KqZoneCoverageMap => ({
    width:zone.width, height:zone.height, cells:cells.map(cell=>({x:cell.x-zone.x,y:cell.y-zone.y})),
  });
  const status = (id?: string): KqZoneEquipmentStatus => !zone.active || powerOutage ? "off"
    : metered && id ? reports[id]?.operational === true ? "verified" : reports[id]?.operational === false ? "broken" : "unknown" : "plan";
  const functioning = <T extends { assetId?: string }>(x: T) =>
    !metered || !x.assetId || reports[x.assetId]?.operational !== false;
  const dimensions = getKqWarehouseDimensions(state);
  const devices = state.roomEquipment ?? [];
  const installed = projectKqRoomEquipment(state, dimensions, devices).devices;
  const operating = devices.every(functioning) ? installed : projectKqRoomEquipment(state, dimensions, devices.filter(functioning)).devices;
  for (const item of installed) {
    const offer = getKqRoomEquipmentOffer(item.code);
    if (!offer) continue;
    if (item.assetId && metered && item.footprint.some(cell => cell.x >= zone.x && cell.x < zone.x + zone.width
      && cell.y >= zone.y && cell.y < zone.y + zone.height)) readAssets.add(item.assetId);
    const deviceStatus = status(item.assetId);
    const allocation = deviceStatus === "broken" ? item : operating.find(device => device.id === item.id);
    const cells = allocation?.covered.filter(cell => cell.zoneId === zoneId) ?? [];
    const area = cells.length;
    if (!area) continue;
    effects.push({ id:item.id, name:offer.name, role:offer.family === "climate" ? "Climat" : "Pilotage",
      family:offer.family, planTarget:"room", status:deviceStatus, area, zoneArea, map:localMap(cells),
      yieldPercent:offer.yieldBonusPercent * area / zoneArea, qualityPoints:offer.qualityBonus * area / zoneArea });
  }
  for (const code of zone.optionCodes ?? []) {
    const option = getKqWarehouseOption(code);
    if (option?.family !== "climate" && option?.family !== "control") continue;
    const effect = getKqWarehouseZoneModuleEffect(option,state.airPlacements !== undefined);
    effects.push({ id:`module:${code}`, name:option.name, role:"Module du bac", family:option.family, status:status(), area:zoneArea, zoneArea,
      yieldPercent:effect.yieldBonusPercent, qualityPoints:effect.qualityBonus });
  }
  const lamp = getKqWarehouseDevice(zone.lightingCode);
  if (lamp?.kind === "lighting") {
    const slots = metered ? getKqWarehouseMeteredLightingSlots(zone,state,condition ?? undefined).filter(Boolean) : [];
    const quantity = getKqWarehouseLightingCount(zone.width,zone.height,zone.lightingCode);
    const stopped = slots.filter(id => id && reports[id]?.operational === false).length;
    const checked = slots.length === quantity && slots.every(id => id && reports[id]?.operational === true);
    effects.push({ id:"lamp", family:"light", planTarget:"lighting", name:quantity > 1 ? `${quantity} × ${lamp.name}` : lamp.name,
      role:stopped > 0 && stopped < quantity ? `Éclairage · ${stopped} en panne` : "Éclairage de la culture",
      status:!zone.active || powerOutage ? "off" : stopped > 0 && stopped === quantity ? "broken" : checked ? "verified" : "plan",
      qualityPoints:stopped ? undefined : getKqWarehouseDeviceQualityBonus(lamp.code) });
  }
  const air = getKqWarehouseAirCoverage(state);
  if (air) {
    const fans = state.airPlacements ?? [];
    const currentAir = fans.every(functioning) ? air : getKqWarehouseAirCoverage({...state,airPlacements:fans.filter(functioning)})!;
    for (const fan of air.placements) {
      const model = getKqWarehouseDevice(fan.code);
      if (!model) continue;
      const deviceStatus = status(fan.assetId);
      const cells = (deviceStatus === "broken" ? air : currentAir).cells.filter(cell => cell.zoneId === zoneId && cell.placementId === fan.id);
      const area = cells.length;
      if (!area) continue;
      if (metered && fan.assetId) readAssets.add(fan.assetId);
      effects.push({ id:fan.id, name:model.name, role:"Ventilation", family:"air", planTarget:"air", status:deviceStatus, area, zoneArea, map:localMap(cells),
        yieldPercent:(1 - KQ_WAREHOUSE_SIMULATION.unventilatedYieldFactor) * 100 * area / zoneArea,
        qualityPoints:getKqWarehouseDeviceQualityBonus(fan.code) * area / zoneArea });
    }
  } else {
    const model = getKqWarehouseDevice(zone.airCode);
    if (model?.kind === "air") effects.push({id:"air",name:model.name,role:"Ventilation du bac",family:"air",status:status(),
      qualityPoints:getKqWarehouseDeviceQualityBonus(model.code)});
  }
  const link = network?.zones.find(item => item.zoneId === zoneId && item.status === "connected");
  const station = network?.stations.find(item => item.stationId === link?.stationId);
  if (station && link) {
    const off = powerOutage || !zone.active || station.status === "unpowered" || link.powerBlocked;
    const busy = station.status === "cleaning" || station.status === "empty";
    const role = busy ? station.status === "cleaning" ? "En nettoyage : pas d’arrosage" : "Réservoir vide : pas d’arrosage"
      : link.programEnabled ? "Arrosage programmé" : "Raccordée, aucun programme actif";
    effects.push({id:station.stationId,name:KQ_WAREHOUSE_STATIONS["SIM-WATER-03"].name,role,family:"water",
      planTarget:state.stationPlacements?.some(item=>item.id===station.stationId&&item.code==="SIM-WATER-03")?"station":undefined,
      status:station.status === "broken" ? "broken" : off ? "off" : "plan"});
  }
  const order = {climate:0,control:1,air:2,light:3,water:4};
  effects.sort((a,b)=>order[a.family]-order[b.family]);
  return { effects, readAssets: [...readAssets].sort() };
}
