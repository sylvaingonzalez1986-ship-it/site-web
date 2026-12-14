import { getKqWarehouseDeviceQualityBonus } from "./kanab-quest-warehouse-catalog";
import { getKqWarehouseAirCoverage } from "./kanab-quest-warehouse-air";
import { getKqWarehouseStationCoverage } from "./kanab-quest-warehouse-stations";
import { getKqWarehouseZoneQuote, type KqWarehouseRunSnapshot } from "./kanab-quest-warehouse";

type Exposure = { yieldCellPoints: number; qualityCellPoints: number; cycleCostCents: number };
export type KqRoomCropAdjustment = { potentialGrams: number; missingQualityPoints: number; estimatedServiceCents: number; missingLightingPercent?: number };

const finite = (n: unknown, max = 1e12): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max;
const record = (n: unknown): n is Record<string, unknown> => !!n && typeof n === "object" && !Array.isArray(n);

function projectKqAirAndRoomAdjustment(warehouse: KqWarehouseRunSnapshot, report: unknown): KqRoomCropAdjustment | null {
  if (warehouse.version !== 2 || !warehouse.zoneId || !record(report)
    || report.zoneId !== warehouse.zoneId || !finite(report.totalSeconds) || report.totalSeconds <= 0
    || !Array.isArray(report.periods) || report.periods.length === 0 || report.periods.length > 128) return null;
  const zone = warehouse.zones.find(item => item.id === warehouse.zoneId && item.active);
  if (!zone) return null;
  const promised = warehouse.sourceState.roomEquipmentService?.[zone.id];
  const recordedAir = warehouse.sourceState.airService?.[zone.id];
  if (!promised && !recordedAir) return null;
  const area = zone.width * zone.height;
  const air = getKqWarehouseAirCoverage(warehouse.sourceState)?.zones[zone.id];
  const original = promised ?? {yieldCellPoints:0, qualityCellPoints:0, cycleCostCents:0};
  const stations = getKqWarehouseStationCoverage(warehouse.sourceState)?.zones[zone.id];
  const quote = (e: Exposure, ventilation = air) => getKqWarehouseZoneQuote(zone, warehouse.balanceVersion ?? 1, undefined, ventilation, stations,
    warehouse.preparationVersion, { yieldBonusPercent: e.yieldCellPoints / area, qualityPoints: e.qualityCellPoints / area, cycleCostCents:e.cycleCostCents });
  const start = quote(original);
  let seconds=0, grams=0, quality=0, cents=0;
  for (const p of report.periods as unknown[]) {
    if (!record(p) || !record(p.coverage) || !finite(p.seconds) || p.seconds<=0) return null;
    const { yieldCellPoints=0, qualityCellPoints=0, cycleCostCents=0, airCoveredAreaM2, airQualityPoints } = p.coverage;
    if (!finite(yieldCellPoints) || !finite(qualityCellPoints) || !finite(cycleCostCents)) return null;
    // Keep the priced and reserved envelope. A replacement can restore it, not
    // cause a harvest larger than the one the original dryer reserved.
    let actualAir = air;
    if (recordedAir && air) {
      if (!finite(airCoveredAreaM2,area) || !finite(airQualityPoints)) return null;
      const coveredAreaM2 = Math.min(airCoveredAreaM2,recordedAir.coveredAreaM2);
      actualAir = {...air,coveredAreaM2,coverageRatio:coveredAreaM2/area,
        qualityBonus:Math.min(airQualityPoints,recordedAir.qualityPoints)/area};
    }
    const q = quote({yieldCellPoints:Math.min(yieldCellPoints,original.yieldCellPoints),
      qualityCellPoints:Math.min(qualityCellPoints,original.qualityCellPoints),cycleCostCents:Math.min(cycleCostCents,original.cycleCostCents)},actualAir);
    seconds+=p.seconds;
    grams+=q.estimatedHarvestGrams*p.seconds;
    quality+=q.qualityBonus*p.seconds;
    cents+=Math.min(cycleCostCents,original.cycleCostCents)*p.seconds;
  }
  if (Math.abs(seconds-report.totalSeconds)>0.001) return null;
  const ratio = start.estimatedHarvestGrams>0 ? Math.min(1,grams/seconds/start.estimatedHarvestGrams) : 1;
  return {potentialGrams:Math.min(warehouse.estimatedHarvestGrams,Math.round(warehouse.estimatedHarvestGrams*ratio*10)/10),
    missingQualityPoints:Math.max(0, Math.min(warehouse.qualityBonus ?? 0, Math.round(start.qualityBonus-quality/seconds))),
    estimatedServiceCents:Math.round(cents/seconds)};
}

export function projectKqRoomCropAdjustment(warehouse: KqWarehouseRunSnapshot, report: unknown): KqRoomCropAdjustment | null {
  const ordinary = projectKqAirAndRoomAdjustment(warehouse,report);
  if (!record(report) || warehouse.version !== 2 || !warehouse.zoneId || !record(report.lighting)) return ordinary;
  const {zoneId,plannedSeconds,missingSeconds} = report.lighting;
  if (zoneId !== warehouse.zoneId || !finite(plannedSeconds) || plannedSeconds<=0 || !finite(missingSeconds,plannedSeconds)) return ordinary;
  const zone = warehouse.zones.find(item=>item.id===zoneId && item.active);
  if (!zone) return ordinary;
  const before = ordinary ?? {potentialGrams:warehouse.estimatedHarvestGrams,missingQualityPoints:0,estimatedServiceCents:0};
  if (missingSeconds === 0) return ordinary;
  const lost = missingSeconds/plannedSeconds;
  // Game balance only. Expected coverage lost removes the same share of the
  // reserved potential and of the lamp's own quality bonus, not other bonuses.
  // Leave the frozen quote and both the energy and crop inventories untouched.
  const lightBonus = getKqWarehouseDeviceQualityBonus(zone.lightingCode,warehouse.balanceVersion ?? 1);
  return {...before,missingLightingPercent:Math.round(lost*1000)/10,potentialGrams:Math.min(before.potentialGrams,Math.round(before.potentialGrams*(1-lost)*10)/10),
    missingQualityPoints:Math.min(warehouse.qualityBonus ?? 0,before.missingQualityPoints+Math.round(lightBonus*lost))};
}
