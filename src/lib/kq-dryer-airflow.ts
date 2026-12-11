import { getKqDryerAppliance, getKqDryerAppliances, normalizeKqDryerSwitches } from "./kq-dryer-appliances";
import { KQ_DRYING_ROOM_HEIGHT_M, projectKqDryingClimate, type KqDryingClimateSettings } from "./kanab-quest-drying-climate";
import { getKqDryingSupportMethod, type KqDryingMethod } from "./kq-drying-method";
import { getKqWarehouseDevice } from "./kanab-quest-warehouse-catalog";
import { getKqPostHarvestDimensions, type KqWarehouseServiceZone, type KqWarehouseState } from "./kanab-quest-warehouse";
import { getKqDryerHeatCoveragePermille } from "./kq-dryer-heat";
import { isKqDryerHumidity, kqDryerHumidityRisk, projectKqDryerHeatedHumidity, projectKqDryerHumidity, projectKqDryerStagnantHumidity, type KqDryerHumidity } from "./kq-dryer-humidity";

type DryingLayout = Pick<KqWarehouseState, "serviceZones" | "dryingClimate" | "dryingApplianceLayout" | "postHarvestLayout" | "floor" | "dryerBays">;
export type KqDryerAirCell = { x: number; y: number; still: boolean; zoneId: string; method: KqDryingMethod };
export type KqDryerAirSnapshot = { cells: number; stillCells: number; spoilagePermille: number }
  & ({ version: 1; humidity?: never } | { version: 2; humidity: KqDryerHumidity }
    | { version: 3; humidity: KqDryerHumidity; ambientHumidity: KqDryerHumidity; stagnantHumidity: KqDryerHumidity; heatAromaLoss: number });

export { getKqDryingSupportMethod };
export function getKqDryingSupportCapacity(layout: DryingLayout, method: KqDryingMethod) {
  return (layout.serviceZones ?? []).reduce((total, zone) => {
    if (zone.kind !== "drying" || getKqDryingSupportMethod(zone.deviceCode) !== method) return total;
    const support = getKqWarehouseDevice(zone.deviceCode)?.zoneLayout;
    return total + zone.width * zone.height * (support?.unitsPerM2 ?? 0) * (support?.capacityGramsPerUnit ?? 0);
  }, 0);
}

type AirPoint = Pick<KqWarehouseServiceZone, "x" | "y">;
const KQ_DRYER_BRASSAGE_REACH = 3; // Game-grid distance, not a physical range.
const kqDryerFanReaches = (fan: AirPoint, cell: AirPoint) =>
  Math.abs(fan.x - cell.x) + Math.abs(fan.y - cell.y) <= KQ_DRYER_BRASSAGE_REACH;

/** Use the same rule for empty highlighted cells as for the harvest supports. */
export function getKqDryerActiveFans(layout: DryingLayout, settings: KqDryingClimateSettings) {
  return layout.postHarvestLayout === 1 && layout.dryingApplianceLayout === 1 && settings.airflow
    ? (layout.serviceZones ?? []).filter(zone => zone.kind === "drying" && getKqDryerAppliance(zone.deviceCode)?.control === "airflow") : [];
}

export function getKqDryerFanCoverage(layout: DryingLayout, settings: KqDryingClimateSettings, { columns, rows }: { columns: number; rows: number }): AirPoint[] {
  const cells = new Map<string, AirPoint>();
  for (const fan of getKqDryerActiveFans(layout, settings)) {
    for (let x = Math.max(0, fan.x - KQ_DRYER_BRASSAGE_REACH); x <= Math.min(columns - 1, fan.x + KQ_DRYER_BRASSAGE_REACH); x++) {
      for (let y = Math.max(0, fan.y - KQ_DRYER_BRASSAGE_REACH); y <= Math.min(rows - 1, fan.y + KQ_DRYER_BRASSAGE_REACH); y++) {
        const cell = { x, y };
        if (kqDryerFanReaches(fan, cell)) cells.set(`${x}:${y}`, cell);
      }
    }
  }
  return [...cells.values()];
}

export function getKqDryerAirCells(layout: DryingLayout, settings: KqDryingClimateSettings): KqDryerAirCell[] {
  if (layout.postHarvestLayout !== 1 || layout.dryingApplianceLayout !== 1) return [];
  const zones = (layout.serviceZones ?? []).filter(zone => zone.kind === "drying");
  const fans = getKqDryerActiveFans(layout, settings);
  return zones.flatMap(zone => {
    const method = getKqDryingSupportMethod(zone.deviceCode);
    if (!method) return [];
    const cells: KqDryerAirCell[] = [];
    for (let x = zone.x; x < zone.x + zone.width; x++) for (let y = zone.y; y < zone.y + zone.height; y++) {
      const still = !fans.some(fan => kqDryerFanReaches(fan, { x, y }));
      cells.push({ x, y, still, zoneId: zone.id, method });
    }
    return cells;
  });
}

