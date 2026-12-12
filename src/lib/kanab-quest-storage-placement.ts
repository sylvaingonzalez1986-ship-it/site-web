import type { KqStorageSnapshot } from './kanab-quest-api';
import { planKqStorageAllocation, projectKqStorageCapacity, getKqStorageInventory, isKqStorageCapacity, type KqStorageContainerInventory } from './kanab-quest-storage';

/** Availability for this lot, including its reusable containers. Purchased but
 * uninstalled containers and reservations belonging to other lots cannot be used. */
export function getKqStoragePlacementAvailability(snapshot: KqStorageSnapshot | null, flowerId: string): {
  inventory: KqStorageContainerInventory[] | null;
  status: 'available' | 'insufficient' | 'unknown' | 'empty';
} {
  const unknown = { inventory: null, status: 'unknown' as const };
  if (!snapshot || !Array.isArray(snapshot.lots)) return unknown;
  const lot = snapshot.lots.find(item => item.flowerId === flowerId);
  const installed = 'installedContainers' in snapshot ? snapshot.installedContainers : snapshot.ownedContainers;
  if (!lot || !installed || !isKqStorageCapacity(lot.projection?.capacity)
    || snapshot.lots.some(item => !Array.isArray(item.projection?.capacity?.allocations))) return unknown;
  try {
    // Validate the entire ledger before releasing this lot's own reservations.
    getKqStorageInventory(installed, snapshot.lots.flatMap(item => item.projection.capacity!.allocations));
    const inventory = getKqStorageInventory(installed, snapshot.lots.filter(item => item.flowerId !== flowerId).flatMap(item => item.projection.capacity!.allocations));
    const units = lot.projection.capacity.totalUnits;
    return { inventory, status: units === 0 ? 'empty' : inventory.some(item => Math.ceil(units / item.capacityUnits) <= item.freeQuantity) ? 'available' : 'insufficient' };
  } catch { return unknown; }
}

/** One potential transfer, not a reservation. The RPC rechecks the full lot atomically. */
export function previewKqDryingPlacement(snapshot: KqStorageSnapshot | undefined, units: number) {
  if (!snapshot || !Array.isArray(snapshot.lots) || !Number.isSafeInteger(snapshot.capacity?.freeUnits)
    || snapshot.lots.some(item => !isKqStorageCapacity(item.projection?.capacity))) return null;
  const installed = 'installedContainers' in snapshot ? snapshot.installedContainers : snapshot.ownedContainers;
  if (!installed) return null;
  try {
    const nowMs = Date.parse(snapshot.serverNow);
    return projectKqStorageCapacity(planKqStorageAllocation({
      totalUnits: units, ownedContainers: installed, freeUnits: Math.max(0, snapshot.capacity.freeUnits),
      preferredMethodCode: snapshot.defaultMethodCode, nowMs,
      reservedAllocations: snapshot.lots.flatMap(item => item.projection.capacity!.allocations),
    }), nowMs);
  } catch { return null; }
}
