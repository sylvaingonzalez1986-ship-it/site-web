import type { KqStorageSnapshot } from "./kanab-quest-api";
import { getKqStorageContainer, type KqStorageContainerCode } from "./kanab-quest-storage";
import type { KqWarehouseServiceZone } from "./kanab-quest-warehouse";

// Mirrors kq_warehouse_installed_containers. The visual number of objects is not inventory.
const fittings: Record<string, { code: KqStorageContainerCode; slots: number }> = {
  "LP-SUPER-1L": { code: "GLASS-1L", slots: 24 },
  "BROR-JARS-48": { code: "GLASS-1L", slots: 48 },
  "CURTEC-60L": { code: "CURTEC-60L", slots: 4 },
};
type Lot = KqStorageSnapshot["lots"][number];
export type KqStorageCell = {
  id: string; x: number; y: number; code: KqStorageContainerCode; slots: number; occupied: number;
  lots: Array<{ lot: Lot; units: number }>;
};

export type KqStorageCellStatus = "empty" | "curing" | "ready" | "mixed" | "unknown";

export const KQ_STORAGE_CELL_STATUS_LABELS: Record<KqStorageCellStatus, string> = {
  empty: "Vide", curing: "En affinage", ready: "Affiné", mixed: "États mixtes", unknown: "À vérifier",
};

export function getKqStorageCellStatus(cell: KqStorageCell, known: boolean, incomplete: boolean): KqStorageCellStatus {
  if (!known || (!cell.lots.length && incomplete)) return "unknown";
  if (!cell.lots.length) return "empty";
  const stages = new Set(cell.lots.map(({lot}) => lot.projection.stage));
  if ([...stages].some(stage => stage !== "ready" && stage !== "curing")) return "unknown";
  return stages.size > 1 ? "mixed" : stages.has("ready") ? "ready" : "curing";
}

/** Stable read-only address plan for the server's model-level allocations.
 * Position is relative to the installed post, so moving a post retains its
 * group. No guessed allocation for legacy/missing data or stock outside this room. */
export function getKqStorageCellView(zones: readonly KqWarehouseServiceZone[], storage?: KqStorageSnapshot | null) {
  const hasInventory = !!storage?.installedContainers;
  const cells: KqStorageCell[] = [], byModel = new Map<string, KqStorageCell[]>();
  const remaining = { ...storage?.installedContainers };
  for (const zone of [...zones].sort((a,b) => a.id.localeCompare(b.id))) {
    const fitting = zone.kind === "storage" ? fittings[zone.deviceCode] : undefined;
    if (!fitting) continue;
    for (let dy=0; dy<zone.height; dy++) for (let dx=0; dx<zone.width; dx++) {
      const slots = Math.min(fitting.slots, Math.max(0, remaining[fitting.code] ?? 0));
      remaining[fitting.code] = (remaining[fitting.code] ?? 0) - slots;
      const cell = { id: `${zone.id}:${dx}:${dy}`, x: zone.x+dx, y: zone.y+dy, code: fitting.code, slots, occupied: 0, lots: [] };
      cells.push(cell);
      const modelCells = byModel.get(fitting.code) ?? [];
      if (slots) modelCells.push(cell);
      byModel.set(fitting.code, modelCells);
    }
  }
  const counters = new Map<string, number>();
  let unmappedUnits = 0;
  let unknownLots = false;
  if (hasInventory) for (const lot of [...(storage?.lots ?? [])].sort((a,b) =>
    a.projection.harvestedAt.localeCompare(b.projection.harvestedAt) || a.flowerId.localeCompare(b.flowerId))) {
    const allocations = lot.projection.capacity?.allocations;
    if (!Array.isArray(allocations)) { unknownLots = true; continue; }
    for (const entry of allocations) {
      const container = getKqStorageContainer(entry.containerCode);
      if (!container) { unmappedUnits += entry.storedUnits; continue; }
      const model = byModel.get(entry.containerCode) ?? [];
      let at = counters.get(entry.containerCode) ?? 0, units = entry.storedUnits, count = entry.quantity;
      while (count > 0 && units > 0 && at < model.length) {
        const cell = model[at], n = Math.min(count, cell.slots - cell.occupied);
        const stored = Math.min(units, n * container.capacityUnits);
        cell.occupied += n; count -= n; units -= stored;
        if (stored) {
          const previous = cell.lots.find(item => item.lot.flowerId === lot.flowerId);
          if (previous) previous.units += stored; else cell.lots.push({ lot, units: stored });
        }
        if (cell.occupied >= cell.slots) at++;
      }
      counters.set(entry.containerCode, at);
      unmappedUnits += units;
    }
  }
  return { cells, hasInventory, unknownLots, unmappedUnits };
}

export type KqStorageLotLocation = Pick<KqStorageCell, "id" | "x" | "y"> & { units: number };

export function getKqStorageLotLocations(cells: readonly KqStorageCell[], flowerId: string): KqStorageLotLocation[] {
  return cells.flatMap(({ id, x, y, lots }) => {
    const entry = lots.find(({ lot }) => lot.flowerId === flowerId);
    return entry && entry.units > 0 ? [{ id, x, y, units: entry.units }] : [];
  });
}
