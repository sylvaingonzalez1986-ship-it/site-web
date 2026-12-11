import { getKqDryerAppliance } from "./kq-dryer-appliances";
import { doKqWarehouseZonesOverlap, getKqPostHarvestDimensions, type KqWarehouseState } from "./kanab-quest-warehouse";

export type KqDryerCell = { x: number; y: number };

export function createKqDryerPlanProjection(columns: number, rows: number) {
  const offset = 19 + rows * 6;
  const point = (column: number, row: number) => ({ x: offset + column * 15 - row * 6, y: 33 + column * 3 + row * 8 });
  return {
    point,
    width: point(columns, 0).x + 20,
    height: point(columns, rows).y + 22,
    cell(px: number, py: number): KqDryerCell | null {
      const row = (15 * (py - 33) - 3 * (px - offset)) / 138;
      const column = (px - offset + 6 * row) / 15;
      const x = Math.floor(column), y = Math.floor(row);
      return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x < columns && y >= 0 && y < rows ? { x, y } : null;
    },
  };
}

export function previewKqPostHarvestObjectMove(state: KqWarehouseState, id: string, cell: KqDryerCell, kind: "drying" | "storage"): KqWarehouseState | null {
  const zone = state.serviceZones?.find(item => item.id === id);
  if (zone?.kind !== kind || (kind === "drying" && state.postHarvestLayout !== 1)) return null;
  const { columns, rows } = getKqPostHarvestDimensions(state, kind);
  const moved = { ...zone, x: cell.x, y: cell.y };
  // Older saves share the original floor: a storage move must respect the other rooms there.
  const occupied = state.postHarvestLayout === 1 ? state.serviceZones?.filter(item => item.kind === kind) ?? [] : [...state.zones, ...state.serviceZones ?? []];
  if (!Number.isSafeInteger(cell.x) || !Number.isSafeInteger(cell.y) || cell.x < 0 || cell.y < 0
    || cell.x + zone.width > columns || cell.y + zone.height > rows
    || occupied.some(item => item !== zone && doKqWarehouseZonesOverlap(item, moved))) return null;
  if (zone.x === cell.x && zone.y === cell.y) return state;
  return { ...state, serviceZones: state.serviceZones!.map(item => item.id === id ? moved : item) };
}

export function previewKqDryerObjectMove(state: KqWarehouseState, id: string, cell: KqDryerCell) {
  return previewKqPostHarvestObjectMove(state, id, cell, "drying");
}

export function previewKqDryerFanMove(state: KqWarehouseState, id: string, cell: KqDryerCell): KqWarehouseState | null {
  const zone = state.serviceZones?.find(item => item.id === id);
  return getKqDryerAppliance(zone?.deviceCode)?.control === "airflow" ? previewKqDryerObjectMove(state, id, cell) : null;
}

/** Any number of pure moves, independent of order; no purchases, resize or switches. */
export function isKqPostHarvestPositionsOnlyChange(saved: KqWarehouseState, draft: KqWarehouseState, kind: "drying" | "storage"): boolean {
  const before = saved.serviceZones, after = draft.serviceZones;
  if (!before?.length || before.length !== after?.length) return false;
  let changed = false;
  const restored = after.map((zone, i) => {
    const prior = before[i];
    if (zone.kind !== kind || prior.id !== zone.id || prior.kind !== zone.kind) return zone;
    changed ||= prior.x !== zone.x || prior.y !== zone.y;
    return { ...zone, x: prior.x, y: prior.y };
  });
  return changed && JSON.stringify({ ...draft, serviceZones: restored }) === JSON.stringify(saved);
}

export function isKqDryerPositionsOnlyChange(saved: KqWarehouseState, draft: KqWarehouseState) {
  return isKqPostHarvestPositionsOnlyChange(saved, draft, "drying");
}

export function isKqDryerFanOnlyChange(saved: KqWarehouseState, draft: KqWarehouseState): boolean {
  const fan = draft.serviceZones?.find(item => item.kind === "drying" && getKqDryerAppliance(item.deviceCode)?.control === "airflow");
  if (!fan) return false;
  const expected = previewKqDryerFanMove(saved, fan.id, fan);
  return !!expected && expected !== saved && JSON.stringify(expected) === JSON.stringify(draft);
}
