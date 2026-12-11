import { KQ_DRYER_AMBIENT_C, isKqDryerTarget } from "./kanab-quest-drying-climate";
import { getKqDryingSupportMethod } from "./kq-drying-method";
import type { KqWarehouseDimensions, KqWarehouseState } from "./kanab-quest-warehouse";

type Layout = Pick<KqWarehouseState, "serviceZones" | "postHarvestLayout" | "dryingApplianceLayout" | "dryingClimate">;
type Cell = { x: number; y: number };
const reaches: Readonly<Record<string, number>> = { "KQ-DRY-HEAT-TUBE": 2, "KQ-DRY-HEAT-BLOWER": 3 };
const key = (x: number, y: number) => `${x}:${y}`;

/** Coverage on the game grid, not a physical temperature map. A preview is not an active appliance. */
export function getKqDryerHeatCoverage(layout: Layout, { columns, rows }: KqWarehouseDimensions, forcePreview = false): Cell[] {
  const temperature = layout.dryingClimate?.temperatureC;
  if (layout.postHarvestLayout !== 1 || layout.dryingApplianceLayout !== 1 ||
    (!forcePreview && (!layout.dryingClimate?.heat || !isKqDryerTarget(temperature) || temperature <= KQ_DRYER_AMBIENT_C))) return [];
  const cells = new Map<string, Cell>();
  for (const zone of layout.serviceZones ?? []) {
    const radius = zone.kind === "drying" && Object.hasOwn(reaches, zone.deviceCode) ? reaches[zone.deviceCode] : 0;
    if (!radius) continue;
    for (let x = Math.max(0, zone.x - radius); x <= Math.min(columns - 1, zone.x + radius); x++) {
      for (let y = Math.max(0, zone.y - radius); y <= Math.min(rows - 1, zone.y + radius); y++) {
        if (Math.abs(zone.x - x) + Math.abs(zone.y - y) <= radius) cells.set(key(x, y), { x, y });
      }
    }
  }
  return [...cells.values()];
}

/** Share of installed drying-support tiles reached. Does not count free tiles or other rooms. */
export function getKqDryerHeatCoveragePermille(layout: Layout, dimensions: KqWarehouseDimensions): number {
  const heated = new Set(getKqDryerHeatCoverage(layout, dimensions).map(cell => key(cell.x, cell.y)));
  let dryCells = 0, heatedCells = 0;
  for (const zone of layout.serviceZones ?? []) {
    if (zone.kind !== "drying" || !getKqDryingSupportMethod(zone.deviceCode)) continue;
    for (let x = Math.max(0, zone.x); x < Math.min(dimensions.columns, zone.x + zone.width); x++) {
      for (let y = Math.max(0, zone.y); y < Math.min(dimensions.rows, zone.y + zone.height); y++) {
        dryCells++;
        if (heated.has(key(x, y))) heatedCells++;
      }
    }
  }
  return dryCells ? Math.floor(1000 * heatedCells / dryCells) : 0;
}
