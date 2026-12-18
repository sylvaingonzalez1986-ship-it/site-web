import type { KqStorageStockBreakdown } from "./kanab-quest-storage-breakdown";

export type KqDryingInventoryPhase = "drying" | "ready";

export type KqDryingInventoryLine = {
  /** Stable run/flower identity, not a zone label or variety. */
  id: string;
  phase: KqDryingInventoryPhase;
  reservedDryGrams?: number;
  expectedDryGrams?: number;
  confirmedDryGrams?: number;
};

/** Campaign members share one drying clock until it closes. Confirmed
 * flowers remain separate and are identified by their own flowerId. */
export function uniqueKqActiveDryingLots<T extends { runId: string; leaderRunId?: string }>(
  rows: readonly T[], confirmedRunIds: Iterable<string>,
): T[] {
  const confirmed = new Set(confirmedRunIds);
  const known = new Map<string, T>();
  for (const row of rows) {
    const id = row.leaderRunId ?? row.runId;
    if (confirmed.has(id) || confirmed.has(row.runId)) continue;
    if (!known.has(id) || row.runId === id) known.set(id, row);
  }
  return [...known.values()];
}

export const knownKqMass = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

export function formatKqDryingGrams(value: unknown, unavailable = "Indisponible") {
  return knownKqMass(value)
    ? new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, style: "unit", unit: "gram" }).format(value)
    : unavailable;
}

export function getKqDryingInventory(
  lines: readonly KqDryingInventoryLine[],
  completeRead: boolean,
  installedDryGrams: number | undefined,
  storage?: Pick<KqStorageStockBreakdown, "bulkUnits" | "packedUnits">,
) {
  const unique = new Map<string, KqDryingInventoryLine>();
  for (const line of lines) {
    const previous = unique.get(line.id);
    // A confirmed/ready row wins over a stale in-progress row for the same lot.
    if (!previous || (previous.phase === "drying" && line.phase === "ready")) {
      unique.set(line.id, { ...line, reservedDryGrams: line.reservedDryGrams ?? previous?.reservedDryGrams });
    } else if (previous.reservedDryGrams === undefined && knownKqMass(line.reservedDryGrams)) {
      unique.set(line.id, { ...previous, reservedDryGrams: line.reservedDryGrams });
    }
  }
  const known = [...unique.values()];
  const partial = !completeRead || known.some(line => !knownKqMass(line.reservedDryGrams));
  const measured = known.filter(line => knownKqMass(line.reservedDryGrams));
  const occupiedDryGrams = measured.length || !partial
    ? measured.reduce((sum, line) => sum + line.reservedDryGrams!, 0)
    : undefined;
  const freeDryGrams = !partial && knownKqMass(installedDryGrams) && occupiedDryGrams !== undefined
    ? Math.max(0, installedDryGrams - occupiedDryGrams)
    : undefined;
  const stockGrams = knownKqMass(storage?.bulkUnits) && knownKqMass(storage?.packedUnits)
    ? (storage.bulkUnits + storage.packedUnits) / 10
    : undefined;
  const selectMass = (phase: KqDryingInventoryPhase, field: "expectedDryGrams" | "confirmedDryGrams") => {
    const group = known.filter(line => line.phase === phase);
    const values = group.map(line => line[field]).filter(knownKqMass);
    return { count: group.length, partial: !completeRead || values.length !== group.length,
      grams: values.length ? values.reduce((sum, grams) => sum + grams, 0) : undefined };
  };
  return { drying: selectMass("drying", "expectedDryGrams"),
    ready: selectMass("ready", "confirmedDryGrams"),
    partial, occupiedDryGrams, freeDryGrams, stockGrams };
}
