export const KQ_TCO_ACCOUNT = "X-Kq-Tco-Account";
export const KQ_TCO_ROUTE = "/api/arena/placard/warehouse/tco";
export const KQ_TCO_SOURCE = "https://terralba.eu/shop/kits-pour-machines-tco-seaux-noirs-26";
export const KQ_TCO_MAGNESIUM_RECIPE="magnesium-v1";
export type KqTcoCommand = { action: "purchase" | "clean" | "buy-molasses"; expectedCents: number }
  | { action: "install"; x: number; y: number; expectedLayoutRevision: number; expectedPositionVersion: number }
  | { action: "load-compost"; portions: number }
  | { action: "buy-part"; code: string; expectedCents: number }
  | { action: "replace-part"; code: string }
  | { action: "brew"; expectedCents: number; volumeMl: number; recipe?:typeof KQ_TCO_MAGNESIUM_RECIPE }
  | { action: "collect"; lotId: string }
  | { action: "apply"; lotId: string; zoneId: string; volumeMl: number };
export type KqTcoApplication = { lotId: string; zoneId: string; appliedMl: number; waterBefore: number; waterAfter: number; at: string; recipe?:typeof KQ_TCO_MAGNESIUM_RECIPE };
export type KqTcoPosition = { x: number; y: number; version: number };
export type KqTcoFloor = { columns: number; rows: number; revision: number; positionVersion: number; openCells: number[] };
export type KqTcoServicePart = { code: string; slot: "pump" | "diffuser" | "filter"; name: string; spec: string;
  sourceId: number; variantId: number; priceCents: number; cycleLimit: number; cyclesLeft: number; spares: number };
export type KqTcoSnapshot = {
  serviceParts?: KqTcoServicePart[];
  position?: KqTcoPosition | null;
  floor?: KqTcoFloor | null;
  cashCents: number;
  serverNow: string;
  canInstall: boolean;
  freeCompostPortions: number;
  freeEpsomPortions?: number;
  watchGap: number;
  rules: { priceCents: number; model: string; nominalMl: number; usefulMl: number; airLitresPerHour: number; filterMicrons: number;
    volumesMl: number[]; starterCompostG: number; starterMolassesMl: number; cashCentsPerVirtualL: number;
    compostGPerVirtualL: number; molassesMlPerVirtualL: number; cleanCents: number; molassesPackCents: number; molassesPackMl: number };
  machine: null | { installed: boolean; dirty: boolean; compostG: number; molassesMl: number };
  zones: { id: string; water: number; target: number; area: number }[];
  batches: { id: string; volumeMl: number; remainingMl: number; estimated: number; readyAt: string; useBy: string;
    recipe?:typeof KQ_TCO_MAGNESIUM_RECIPE|null;
    status: "brewing" | "ready" | "stored" | "used" | "expired" }[];
  history: KqTcoApplication[];
};
const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export const isKqTcoUuid = (value: unknown): value is string => typeof value === "string" && uuid.test(value);
const int = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
export function parseKqTcoRequest(value: unknown): { requestKey: string; command: KqTcoCommand } | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  const { requestKey, action, code, lotId, zoneId, volumeMl, expectedCents, recipe, portions, x, y, expectedLayoutRevision, expectedPositionVersion } = value as Record<string, unknown>;
  if (!isKqTcoUuid(requestKey)) return null;
  if (action === "install" && int(x, 0, 39) && int(y, 0, 24) && int(expectedLayoutRevision, 1, 2147483647) && int(expectedPositionVersion, 0, 2147483647))
    return { requestKey, command: { action, x, y, expectedLayoutRevision, expectedPositionVersion } };
  if (typeof code === "string" && /^[a-z0-9-]{1,60}$/.test(code)) {
    if (action === "buy-part" && int(expectedCents, 1, 2000000)) return { requestKey, command: { action, code, expectedCents } };
    if (action === "replace-part") return { requestKey, command: { action, code } };
  }
  if (action === "load-compost" && int(portions, 1, 8)) return { requestKey, command: { action, portions } };
  if ((action === "purchase" || action === "clean" || action === "buy-molasses") && int(expectedCents, 1, 2000000)) return { requestKey, command: { action, expectedCents } };
  if (action === "brew" && int(volumeMl, 2000, 8000) && volumeMl % 2000 === 0 && int(expectedCents, 1, 2000000)
    && (recipe === undefined || (recipe === KQ_TCO_MAGNESIUM_RECIPE && volumeMl === 2000)))
    return { requestKey, command: { action, expectedCents, volumeMl, ...(recipe === KQ_TCO_MAGNESIUM_RECIPE ? {recipe} : {}) } };
  if (action === "collect" && isKqTcoUuid(lotId)) return { requestKey, command: { action, lotId } };
  if (action === "apply" && isKqTcoUuid(lotId) && int(volumeMl, 250, 8000) && volumeMl % 250 === 0
    && typeof zoneId === "string" && zoneId.trim().length > 0 && zoneId.length <= 80)
    return { requestKey, command: { action, lotId, zoneId, volumeMl } };
  return null;
}
export function quoteKqTcoBrew(rules: KqTcoSnapshot["rules"], volumeMl: number) {
  const virtualLitres = volumeMl / 1000;
  return { cents: rules.cashCentsPerVirtualL * virtualLitres, compostG: rules.compostGPerVirtualL * virtualLitres, molassesMl: rules.molassesMlPerVirtualL * virtualLitres };
}
