export const KQ_DRYING_METHODS = {
  "net-dry-trim": { title: "Filet · trim après séchage", detail: "Garde les feuilles. Le poste reste occupé plus longtemps, mais le jeu préserve mieux les arômes à conditions comparables." },
  "rack-wet-trim": { title: "Claies · trim à frais", detail: "Prépare le lot avant de l’étaler. Les claies accueillent plus de récolte par m². Pas de second trim." },
} as const;

export type KqDryingMethod = keyof typeof KQ_DRYING_METHODS;
export function getKqDryingSupportMethod(code: string): KqDryingMethod | undefined {
  if (code === "SJ-DRYIT90") return "net-dry-trim";
  if (code === "SIM-DRYING-02" || code === "SIM-DRYING-03") return "rack-wet-trim";
}
export type KqFrozenDryingMethod = {
  version: 1;
  code: KqDryingMethod;
  preparationMinutes: number;
  dryingMinutes: number;
  aromaLoss: number;
  reservedGrams: number;
  activeWh: number;
};
export function isKqDryingMethod(value: unknown): value is KqDryingMethod {
  return typeof value === "string" && Object.hasOwn(KQ_DRYING_METHODS, value);
}

export function isKqFrozenDryingMethod(value: unknown): value is KqFrozenDryingMethod {
  if (!value || typeof value !== "object") return false;
  const entry = value as KqFrozenDryingMethod;
  return entry.version === 1 && isKqDryingMethod(entry.code)
    && entry.preparationMinutes === (entry.code === "rack-wet-trim" ? 30 : 0)
    && [entry.dryingMinutes, entry.reservedGrams, entry.activeWh, entry.aromaLoss].every(Number.isSafeInteger)
    && entry.dryingMinutes > 0 && entry.reservedGrams > 0 && entry.activeWh >= 0
    && entry.aromaLoss >= 0 && entry.aromaLoss <= 20;
}

export function getKqInstalledDryingMethods(state: { postHarvestLayout?: number; dryingClimate?: unknown; serviceZones?: ReadonlyArray<{kind: string; deviceCode: string}> }): KqDryingMethod[] {
  if (state.postHarvestLayout !== 1 || !state.dryingClimate) return [];
  const devices = state.serviceZones?.filter(zone => zone.kind === "drying").map(zone => zone.deviceCode) ?? [];
  return [
    ...(devices.includes("SJ-DRYIT90") ? ["net-dry-trim" as const] : []),
    ...(devices.some(code => code === "SIM-DRYING-02" || code === "SIM-DRYING-03") ? ["rack-wet-trim" as const] : []),
  ];
}

export function applyKqDryingAromaLoss(index: number, method?: KqFrozenDryingMethod): number {
  return method ? Math.max(35, index - method.aromaLoss) : index;
}

/** Mirrors the solo branch of kq_drying_transfer_ready_at. */
export function kqSoloDryingTransferReadyAt(cycle?: { dryingReadyAt?: string; dryingClimate?: { version: number } }) {
  return [2, 3, 4, 5].includes(cycle?.dryingClimate?.version ?? 0) ? cycle?.dryingReadyAt : undefined;
}