/** Server-parity game projection; no weather reading or physical airflow implied. */
export function projectKqDryerAir(layout: DryingLayout, method: KqDryingMethod, grams: number, capacity?: number): KqDryerAirSnapshot | null {
  if (!layout.dryingClimate || !Number.isFinite(grams) || grams <= 0) return null;
  const appliances = getKqDryerAppliances(layout);
  const settings = normalizeKqDryerSwitches(layout.dryingClimate, appliances);
  const targets = getKqDryerAirCells(layout, settings).filter(cell => cell.method === method);
  if (!targets.length) return null;
  const stillCells = targets.filter(cell => cell.still).length;
  const limit = capacity ?? getKqDryingSupportCapacity(layout, method);
  if (!(limit > 0)) return null;
  const dimensions = getKqPostHarvestDimensions(layout, "drying");
  const load = { estimatedDryGrams: Math.round(grams), capacityGrams: Math.round(limit),
    roomM3: dimensions.columns * dimensions.rows * KQ_DRYING_ROOM_HEIGHT_M };
  const humidity = projectKqDryerHumidity(load.estimatedDryGrams, load.capacityGrams, load.roomM3,
    settings.dehumidify, settings.exhaust === true);
  const stagnantHumidity = projectKqDryerStagnantHumidity(humidity, stillCells, targets.length);
  const spoilagePermille = Math.floor(stillCells * kqDryerHumidityRisk(stagnantHumidity) / targets.length);
  const air = { cells: targets.length, stillCells, spoilagePermille };
  const climate = projectKqDryingClimate(settings, load, appliances, getKqDryerHeatCoveragePermille(layout, dimensions));
  const heatAromaLoss = climate.version === 5 ? climate.heatAromaLoss : 0;
  return heatAromaLoss > 0 || stillCells > 0
    ? { ...air, version: 3, ambientHumidity: humidity, stagnantHumidity,
      humidity: heatAromaLoss > 0 ? projectKqDryerHeatedHumidity(humidity, heatAromaLoss) : stagnantHumidity, heatAromaLoss }
    : { ...air, version: 2, humidity };
}

export function isKqDryerAirSnapshot(value: unknown): value is KqDryerAirSnapshot {
  if (!value || typeof value !== "object") return false;
  const n = value as KqDryerAirSnapshot;
  if (![n.cells, n.stillCells, n.spoilagePermille].every(Number.isSafeInteger) || n.cells <= 0 ||
    n.stillCells < 0 || n.stillCells > n.cells || n.spoilagePermille < 0 || n.spoilagePermille > 200) return false;
  if (n.version === 1) return !Object.hasOwn(value, "humidity");
  if (n.version === 2) return isKqDryerHumidity(n.humidity)
    && n.spoilagePermille === Math.floor(n.stillCells * kqDryerHumidityRisk(n.humidity) / n.cells);
  if (n.version !== 3 || !isKqDryerHumidity(n.ambientHumidity) || !Number.isSafeInteger(n.heatAromaLoss)
    || n.heatAromaLoss < 0 || n.heatAromaLoss > 16 || (!n.heatAromaLoss && !n.stillCells)) return false;
  const wet = projectKqDryerStagnantHumidity(n.ambientHumidity, n.stillCells, n.cells);
  const shown = n.heatAromaLoss > 0 ? projectKqDryerHeatedHumidity(n.ambientHumidity, n.heatAromaLoss) : wet;
  const matches = (a: KqDryerHumidity, b: KqDryerHumidity) => Boolean(a && (["start", "peak", "mid", "end"] as const).every(k => a[k] === b[k]));
  return matches(n.humidity, shown) && matches(n.stagnantHumidity, wet)
    && n.spoilagePermille === Math.floor(n.stillCells * kqDryerHumidityRisk(wet) / n.cells);
}

export function getKqDryerSpoilage(grams: number, snapshot?: KqDryerAirSnapshot) {
  const units = Math.round(grams * 10);
  const spoiled = snapshot ? Math.floor((units * snapshot.spoilagePermille + 500) / 1000) : 0;
  return { usableGrams: (units - spoiled) / 10, spoiledGrams: spoiled / 10 };
}
